use image::{DynamicImage, ImageDecoder, ImageFormat, ImageReader};
use rayon::prelude::*;
use serde::Serialize;
use std::collections::HashSet;
use std::fs;
use std::io::Cursor;
use std::path::{Path, PathBuf};

/// Hard ceiling for a single source image in v1: protects memory from
/// decompression bombs and absurd files. 60MP is far above a 4K photo (~8MP).
const MAX_PIXELS: u64 = 60_000_000;
const MAX_MEGAPIXELS: u64 = MAX_PIXELS / 1_000_000;

#[derive(Serialize)]
struct InspectResult {
    path: String,
    name: String,
    width: Option<u32>,
    height: Option<u32>,
    bytes: Option<u64>,
    error: Option<String>,
    animated: bool,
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
        // Never descend into generated output folders: re-adding a parent folder
        // must not re-queue its old resized copies.
        if path
            .file_name()
            .map(|n| n.to_string_lossy().eq_ignore_ascii_case("bytesize-output"))
            .unwrap_or(false)
        {
            return;
        }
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
    let mut decoder = reader
        .into_decoder()
        .map_err(|e| format!("Not a readable image ({e})"))?;
    let (w, h) = decoder.dimensions();
    let orientation = decoder
        .orientation()
        .unwrap_or(image::metadata::Orientation::NoTransforms);
    Ok(oriented_dims(w, h, orientation))
}

/// Dimensions as displayed after EXIF orientation is applied (90-degree
/// rotations swap width/height), so probes match what decoding produces.
fn oriented_dims(w: u32, h: u32, orientation: image::metadata::Orientation) -> (u32, u32) {
    use image::metadata::Orientation::*;
    match orientation {
        Rotate90 | Rotate270 | Rotate90FlipH | Rotate270FlipH => (h, w),
        _ => (w, h),
    }
}

/// True when a GIF holds more than one frame. Only the first two frames are
/// decoded to answer this; non-GIFs and unreadable files return false.
fn is_animated_gif(path: &Path) -> bool {
    let ext_is_gif = path
        .extension()
        .and_then(|e| e.to_str())
        .map(|e| e.eq_ignore_ascii_case("gif"))
        .unwrap_or(false);
    if !ext_is_gif {
        return false;
    }
    let Ok(file) = fs::File::open(path) else {
        return false;
    };
    let Ok(decoder) = image::codecs::gif::GifDecoder::new(std::io::BufReader::new(file)) else {
        return false;
    };
    let mut frames = image::AnimationDecoder::into_frames(decoder);
    frames.next().is_some() && frames.next().is_some()
}

/// Decode a file and apply its EXIF orientation, so phone photos come out
/// upright instead of sideways.
fn decode_oriented(path: &Path) -> Result<DynamicImage, String> {
    let reader = ImageReader::open(path).map_err(|e| format!("Cannot open file: {e}"))?;
    let reader = reader
        .with_guessed_format()
        .map_err(|e| format!("Cannot read file: {e}"))?;
    let mut decoder = reader
        .into_decoder()
        .map_err(|e| format!("Not a readable image ({e})"))?;
    let orientation = decoder
        .orientation()
        .unwrap_or(image::metadata::Orientation::NoTransforms);
    let mut img = DynamicImage::from_decoder(decoder)
        .map_err(|e| format!("Not a readable image ({e})"))?;
    img.apply_orientation(orientation);
    Ok(img)
}

/// Case/separator-insensitive key so Windows path collisions
/// (`Photo.jpg` vs `photo.jpg`) dedupe correctly.
fn norm_key(path: &Path) -> String {
    path.to_string_lossy().replace('\\', "/").to_lowercase()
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
        Ok((width, height)) => {
            let error = if (width as u64) * (height as u64) > MAX_PIXELS {
                Some(format!(
                    "Image is over the {MAX_MEGAPIXELS} megapixel safety limit for v1"
                ))
            } else {
                None
            };
            let animated = error.is_none()
                && (width as u64) * (height as u64) <= MAX_PIXELS
                && is_animated_gif(&path);
            InspectResult {
                path: path_str,
                name,
                width: Some(width),
                height: Some(height),
                bytes,
                error,
                animated,
            }
        }
        Err(e) => InspectResult {
            path: path_str,
            name,
            width: None,
            height: None,
            bytes,
            error: Some(e),
            animated: false,
        },
    }
}

#[tauri::command]
async fn inspect_images(paths: Vec<String>) -> Vec<InspectResult> {
    tauri::async_runtime::spawn_blocking(move || {
        expand_paths(&paths).into_iter().map(inspect_one).collect()
    })
    .await
    .unwrap_or_default()
}

fn parse_format(requested: &str, source: &Path) -> (ImageFormat, String) {
    match requested {
        "jpeg" => (ImageFormat::Jpeg, "jpg".to_string()),
        "png" => (ImageFormat::Png, "png".to_string()),
        _ => match source
            .extension()
            .and_then(|e| e.to_str())
            .map(|e| e.to_ascii_lowercase())
        {
            Some(ext) if ext == "jpg" || ext == "jpeg" => (ImageFormat::Jpeg, "jpg".to_string()),
            Some(ext) if ext == "png" => (ImageFormat::Png, "png".to_string()),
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
    let mut used: HashSet<String> = HashSet::new();
    // Outputs must never land on a queued source file.
    let input_keys: HashSet<String> = paths.iter().map(|p| norm_key(p)).collect();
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
        while used.contains(&norm_key(&candidate))
            || input_keys.contains(&norm_key(&candidate))
            || candidate.exists()
        {
            candidate = out_dir.join(format!("{stem}-{target_width}x{target_height} ({n}).{ext}"));
            n += 1;
        }
        used.insert(norm_key(&candidate));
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

/// Scale-to-cover dimensions: the larger of the two axis scales, rounded
/// up so both output dimensions are at least the target box.
fn cover_dims(orig_w: u32, orig_h: u32, target_w: u32, target_h: u32) -> (u32, u32) {
    if (target_w as u64) * (orig_h as u64) >= (target_h as u64) * (orig_w as u64) {
        let new_h = ((orig_h as u64) * (target_w as u64)).div_ceil(orig_w as u64).max(1) as u32;
        (target_w, new_h)
    } else {
        let new_w = ((orig_w as u64) * (target_h as u64)).div_ceil(orig_h as u64).max(1) as u32;
        (new_w, target_h)
    }
}

/// Composite onto white so transparent pixels turn white (not black) when a
/// format without alpha (JPEG) drops the alpha channel.
fn flatten_on_white(img: &DynamicImage) -> DynamicImage {
    let rgba = img.to_rgba8();
    let mut out = image::ImageBuffer::new(rgba.width(), rgba.height());
    for (x, y, p) in rgba.enumerate_pixels() {
        let a = p[3] as u32;
        let blend = |c: u8| ((c as u32 * a + 255 * (255 - a) + 127) / 255) as u8;
        out.put_pixel(x, y, image::Rgb([blend(p[0]), blend(p[1]), blend(p[2])]));
    }
    DynamicImage::ImageRgb8(out)
}

fn encode_image(img: &DynamicImage, format: ImageFormat, quality: u8) -> Result<Vec<u8>, String> {
    let mut cursor = Cursor::new(Vec::new());
    match format {
        ImageFormat::Jpeg => {
            let rgb = flatten_on_white(img);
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
    mode: &str,
    quality: u8,
    dont_upscale: bool,
) -> Result<(u32, u32, u32, u32, u64, u64), String> {
    let original_bytes = fs::metadata(&job.input)
        .map(|m| m.len())
        .map_err(|e| format!("Cannot read file: {e}"))?;

    // Refuse over-limit images from the header alone, before decoding allocates.
    if let Ok((pw, ph)) = probe_dimensions(&job.input) {
        if (pw as u64) * (ph as u64) > MAX_PIXELS {
            return Err(format!(
                "Image is over the {MAX_MEGAPIXELS} megapixel safety limit for v1"
            ));
        }
    }

    let img = decode_oriented(&job.input)?;

    let orig_w = img.width();
    let orig_h = img.height();
    if (orig_w as u64) * (orig_h as u64) > MAX_PIXELS {
        return Err(format!(
            "Image is over the {MAX_MEGAPIXELS} megapixel safety limit for v1"
        ));
    }

    let (resized, new_w, new_h) = match mode {
        "fill" => {
            // Scale to cover the box, then center-crop the overflow. With
            // dont_upscale, an image already inside the box keeps its size.
            if dont_upscale && orig_w <= target_w && orig_h <= target_h {
                (img, orig_w, orig_h)
            } else {
                let (cov_w, cov_h) = cover_dims(orig_w, orig_h, target_w, target_h);
                let scaled = img.resize_exact(cov_w, cov_h, image::imageops::FilterType::Lanczos3);
                let x = (cov_w - target_w) / 2;
                let y = (cov_h - target_h) / 2;
                (scaled.crop_imm(x, y, target_w, target_h), target_w, target_h)
            }
        }
        "pad" => {
            // Fit inside the box, then center on an exact-size canvas:
            // transparent where the format supports alpha, white for JPEG.
            let (fit_w, fit_h) = compute_dims(orig_w, orig_h, target_w, target_h, dont_upscale);
            let fitted = if fit_w == orig_w && fit_h == orig_h {
                img
            } else {
                img.resize_exact(fit_w, fit_h, image::imageops::FilterType::Lanczos3)
            };
            let x = (target_w - fit_w) / 2;
            let y = (target_h - fit_h) / 2;
            if job.format == ImageFormat::Jpeg {
                let mut canvas =
                    image::ImageBuffer::from_pixel(target_w, target_h, image::Rgb([255u8, 255, 255]));
                image::imageops::overlay(&mut canvas, &flatten_on_white(&fitted).to_rgb8(), x.into(), y.into());
                (DynamicImage::ImageRgb8(canvas), target_w, target_h)
            } else {
                let mut canvas =
                    image::ImageBuffer::from_pixel(target_w, target_h, image::Rgba([0u8, 0, 0, 0]));
                image::imageops::overlay(&mut canvas, &fitted.to_rgba8(), x.into(), y.into());
                (DynamicImage::ImageRgba8(canvas), target_w, target_h)
            }
        }
        _ => {
            let (fit_w, fit_h) = compute_dims(orig_w, orig_h, target_w, target_h, dont_upscale);
            let fitted = if fit_w == orig_w && fit_h == orig_h {
                img
            } else {
                img.resize_exact(fit_w, fit_h, image::imageops::FilterType::Lanczos3)
            };
            (fitted, fit_w, fit_h)
        }
    };

    let bytes = encode_image(&resized, job.format, quality)?;
    let output_bytes = bytes.len() as u64;

    if let Some(parent) = job.output.parent() {
        fs::create_dir_all(parent).map_err(|e| format!("Cannot create output folder: {e}"))?;
    }
    // Unique temp name per job: parallel workers writing same-stem outputs
    // (`photo.jpg` and `photo.png` both -> `photo-100x100`) must not share a temp file.
    static TEMP_SEQ: std::sync::atomic::AtomicU64 = std::sync::atomic::AtomicU64::new(0);
    let seq = TEMP_SEQ.fetch_add(1, std::sync::atomic::Ordering::Relaxed);
    let temp = job.output.with_extension(format!("tmp{}-{seq}", std::process::id()));
    fs::write(&temp, &bytes).map_err(|e| format!("Cannot write output: {e}"))?;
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
    mode: &str,
    quality: u8,
    dont_upscale: bool,
) -> ResizeResult {
    let input_str = job.input.to_string_lossy().into_owned();
    let name = file_name(&job.input);
    match process_inner(job, target_w, target_h, mode, quality, dont_upscale) {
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

fn base64_encode(data: &[u8]) -> String {
    const TABLE: &[u8; 64] =
        b"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
    let mut out = String::with_capacity(data.len().div_ceil(3) * 4);
    for chunk in data.chunks(3) {
        let b = |i: usize| *chunk.get(i).unwrap_or(&0) as u32;
        let n = (b(0) << 16) | (b(1) << 8) | b(2);
        out.push(TABLE[(n >> 18) as usize & 63] as char);
        out.push(TABLE[(n >> 12) as usize & 63] as char);
        out.push(if chunk.len() > 1 { TABLE[(n >> 6) as usize & 63] as char } else { '=' });
        out.push(if chunk.len() > 2 { TABLE[n as usize & 63] as char } else { '=' });
    }
    out
}

/// JPEG preview of a single image for the queue thumbnails and the preview
/// panel. Sized up to 1200px so the panel can show results at their actual
/// pixel size without upscaling. Returns None for unreadable/over-limit files.
#[tauri::command]
async fn thumbnail(path: String) -> Option<String> {
    tauri::async_runtime::spawn_blocking(move || thumbnail_inner(&path))
        .await
        .unwrap_or_default()
}

fn thumbnail_inner(path: &str) -> Option<String> {
    // Refuse over-limit images from the header alone, before decoding allocates.
    if let Ok((w, h)) = probe_dimensions(Path::new(path)) {
        if (w as u64) * (h as u64) > MAX_PIXELS {
            return None;
        }
    }
    let img = decode_oriented(Path::new(path)).ok()?;
    if (img.width() as u64) * (img.height() as u64) > MAX_PIXELS {
        return None;
    }
    let thumb = img.thumbnail(1200, 1200);
    let bytes = encode_image(&thumb, ImageFormat::Jpeg, 82).ok()?;
    Some(format!("data:image/jpeg;base64,{}", base64_encode(&bytes)))
}

#[tauri::command]
async fn resize_batch(
    paths: Vec<String>,
    target_width: u32,
    target_height: u32,
    mode: String,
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
                .map(|job| process_one(job, target_width, target_height, &mode, quality, dont_upscale))
                .collect()
        };

        if workers <= 1 {
            run_sequential(&jobs)
        } else {
            match rayon::ThreadPoolBuilder::new().num_threads(workers).build() {
                Ok(pool) => pool.install(|| {
                    jobs.par_iter()
                        .map(|job| process_one(job, target_width, target_height, &mode, quality, dont_upscale))
                        .collect::<Vec<ResizeResult>>()
                }),
                Err(_) => run_sequential(&jobs),
            }
        }
    })
    .await;
    result.unwrap_or_default()
}

async fn fetch_update(
    app: &tauri::AppHandle,
) -> Result<Option<tauri_plugin_updater::Update>, String> {
    use tauri_plugin_updater::UpdaterExt;
    let updater = app.updater().map_err(|e| e.to_string())?;
    updater.check().await.map_err(|e| e.to_string())
}

#[derive(serde::Serialize)]
struct UpdateInfo {
    current_version: String,
    latest_version: String,
    date: Option<String>,
    notes: Option<String>,
}

/// Mirrors `plugins.updater.endpoints[0]` in tauri.conf.json (keep in sync).
const UPDATES_URL: &str =
    "https://github.com/angelo-destro/ByteSize/releases/latest/download/latest.json";

/// Fetch (pub_date, notes) from the published latest.json, if reachable.
/// The updater's own check discards these when no newer version exists, but
/// the dialog still wants to show when the current release came out.
async fn fetch_latest_release() -> (Option<String>, Option<String>) {
    let Ok(resp) = reqwest::get(UPDATES_URL).await else {
        return (None, None);
    };
    let Ok(v) = resp.json::<serde_json::Value>().await else {
        return (None, None);
    };
    let date = v.get("pub_date").and_then(|x| x.as_str()).map(|s| {
        if s.len() >= 10 {
            s[..10].to_string()
        } else {
            s.to_string()
        }
    });
    let notes = v
        .get("notes")
        .and_then(|x| x.as_str())
        .map(|s| s.to_string());
    (date, notes)
}

#[tauri::command]
async fn check_update(app: tauri::AppHandle) -> Result<UpdateInfo, String> {
    let current = app.package_info().version.to_string();
    match fetch_update(&app).await? {
        Some(update) => {
            let (fetched_date, fetched_notes) = fetch_latest_release().await;
            let from_update = update.date.map(|d| {
                let s = d.to_string();
                if s.len() >= 10 {
                    s[..10].to_string()
                } else {
                    s
                }
            });
            Ok(UpdateInfo {
                current_version: current,
                latest_version: update.version.clone(),
                date: from_update.or(fetched_date),
                notes: update.body.clone().or(fetched_notes),
            })
        }
        None => {
            let (date, notes) = fetch_latest_release().await;
            Ok(UpdateInfo {
                current_version: current.clone(),
                latest_version: current,
                date,
                notes,
            })
        }
    }
}

#[tauri::command]
async fn install_update(app: tauri::AppHandle) -> Result<String, String> {
    match fetch_update(&app).await? {
        Some(update) => {
            let version = update.version.clone();
            update
                .download_and_install(|_, _| {}, || {})
                .await
                .map_err(|e| e.to_string())?;
            Ok(version)
        }
        None => Err("No update available".to_string()),
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .invoke_handler(tauri::generate_handler![
            inspect_images,
            resize_batch,
            thumbnail,
            check_update,
            install_update
        ])
        .run(tauri::generate_context!())
        .expect("error while running ByteSize");
}

#[cfg(test)]
mod tests {
    use super::*;
    use image::metadata::Orientation;

    #[test]
    fn fit_dims_cases() {
        assert_eq!(compute_dims(3840, 2160, 1200, 1200, true), (1200, 675));
        assert_eq!(compute_dims(320, 200, 1200, 1200, true), (320, 200));
        assert_eq!(compute_dims(320, 200, 1200, 1200, false), (1200, 750));
    }

    #[test]
    fn cover_dims_cases() {
        assert_eq!(cover_dims(3840, 2160, 600, 600), (1067, 600));
        assert_eq!(cover_dims(335, 597, 600, 600), (600, 1070));
    }

    #[test]
    fn format_fallbacks() {
        // WebP is no longer an output format: a WebP source falls back to PNG,
        // and an unrecognized requested format falls through to the source format.
        assert_eq!(
            parse_format("webp", Path::new("a.jpg")),
            (ImageFormat::Jpeg, "jpg".to_string())
        );
        assert_eq!(
            parse_format("original", Path::new("a.webp")),
            (ImageFormat::Png, "png".to_string())
        );
        assert_eq!(
            parse_format("original", Path::new("a.gif")),
            (ImageFormat::Gif, "gif".to_string())
        );
        assert_eq!(
            parse_format("jpeg", Path::new("a.png")),
            (ImageFormat::Jpeg, "jpg".to_string())
        );
    }

    #[test]
    fn job_names_never_collide_or_overwrite_inputs() {
        // Relative generic paths so the test runs the same on Windows and Linux.
        let inputs = vec![
            PathBuf::from("a/photo.jpg"),
            PathBuf::from("b/PHOTO.png"),
            PathBuf::from("out/photo-100x100.jpg"),
        ];
        let jobs = build_jobs(&inputs, 100, 100, "original", &Some("out".to_string()));
        let keys: Vec<String> = jobs.iter().map(|j| norm_key(&j.output)).collect();
        let unique: HashSet<&String> = keys.iter().collect();
        assert_eq!(unique.len(), 3, "outputs must be distinct: {keys:?}");
        let input_keys: HashSet<String> = inputs.iter().map(|p| norm_key(p)).collect();
        assert!(
            keys.iter().all(|k| !input_keys.contains(k)),
            "no output may land on a queued source: {keys:?}"
        );
        // photo.jpg -> photo-100x100.jpg would hit the third input, so it must be suffixed.
        assert!(keys[0].ends_with("photo-100x100 (2).jpg"), "got {}", keys[0]);
    }

    #[test]
    fn existing_output_on_disk_gets_suffix() {
        let root =
            std::env::temp_dir().join(format!("bytesize-test-exists-{}", std::process::id()));
        fs::create_dir_all(&root).unwrap();
        fs::write(root.join("photo-100x100.jpg"), b"old").unwrap();
        let inputs = vec![root.join("photo.jpg")];
        let jobs = build_jobs(
            &inputs,
            100,
            100,
            "original",
            &Some(root.to_string_lossy().into_owned()),
        );
        let _ = fs::remove_dir_all(&root);
        assert_eq!(jobs.len(), 1);
        assert!(
            norm_key(&jobs[0].output).ends_with("photo-100x100 (2).jpg"),
            "got {}",
            jobs[0].output.display()
        );
    }

    #[test]
    fn animated_gif_detection() {
        const STILL_GIF: &[u8] = &[71,73,70,56,55,97,8,0,8,0,129,0,0,255,0,0,0,0,0,0,0,0,0,0,0,44,0,0,0,0,8,0,8,0,0,8,15,0,1,8,28,72,176,160,193,131,8,19,42,76,24,16,0,59];
        const ANIM_GIF: &[u8] = &[71,73,70,56,57,97,8,0,8,0,129,0,0,255,0,0,0,0,0,0,0,0,0,33,255,11,78,69,84,83,67,65,80,69,50,46,48,3,1,0,0,0,33,249,4,0,10,0,0,0,44,0,0,0,0,8,0,8,0,0,8,15,0,1,8,28,72,176,160,193,131,8,19,42,76,24,16,0,33,249,4,1,10,0,1,0,44,0,0,0,0,8,0,8,0,129,0,0,255,0,0,0,0,0,0,0,0,0,8,15,0,1,8,28,72,176,160,193,131,8,19,42,76,24,16,0,59];
        let root = std::env::temp_dir().join(format!("bytesize-test-gif-{}", std::process::id()));
        fs::create_dir_all(&root).unwrap();
        let still = root.join("still.gif");
        let anim = root.join("anim.gif");
        fs::write(&still, STILL_GIF).unwrap();
        fs::write(&anim, ANIM_GIF).unwrap();
        let still_flag = is_animated_gif(&still);
        let anim_flag = is_animated_gif(&anim);
        let _ = fs::remove_dir_all(&root);
        assert!(!still_flag, "single-frame GIF must not count as animated");
        assert!(anim_flag, "two-frame GIF must count as animated");
    }

    #[test]
    fn flatten_transparent_becomes_white() {
        let img = DynamicImage::ImageRgba8(image::ImageBuffer::from_pixel(
            2,
            1,
            image::Rgba([255, 0, 0, 0]),
        ));
        let rgb = flatten_on_white(&img).to_rgb8();
        assert_eq!(rgb.get_pixel(0, 0).0, [255, 255, 255]);
        let opaque = DynamicImage::ImageRgba8(image::ImageBuffer::from_pixel(
            1,
            1,
            image::Rgba([10, 20, 30, 255]),
        ));
        assert_eq!(flatten_on_white(&opaque).to_rgb8().get_pixel(0, 0).0, [10, 20, 30]);
    }

    #[test]
    fn oriented_dims_swaps_only_for_rotations() {
        assert_eq!(oriented_dims(400, 200, Orientation::Rotate90), (200, 400));
        assert_eq!(oriented_dims(400, 200, Orientation::Rotate270FlipH), (200, 400));
        assert_eq!(oriented_dims(400, 200, Orientation::NoTransforms), (400, 200));
        assert_eq!(oriented_dims(400, 200, Orientation::FlipHorizontal), (400, 200));
        assert_eq!(oriented_dims(400, 200, Orientation::Rotate180), (400, 200));
    }

    #[test]
    fn folder_walk_skips_bytesize_output() {
        let root = std::env::temp_dir().join(format!("bytesize-test-{}", std::process::id()));
        let out_dir = root.join("bytesize-output");
        fs::create_dir_all(&out_dir).unwrap();
        fs::write(root.join("keep.jpg"), b"x").unwrap();
        fs::write(out_dir.join("old.jpg"), b"x").unwrap();
        let found = expand_paths(&[root.to_string_lossy().into_owned()]);
        let _ = fs::remove_dir_all(&root);
        assert_eq!(found.len(), 1, "expected only keep.jpg, got {found:?}");
        assert!(found[0].ends_with("keep.jpg"));
    }

    #[test]
    fn norm_key_ignores_case_and_separators() {
        assert_eq!(
            norm_key(Path::new(r"C:\A\Photo.JPG")),
            norm_key(Path::new("c:/a/photo.jpg"))
        );
    }
}
