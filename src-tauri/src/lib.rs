use image::{DynamicImage, ImageFormat, ImageReader};
use rayon::prelude::*;
use serde::Serialize;
use std::collections::HashSet;
use std::fs;
use std::io::Cursor;
use std::path::{Path, PathBuf};

/// Hard ceiling for a single source image in v1: protects memory from
/// decompression bombs and absurd files. 60MP is far above a 4K photo (~8MP).
const MAX_PIXELS: u64 = 60_000_000;

#[derive(Serialize)]
struct InspectResult {
    path: String,
    name: String,
    width: Option<u32>,
    height: Option<u32>,
    bytes: Option<u64>,
    error: Option<String>,
}

#[derive(Serialize)]
struct ResizeResult {
    input: String,
    name: String,
    output: Option<String>,
    original_width: Option<u32>,
    original_height: Option<u32>,
    new_width: Option<u32>,
    new_height: Option<u32>,
    original_bytes: Option<u64>,
    output_bytes: Option<u64>,
    error: Option<String>,
}

fn is_image_path(path: &Path) -> bool {
    match path.extension().and_then(|e| e.to_str()) {
        Some(ext) => matches!(
            ext.to_ascii_lowercase().as_str(),
            "jpg" | "jpeg" | "png" | "webp" | "gif" | "bmp"
        ),
        None => false,
    }
}

fn collect_recursive(path: &Path, out: &mut Vec<PathBuf>, images_only: bool) {
    if path.is_dir() {
        let mut entries: Vec<PathBuf> = match fs::read_dir(path) {
            Ok(rd) => rd.filter_map(|e| e.ok().map(|e| e.path())).collect(),
            Err(_) => Vec::new(),
        };
        entries.sort();
        for entry in entries {
            collect_recursive(&entry, out, true);
        }
    } else if path.is_file() && (!images_only || is_image_path(path)) {
        out.push(path.to_path_buf());
    }
}

/// Expand dropped files/folders into a flat, de-duplicated file list.
/// Directories are walked recursively (images only); single files pass through.
fn expand_paths(paths: &[String]) -> Vec<PathBuf> {
    let mut out: Vec<PathBuf> = Vec::new();
    for p in paths {
        collect_recursive(Path::new(p), &mut out, false);
    }
    let mut seen = HashSet::new();
    out.retain(|p| seen.insert(p.clone()));
    out
}

fn probe_dimensions(path: &Path) -> Result<(u32, u32), String> {
    let reader = ImageReader::open(path).map_err(|e| e.to_string())?;
    let reader = reader
        .with_guessed_format()
        .map_err(|e| e.to_string())?;
    reader
        .into_dimensions()
        .map_err(|e| format!("Not a readable image ({e})"))
}

fn file_name(path: &Path) -> String {
    path.file_name()
        .map(|n| n.to_string_lossy().into_owned())
        .unwrap_or_else(|| path.to_string_lossy().into_owned())
}

fn inspect_one(path: PathBuf) -> InspectResult {
    let path_str = path.to_string_lossy().into_owned();
    let name = file_name(&path);
    let bytes = fs::metadata(&path).ok().map(|m| m.len());
    match probe_dimensions(&path) {
        Ok((width, height)) => InspectResult {
            path: path_str,
            name,
            width: Some(width),
            height: Some(height),
            bytes,
            error: None,
        },
        Err(e) => InspectResult {
            path: path_str,
            name,
            width: None,
            height: None,
            bytes,
            error: Some(e),
        },
    }
}

#[tauri::command]
fn inspect_images(paths: Vec<String>) -> Vec<InspectResult> {
    expand_paths(&paths).into_iter().map(inspect_one).collect()
}

fn parse_format(requested: &str, source: &Path) -> (ImageFormat, String) {
    match requested {
        "jpeg" => (ImageFormat::Jpeg, "jpg".to_string()),
        "png" => (ImageFormat::Png, "png".to_string()),
        "webp" => (ImageFormat::WebP, "webp".to_string()),
        _ => match source
            .extension()
            .and_then(|e| e.to_str())
            .map(|e| e.to_ascii_lowercase())
        {
            Some(ext) if ext == "jpg" || ext == "jpeg" => (ImageFormat::Jpeg, "jpg".to_string()),
            Some(ext) if ext == "png" => (ImageFormat::Png, "png".to_string()),
            Some(ext) if ext == "webp" => (ImageFormat::WebP, "webp".to_string()),
            Some(ext) if ext == "gif" => (ImageFormat::Gif, "gif".to_string()),
            Some(ext) if ext == "bmp" => (ImageFormat::Bmp, "bmp".to_string()),
            _ => (ImageFormat::Png, "png".to_string()),
        },
    }
}

struct Job {
    input: PathBuf,
    output: PathBuf,
    format: ImageFormat,
}

fn build_jobs(
    paths: &[PathBuf],
    target_width: u32,
    target_height: u32,
    output_format: &str,
    output_dir: &Option<String>,
) -> Vec<Job> {
    let chosen_dir: Option<PathBuf> = output_dir
        .as_ref()
        .map(|s| s.trim())
        .filter(|s| !s.is_empty())
        .map(PathBuf::from);
    let mut used: HashSet<PathBuf> = HashSet::new();
    let mut jobs: Vec<Job> = Vec::new();

    for input in paths {
        let (format, ext) = parse_format(output_format, input);
        let out_dir = match &chosen_dir {
            Some(dir) => dir.clone(),
            None => input
                .parent()
                .map(|p| p.join("bytesize-output"))
                .unwrap_or_else(|| PathBuf::from("bytesize-output")),
        };
        let stem = input
            .file_stem()
            .map(|s| s.to_string_lossy().into_owned())
            .unwrap_or_else(|| "image".to_string());
        let mut candidate = out_dir.join(format!("{stem}-{target_width}x{target_height}.{ext}"));
        let mut n = 2;
        while used.contains(&candidate) {
            candidate = out_dir.join(format!("{stem}-{target_width}x{target_height} ({n}).{ext}"));
            n += 1;
        }
        used.insert(candidate.clone());
        jobs.push(Job {
            input: input.clone(),
            output: candidate,
            format,
        });
    }
    jobs
}

/// Keep peak memory roughly constant: 1 worker for very large images,
/// 2 for medium, up to 4 small ones for ordinary files.
fn worker_count(jobs: &[Job]) -> usize {
    let cores = std::thread::available_parallelism()
        .map(|n| n.get())
        .unwrap_or(1);
    let max_pixels = jobs
        .iter()
        .filter_map(|job| probe_dimensions(&job.input).ok())
        .map(|(w, h)| w as u64 * h as u64)
        .max()
        .unwrap_or(0);
    let workers = if max_pixels > 12_000_000 {
        1
    } else if max_pixels > 4_000_000 {
        cores.min(2)
    } else {
        cores.min(4)
    };
    workers.max(1)
}

/// Fit the image inside the target box, preserving aspect ratio: the
/// limiting dimension matches the box exactly and the other scales down
/// (or up, unless dont_upscale) proportionally, never exceeding the box.
fn compute_dims(
    orig_w: u32,
    orig_h: u32,
    target_w: u32,
    target_h: u32,
    dont_upscale: bool,
) -> (u32, u32) {
    if dont_upscale && orig_w <= target_w && orig_h <= target_h {
        return (orig_w, orig_h);
    }
    // Width is limiting when target_w / orig_w <= target_h / orig_h.
    if (target_w as u64) * (orig_h as u64) <= (target_h as u64) * (orig_w as u64) {
        let new_h =
            (((orig_h as u64) * (target_w as u64) + (orig_w as u64 / 2)) / (orig_w as u64))
                .max(1) as u32;
        (target_w, new_h)
    } else {
        let new_w =
            (((orig_w as u64) * (target_h as u64) + (orig_h as u64 / 2)) / (orig_h as u64))
                .max(1) as u32;
        (new_w, target_h)
    }
}

fn encode_image(img: &DynamicImage, format: ImageFormat, quality: u8) -> Result<Vec<u8>, String> {
    let mut cursor = Cursor::new(Vec::new());
    match format {
        ImageFormat::Jpeg => {
            let rgb = img.to_rgb8();
            let mut encoder =
                image::codecs::jpeg::JpegEncoder::new_with_quality(&mut cursor, quality);
            encoder
                .encode_image(&rgb)
                .map_err(|e| format!("JPEG encode failed: {e}"))?;
        }
        _ => {
            img.write_to(&mut cursor, format)
                .map_err(|e| format!("Encode failed: {e}"))?;
        }
    }
    Ok(cursor.into_inner())
}

fn process_inner(
    job: &Job,
    target_w: u32,
    target_h: u32,
    quality: u8,
    dont_upscale: bool,
) -> Result<(u32, u32, u32, u32, u64, u64), String> {
    let original_bytes = fs::metadata(&job.input)
        .map(|m| m.len())
        .map_err(|e| format!("Cannot read file: {e}"))?;

    let reader = ImageReader::open(&job.input).map_err(|e| format!("Cannot open file: {e}"))?;
    let reader = reader
        .with_guessed_format()
        .map_err(|e| format!("Cannot read file: {e}"))?;
    let img = reader
        .decode()
        .map_err(|e| format!("Not a readable image ({e})"))?;

    let orig_w = img.width();
    let orig_h = img.height();
    if (orig_w as u64) * (orig_h as u64) > MAX_PIXELS {
        return Err(format!(
            "Image is over the {MAX_PIXELS} megapixel safety limit for v1"
        ));
    }

    let (new_w, new_h) = compute_dims(orig_w, orig_h, target_w, target_h, dont_upscale);
    let resized = if new_w == orig_w && new_h == orig_h {
        img
    } else {
        img.resize_exact(new_w, new_h, image::imageops::FilterType::Lanczos3)
    };

    let bytes = encode_image(&resized, job.format, quality)?;
    let output_bytes = bytes.len() as u64;

    if let Some(parent) = job.output.parent() {
        fs::create_dir_all(parent).map_err(|e| format!("Cannot create output folder: {e}"))?;
    }
    let temp = job.output.with_extension("tmp");
    fs::write(&temp, &bytes).map_err(|e| format!("Cannot write output: {e}"))?;
    if job.output.exists() {
        let _ = fs::remove_file(&job.output);
    }
    fs::rename(&temp, &job.output).map_err(|e| {
        let _ = fs::remove_file(&temp);
        format!("Cannot save output: {e}")
    })?;

    Ok((orig_w, orig_h, new_w, new_h, original_bytes, output_bytes))
}

fn process_one(
    job: &Job,
    target_w: u32,
    target_h: u32,
    quality: u8,
    dont_upscale: bool,
) -> ResizeResult {
    let input_str = job.input.to_string_lossy().into_owned();
    let name = file_name(&job.input);
    match process_inner(job, target_w, target_h, quality, dont_upscale) {
        Ok((ow, oh, nw, nh, ob, nb)) => ResizeResult {
            input: input_str,
            name,
            output: Some(job.output.to_string_lossy().into_owned()),
            original_width: Some(ow),
            original_height: Some(oh),
            new_width: Some(nw),
            new_height: Some(nh),
            original_bytes: Some(ob),
            output_bytes: Some(nb),
            error: None,
        },
        Err(e) => {
            let (ow, oh) = probe_dimensions(&job.input).ok().unwrap_or((0, 0));
            ResizeResult {
                input: input_str,
                name,
                output: None,
                original_width: if ow > 0 { Some(ow) } else { None },
                original_height: if oh > 0 { Some(oh) } else { None },
                new_width: None,
                new_height: None,
                original_bytes: fs::metadata(&job.input).ok().map(|m| m.len()),
                output_bytes: None,
                error: Some(e),
            }
        }
    }
}

#[tauri::command]
async fn resize_batch(
    paths: Vec<String>,
    target_width: u32,
    target_height: u32,
    output_format: String,
    quality: u8,
    dont_upscale: bool,
    output_dir: Option<String>,
) -> Vec<ResizeResult> {
    let result = tauri::async_runtime::spawn_blocking(move || {
        let expanded = expand_paths(&paths);
        let jobs = build_jobs(&expanded, target_width, target_height, &output_format, &output_dir);
        let quality = quality.clamp(1, 100);
        let workers = worker_count(&jobs);

        let run_sequential = |jobs: &[Job]| -> Vec<ResizeResult> {
            jobs.iter()
                .map(|job| process_one(job, target_width, target_height, quality, dont_upscale))
                .collect()
        };

        if workers <= 1 {
            run_sequential(&jobs)
        } else {
            match rayon::ThreadPoolBuilder::new().num_threads(workers).build() {
                Ok(pool) => pool.install(|| {
                    jobs.par_iter()
                        .map(|job| process_one(job, target_width, target_height, quality, dont_upscale))
                        .collect::<Vec<ResizeResult>>()
                }),
                Err(_) => run_sequential(&jobs),
            }
        }
    })
    .await;
    result.unwrap_or_default()
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![inspect_images, resize_batch])
        .run(tauri::generate_context!())
        .expect("error while running ByteSize");
}
