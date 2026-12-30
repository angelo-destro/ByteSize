use image::{DynamicImage, ImageDecoder, ImageFormat, ImageReader};
use rayon::prelude::*;
use serde::Serialize;
use std::collections::{HashMap, HashSet};
use std::fs;
use std::io::Cursor;
use std::path::{Path, PathBuf};

/// Hard ceiling for a single source image in v1: protects memory from
/// decompression bombs and absurd files. 60MP is far above a 4K photo (~8MP).
const MAX_PIXELS: u64 = 60_000_000;
const MAX_MEGAPIXELS: u64 = MAX_PIXELS / 1_000_000;
/// Reject absurdly large source files before any decoder reads them:
/// the JPEG decoder loads the whole stream before applying limits.
const MAX_FILE_BYTES: u64 = 512 * 1024 * 1024;
/// Bounds for recursive folder walks (cycle/depth/count safety).
const MAX_WALK_DEPTH: u32 = 64;
const MAX_EXPANDED_ENTRIES: usize = 100_000;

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

fn collect_recursive(
    path: &Path,
    out: &mut Vec<PathBuf>,
    images_only: bool,
    visited: &mut HashSet<PathBuf>,
    depth: u32,
    is_root: bool,
) {
    if out.len() >= MAX_EXPANDED_ENTRIES || depth > MAX_WALK_DEPTH {
        return;
    }
    // Never descend into symlinked directories below the dropped root: a
    // symlink/junction cycle would otherwise loop (or wander outside the
    // folder the user chose) forever. Symlinked image *files* still count.
    let is_link = path
        .symlink_metadata()
        .map(|m| m.file_type().is_symlink())
        .unwrap_or(false);
    if path.is_dir() {
        if is_link && !is_root {
            return;
        }
        // Never descend into generated output folders: re-adding a parent folder
        // must not re-queue its old resized copies.
        if path
            .file_name()
            .map(|n| n.to_string_lossy().eq_ignore_ascii_case("bytesize-output"))
            .unwrap_or(false)
        {
            return;
        }
        // Cycle guard for hard linked/cross-linked real directories.
        let canonical = fs::canonicalize(path).unwrap_or_else(|_| path.to_path_buf());
        if !visited.insert(canonical) {
            return;
        }
        let mut entries: Vec<PathBuf> = match fs::read_dir(path) {
            Ok(rd) => rd.filter_map(|e| e.ok().map(|e| e.path())).collect(),
            Err(_) => Vec::new(),
        };
        entries.sort();
        for entry in entries {
            if out.len() >= MAX_EXPANDED_ENTRIES {
                return;
            }
            collect_recursive(&entry, out, true, visited, depth + 1, false);
        }
    } else if path.is_file() && (!images_only || is_image_path(path)) {
        out.push(path.to_path_buf());
    }
}

/// Expand dropped files/folders into a flat, de-duplicated file list.
/// Directories are walked recursively (images only); single files pass through.
fn expand_paths(paths: &[String]) -> Vec<PathBuf> {
    let mut out: Vec<PathBuf> = Vec::new();
    let mut visited: HashSet<PathBuf> = HashSet::new();
    for p in paths {
        collect_recursive(Path::new(p), &mut out, false, &mut visited, 0, true);
    }
    let mut seen = HashSet::new();
    out.retain(|p| seen.insert(p.clone()));
    out
}

/// Bound total file size before any decoder opens it: some decoders (JPEG)
/// read the whole stream before applying their own limits.
fn check_file_size(path: &Path) -> Result<(), String> {
    let len = fs::metadata(path)
        .map(|m| m.len())
        .map_err(|e| e.to_string())?;
    if len > MAX_FILE_BYTES {
        return Err(format!(
            "File is over the {} MiB safety limit",
            MAX_FILE_BYTES / 1024 / 1024
        ));
    }
    Ok(())
}

fn limits_with_alloc(max_alloc: u64) -> image::Limits {
    let mut limits = image::Limits::default();
    limits.max_alloc = Some(max_alloc);
    limits
}

fn probe_dimensions(path: &Path) -> Result<(u32, u32), String> {
    check_file_size(path)?;
    let mut reader = ImageReader::open(path).map_err(|e| e.to_string())?;
    let mut reader = reader
        .with_guessed_format()
        .map_err(|e| e.to_string())?;
    // Tight budget for the header probe: ancillary chunks (PNG iCCP/text,
    // EXIF) are parsed during decoder construction, before dimensions are
    // compared with MAX_PIXELS.
    reader.limits(limits_with_alloc(16 * 1024 * 1024));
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
    let Ok(mut decoder) = image::codecs::gif::GifDecoder::new(std::io::BufReader::new(file))
    else {
        return false;
    };
    // GifDecoder::new uses no_limits(); cap allocations at the pixel ceiling
    // (x4 for RGBA) so a huge frame descriptor cannot force a giant buffer.
    if decoder
        .set_limits(limits_with_alloc(MAX_PIXELS * 4))
        .is_err()
    {
        return false;
    }
    let mut frames = image::AnimationDecoder::into_frames(decoder);
    frames.next().is_some() && frames.next().is_some()
}

/// Decode a file and apply its EXIF orientation, so phone photos come out
/// upright instead of sideways.
fn decode_oriented(path: &Path) -> Result<DynamicImage, String> {
    check_file_size(path).map_err(|e| format!("Cannot read file: {e}"))?;
    let mut reader = ImageReader::open(path).map_err(|e| format!("Cannot open file: {e}"))?;
    let mut reader = reader
        .with_guessed_format()
        .map_err(|e| format!("Cannot read file: {e}"))?;
    // PNG gets its own small ancillary pool (its 64MiB default); other formats
    // may legitimately allocate up to the 60MP pixel ceiling (x4 RGBA).
    let decode_alloc = if reader.format() == Some(ImageFormat::Png) {
        64 * 1024 * 1024
    } else {
        MAX_PIXELS * 4
    };
    reader.limits(limits_with_alloc(decode_alloc));
    let mut decoder = reader
        .into_decoder()
        .map_err(|e| format!("Not a readable image ({e})"))?;
    // Enforce the pixel ceiling on this decoder before it allocates.
    let (w, h) = decoder.dimensions();
    if (w as u64) * (h as u64) > MAX_PIXELS {
        return Err(format!(
            "Image is over the {MAX_MEGAPIXELS} megapixel safety limit for v1"
        ));
    }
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

/// Normalized crop-window position: 0.0 is the left/top edge, 0.5 is centered,
/// and 1.0 is the right/bottom edge. Only used by Crop mode.
#[derive(Clone, Copy, Debug, serde::Deserialize)]
#[serde(default)]
struct CropPos {
    x: f64,
    y: f64,
}

impl Default for CropPos {
    fn default() -> Self {
        Self { x: 0.5, y: 0.5 }
    }
}

impl CropPos {
    fn clamped(self) -> Self {
        let fix = |v: f64| {
            if v.is_finite() {
                v.clamp(0.0, 1.0)
            } else {
                0.5
            }
        };
        Self {
            x: fix(self.x),
            y: fix(self.y),
        }
    }
}

/// Final output dimensions for one image, matching what process_inner produces.
fn output_dims(
    orig_w: u32,
    orig_h: u32,
    target_w: u32,
    target_h: u32,
    mode: &str,
    dont_upscale: bool,
) -> (u32, u32) {
    match mode {
        "fill" => crop_dims(orig_w, orig_h, target_w, target_h, dont_upscale),
        "pad" => (target_w, target_h),
        _ => compute_dims(orig_w, orig_h, target_w, target_h, dont_upscale),
    }
}

struct Job {
    input: PathBuf,
    output: PathBuf,
    format: ImageFormat,
    crop: CropPos,
}

fn build_jobs(
    paths: &[PathBuf],
    target_width: u32,
    target_height: u32,
    mode: &str,
    dont_upscale: bool,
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
        // Name outputs after their actual dimensions, not the requested box:
        // Fit (and Crop with Never enlarge) can produce something smaller.
        let (out_w, out_h) = probe_dimensions(input)
            .map(|(ow, oh)| {
                output_dims(ow, oh, target_width, target_height, mode, dont_upscale)
            })
            .unwrap_or((target_width, target_height));
        let base_name = format!("{stem}-{out_w}x{out_h}");
        let mut candidate = out_dir.join(format!("{base_name}.{ext}"));
        let mut n = 2;
        while used.contains(&norm_key(&candidate))
            || input_keys.contains(&norm_key(&candidate))
            || candidate.exists()
        {
            candidate = out_dir.join(format!("{base_name} ({n}).{ext}"));
            n += 1;
        }
        used.insert(norm_key(&candidate));
        jobs.push(Job {
            input: input.clone(),
            output: candidate,
            format,
            crop: CropPos::default(),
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

/// Largest centered source crop matching the target box's aspect ratio.
/// Returns (crop_w, crop_h) within the original bounds.
fn aspect_crop_dims(orig_w: u32, orig_h: u32, target_w: u32, target_h: u32) -> (u32, u32) {
    if (orig_w as u64) * (target_h as u64) >= (orig_h as u64) * (target_w as u64) {
        // Source is as wide as (or wider than) the target: use full height.
        let cw = ((orig_h as u64) * (target_w as u64) + (target_h as u64) / 2) / (target_h as u64);
        (cw.clamp(1, orig_w as u64) as u32, orig_h)
    } else {
        // Source is narrower than the target: use full width.
        let ch = ((orig_w as u64) * (target_h as u64) + (target_w as u64) / 2) / (target_w as u64);
        (orig_w, ch.clamp(1, orig_h as u64) as u32)
    }
}

/// Crop output dimensions: exactly the target box when upscaling is allowed;
/// with dont_upscale, the largest target-aspect crop that fits without enlargement.
fn crop_dims(
    orig_w: u32,
    orig_h: u32,
    target_w: u32,
    target_h: u32,
    dont_upscale: bool,
) -> (u32, u32) {
    if !dont_upscale {
        return (target_w, target_h);
    }
    let (cw, ch) = aspect_crop_dims(orig_w, orig_h, target_w, target_h);
    (cw.min(target_w), ch.min(target_h))
}

/// Top-left pixel of the crop window inside the source for a normalized
/// position, clamped so the window always stays fully inside the source.
fn crop_origin(
    orig_w: u32,
    orig_h: u32,
    crop_w: u32,
    crop_h: u32,
    pos: CropPos,
) -> (u32, u32) {
    let pos = pos.clamped();
    let max_x = orig_w.saturating_sub(crop_w);
    let max_y = orig_h.saturating_sub(crop_h);
    let x = ((max_x as f64) * pos.x).round() as u32;
    let y = ((max_y as f64) * pos.y).round() as u32;
    (x.min(max_x), y.min(max_y))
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
        ImageFormat::WebP => {
            // image's WebP wrapper is lossless-only; use its underlying encoder
            // directly so the quality slider controls lossy WebP compression.
            let mut params = image_webp::EncoderParams::default();
            params.use_lossy = true;
            params.lossy_quality = quality.clamp(1, 100);
            let mut encoder = image_webp::WebPEncoder::new(&mut cursor);
            encoder.set_params(params);
            let result = if img.color().has_alpha() {
                let rgba = img.to_rgba8();
                encoder.encode(
                    rgba.as_raw(),
                    rgba.width(),
                    rgba.height(),
                    image_webp::ColorType::Rgba8,
                )
            } else {
                let rgb = img.to_rgb8();
                encoder.encode(
                    rgb.as_raw(),
                    rgb.width(),
                    rgb.height(),
                    image_webp::ColorType::Rgb8,
                )
            };
            result.map_err(|e| format!("WebP encode failed: {e}"))?;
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
    // Fail closed: an unprobeable file is not decoded either.
    match probe_dimensions(&job.input) {
        Ok((pw, ph)) if (pw as u64) * (ph as u64) > MAX_PIXELS => {
            return Err(format!(
                "Image is over the {MAX_MEGAPIXELS} megapixel safety limit for v1"
            ));
        }
        Ok(_) => {}
        Err(e) => return Err(e),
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
            // Crop the source to the target aspect ratio using this image's
            // saved position, then scale to the output size. With dont_upscale,
            // the output is clamped to the largest crop that fits without
            // enlarging any pixels.
            let (crop_w, crop_h) = aspect_crop_dims(orig_w, orig_h, target_w, target_h);
            let (out_w, out_h) = crop_dims(orig_w, orig_h, target_w, target_h, dont_upscale);
            let (x, y) = crop_origin(orig_w, orig_h, crop_w, crop_h, job.crop);
            let cropped = img.crop_imm(x, y, crop_w, crop_h);
            let resized = if crop_w == out_w && crop_h == out_h {
                cropped
            } else {
                cropped.resize_exact(out_w, out_h, image::imageops::FilterType::Lanczos3)
            };
            (resized, out_w, out_h)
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
                let mut canvas = image::ImageBuffer::from_pixel(
                    target_w,
                    target_h,
                    image::Rgb([255u8, 255, 255]),
                );
                image::imageops::overlay(&mut canvas, &flatten_on_white(&fitted).to_rgb8(), x.into(), y.into());
                (DynamicImage::ImageRgb8(canvas), target_w, target_h)
            } else {
                let mut canvas = image::ImageBuffer::from_pixel(
                    target_w,
                    target_h,
                    image::Rgba([0u8, 0, 0, 0]),
                );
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
        // Refuse a symlinked output directory (e.g. a swapped bytesize-output
        // junction): writes would land outside the folder the user chose.
        if let Ok(md) = fs::symlink_metadata(parent) {
            if md.file_type().is_symlink() {
                return Err(
                    "Output folder is a symbolic link; refusing to write through it".to_string(),
                );
            }
        }
        fs::create_dir_all(parent).map_err(|e| format!("Cannot create output folder: {e}"))?;
        if let Ok(md) = fs::symlink_metadata(parent) {
            if md.file_type().is_symlink() {
                return Err(
                    "Output folder is a symbolic link; refusing to write through it".to_string(),
                );
            }
        }
    }
    // Unpredictable temp name per job, created exclusively: parallel workers
    // writing same-stem outputs must not share a temp file, and a pre-planted
    // symlink at the temp path must never be followed.
    static TEMP_SEQ: std::sync::atomic::AtomicU64 = std::sync::atomic::AtomicU64::new(0);
    let write_temp = |seq: u64| -> Result<PathBuf, String> {
        let nanos = std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .map(|d| d.as_nanos() as u64)
            .unwrap_or(0);
        let temp = job
            .output
            .with_extension(format!("tmp{}-{seq}-{nanos:x}", std::process::id()));
        let mut file = fs::OpenOptions::new()
            .write(true)
            .create_new(true)
            .open(&temp)
            .map_err(|e| format!("Cannot write output: {e}"))?;
        use std::io::Write;
        file.write_all(&bytes)
            .map_err(|e| format!("Cannot write output: {e}"))?;
        Ok(temp)
    };
    let mut temp: Option<PathBuf> = None;
    let mut last_err = String::new();
    for _ in 0..8 {
        let seq = TEMP_SEQ.fetch_add(1, std::sync::atomic::Ordering::Relaxed);
        match write_temp(seq) {
            Ok(p) => {
                temp = Some(p);
                break;
            }
            Err(e) => last_err = e,
        }
    }
    let temp = match temp {
        Some(t) => t,
        None => return Err(last_err),
    };
    // Never replace an existing destination (it may have appeared, or been
    // swapped in, since build_jobs named this job).
    if fs::symlink_metadata(&job.output).is_ok() {
        let _ = fs::remove_file(&temp);
        return Err("Output file already exists; refusing to overwrite it".to_string());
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
    match probe_dimensions(Path::new(path)) {
        Ok((w, h)) if (w as u64) * (h as u64) > MAX_PIXELS => return None,
        Ok(_) => {}
        Err(_) => return None,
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
    crop_positions: Option<HashMap<String, CropPos>>,
) -> Vec<ResizeResult> {
    let result = tauri::async_runtime::spawn_blocking(move || {
        let expanded = expand_paths(&paths);
        let mut jobs = build_jobs(
            &expanded,
            target_width,
            target_height,
            &mode,
            dont_upscale,
            &output_format,
            &output_dir,
        );
        let crops: HashMap<String, CropPos> = crop_positions
            .unwrap_or_default()
            .into_iter()
            .map(|(path, pos)| (norm_key(Path::new(&path)), pos.clamped()))
            .collect();
        for job in &mut jobs {
            if let Some(&pos) = crops.get(&norm_key(&job.input)) {
                job.crop = pos;
            }
        }
        let quality = quality.clamp(1, 100);
        let workers = worker_count(&jobs);

        let run_sequential = |jobs: &[Job]| -> Vec<ResizeResult> {
            jobs.iter()
                .map(|job| {
                    process_one(job, target_width, target_height, &mode, quality, dont_upscale)
                })
                .collect()
        };

        if workers <= 1 {
            run_sequential(&jobs)
        } else {
            match rayon::ThreadPoolBuilder::new().num_threads(workers).build() {
                Ok(pool) => pool.install(|| {
                    jobs.par_iter()
                        .map(|job| {
                            process_one(job, target_width, target_height, &mode, quality, dont_upscale)
                        })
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
}

/// Mirrors `plugins.updater.endpoints[0]` in tauri.conf.json (keep in sync).
const UPDATES_URL: &str =
    "https://github.com/angelo-destro/ByteSize/releases/latest/download/latest.json";

/// First 10 bytes of a date string, stopping early when byte 10 would cut a
/// multibyte character instead of panicking on a peer-supplied value.
fn extract_date_prefix(s: &str) -> String {
    s.get(..10).unwrap_or(s).to_string()
}

/// Fetch pub_date from the published latest.json, if reachable.
/// The updater's own check discards this when no newer version exists, but
/// the dialog still wants to show when the current release came out.
/// The body is capped (1 MiB, far above a real latest.json) with a short
/// timeout so a hostile or broken endpoint cannot exhaust memory or hang.
async fn fetch_latest_release_date() -> Option<String> {
    const MAX_BODY: usize = 1_048_576;
    let client = reqwest::Client::builder()
        .timeout(std::time::Duration::from_secs(10))
        .build()
        .ok()?;
    let mut resp = client.get(UPDATES_URL).send().await.ok()?;
    let mut buf: Vec<u8> = Vec::new();
    loop {
        match resp.chunk().await {
            Ok(Some(chunk)) => {
                if buf.len() + chunk.len() > MAX_BODY {
                    return None;
                }
                buf.extend_from_slice(&chunk);
            }
            Ok(None) => break,
            Err(_) => return None,
        }
    }
    let v: serde_json::Value = serde_json::from_slice(&buf).ok()?;
    v.get("pub_date")
        .and_then(|x| x.as_str())
        .map(extract_date_prefix)
}

#[tauri::command]
async fn check_update(app: tauri::AppHandle) -> Result<UpdateInfo, String> {
    let current = app.package_info().version.to_string();
    match fetch_update(&app).await? {
        Some(update) => {
            let fetched_date = fetch_latest_release_date().await;
            let from_update = update
                .date
                .map(|d| extract_date_prefix(&d.to_string()));
            Ok(UpdateInfo {
                current_version: current,
                latest_version: update.version.clone(),
                date: from_update.or(fetched_date),
            })
        }
        None => {
            let date = fetch_latest_release_date().await;
            Ok(UpdateInfo {
                current_version: current.clone(),
                latest_version: current,
                date,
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
    use image::GenericImageView;

    #[test]
    fn fit_dims_cases() {
        assert_eq!(compute_dims(3840, 2160, 1200, 1200, true), (1200, 675));
        assert_eq!(compute_dims(320, 200, 1200, 1200, true), (320, 200));
        assert_eq!(compute_dims(320, 200, 1200, 1200, false), (1200, 750));
        // Fit treats W x H as a bounding box: a 1920x1080 image inside a
        // 300x600 target is width-limited and stops at 300x169.
        assert_eq!(compute_dims(1920, 1080, 300, 600, true), (300, 169));
        assert_eq!(compute_dims(1920, 1080, 300, 600, false), (300, 169));
        assert_eq!(compute_dims(335, 597, 300, 600, false), (300, 535));
    }

    #[test]
    fn output_dims_across_modes() {
        // Fit keeps the whole image inside the target box, preserving orientation.
        assert_eq!(output_dims(335, 597, 1200, 800, "fit", true), (335, 597));
        assert_eq!(output_dims(335, 597, 1200, 800, "fit", false), (449, 800));
        assert_eq!(output_dims(1920, 1080, 300, 600, "fit", true), (300, 169));
        assert_eq!(output_dims(1600, 900, 1200, 800, "fit", true), (1200, 675));
        // Crop covers the box shape; with Never enlarge it may land below target.
        assert_eq!(output_dims(1080, 1920, 300, 600, "fill", false), (300, 600));
        assert_eq!(output_dims(1080, 1920, 1200, 800, "fill", true), (1080, 720));
        // Pad always produces the exact target canvas.
        assert_eq!(output_dims(1080, 1920, 300, 600, "pad", true), (300, 600));
    }

    #[test]
    fn crop_dims_cases() {
        // Never enlarge: exact target when the source is large enough,
        // otherwise the largest target-aspect crop below the target.
        assert_eq!(crop_dims(3848, 2160, 1200, 1200, true), (1200, 1200));
        assert_eq!(crop_dims(1920, 1080, 1200, 1200, true), (1080, 1080));
        assert_eq!(crop_dims(720, 500, 1200, 1200, true), (500, 500));
        assert_eq!(crop_dims(250, 250, 1200, 1200, true), (250, 250));
        assert_eq!(crop_dims(1450, 1080, 1200, 1200, true), (1080, 1080));
        assert_eq!(crop_dims(1080, 1920, 1200, 1200, true), (1080, 1080));
        // Allow enlargement: always the exact target box.
        assert_eq!(crop_dims(720, 500, 1200, 1200, false), (1200, 1200));
        // Non-square target (16:9 crop from 1450x1080 without upscaling).
        assert_eq!(aspect_crop_dims(1450, 1080, 1600, 900), (1450, 816));
        assert_eq!(crop_dims(1450, 1080, 1600, 900, true), (1450, 816));
    }

    #[test]
    fn crop_and_pad_outputs_respect_never_enlarge() {
        let root =
            std::env::temp_dir().join(format!("bytesize-test-modes-{}", std::process::id()));
        let _ = fs::remove_dir_all(&root);
        fs::create_dir_all(&root).unwrap();
        let input = root.join("small.png");
        let src = DynamicImage::ImageRgba8(image::ImageBuffer::from_pixel(
            720,
            500,
            image::Rgba([10u8, 200, 30, 255]),
        ));
        src.save(&input).unwrap();

        // Crop with Never enlarge: 720x500 -> centered 500x500 square, no upscaling.
        let crop_out = root.join("crop.png");
        let crop_job = Job {
            input: input.clone(),
            output: crop_out.clone(),
            format: ImageFormat::Png,
            crop: CropPos::default(),
        };
        let (ow, oh, nw, nh, _, _) =
            process_inner(&crop_job, 1200, 1200, "fill", 85, true).unwrap();
        assert_eq!((ow, oh), (720, 500));
        assert_eq!((nw, nh), (500, 500));
        assert_eq!(image::open(&crop_out).unwrap().dimensions(), (500, 500));

        // Without the safeguard, Crop reaches the exact target box.
        let crop_big = root.join("crop-big.png");
        let crop_big_job = Job {
            input: input.clone(),
            output: crop_big.clone(),
            format: ImageFormat::Png,
            crop: CropPos::default(),
        };
        let (_, _, nw, nh, _, _) =
            process_inner(&crop_big_job, 1200, 1200, "fill", 85, false).unwrap();
        assert_eq!((nw, nh), (1200, 1200));
        assert_eq!(image::open(&crop_big).unwrap().dimensions(), (1200, 1200));

        // Pad with Never enlarge: target-size canvas, image drawn at original size.
        let pad_out = root.join("pad.png");
        let pad_job = Job {
            input: input.clone(),
            output: pad_out.clone(),
            format: ImageFormat::Png,
            crop: CropPos::default(),
        };
        let (_, _, nw, nh, _, _) =
            process_inner(&pad_job, 1200, 1200, "pad", 85, true).unwrap();
        assert_eq!((nw, nh), (1200, 1200));
        let padded = image::open(&pad_out).unwrap().to_rgba8();
        assert_eq!(padded.dimensions(), (1200, 1200));
        // 720x500 content centered: x in 240..960, y in 350..850.
        assert_eq!(padded.get_pixel(600, 600).0[3], 255);
        assert_eq!(padded.get_pixel(240, 350).0[3], 255);
        assert_eq!(padded.get_pixel(239, 350).0[3], 0);
        assert_eq!(padded.get_pixel(10, 10).0[3], 0);

        let _ = fs::remove_dir_all(&root);
    }

    #[test]
    fn crop_origin_cases() {
        assert_eq!(crop_origin(1920, 1080, 1080, 1080, CropPos::default()), (420, 0));
        assert_eq!(
            crop_origin(1920, 1080, 1080, 1080, CropPos { x: 0.0, y: 0.0 }),
            (0, 0)
        );
        assert_eq!(
            crop_origin(1920, 1080, 1080, 1080, CropPos { x: 1.0, y: 1.0 }),
            (840, 0)
        );
        // Out-of-range and non-finite values clamp safely.
        assert_eq!(
            crop_origin(1920, 1080, 1080, 1080, CropPos { x: 4.0, y: -2.0 }),
            (840, 0)
        );
        assert_eq!(
            crop_origin(1920, 1080, 1080, 1080, CropPos { x: f64::NAN, y: f64::NAN }),
            (420, 0)
        );
        assert_eq!(crop_origin(250, 250, 250, 250, CropPos { x: 1.0, y: 1.0 }), (0, 0));
    }

    #[test]
    fn crop_uses_per_image_position() {
        let root =
            std::env::temp_dir().join(format!("bytesize-test-crop-pos-{}", std::process::id()));
        let _ = fs::remove_dir_all(&root);
        fs::create_dir_all(&root).unwrap();
        let input = root.join("halves.png");
        // 4x2 source: left half red, right half blue.
        let mut src = image::ImageBuffer::from_pixel(4, 2, image::Rgba([255u8, 0, 0, 255]));
        for x in 2..4 {
            for y in 0..2 {
                src.put_pixel(x, y, image::Rgba([0u8, 0, 255, 255]));
            }
        }
        DynamicImage::ImageRgba8(src).save(&input).unwrap();

        // Crop 2x2 from the right edge -> entirely blue.
        let right_out = root.join("right.png");
        let right_job = Job {
            input: input.clone(),
            output: right_out.clone(),
            format: ImageFormat::Png,
            crop: CropPos { x: 1.0, y: 0.5 },
        };
        process_inner(&right_job, 2, 2, "fill", 85, true).unwrap();
        let right = image::open(&right_out).unwrap().to_rgba8();
        assert_eq!(right.dimensions(), (2, 2));
        assert_eq!(right.get_pixel(0, 0).0, [0, 0, 255, 255]);
        assert_eq!(right.get_pixel(1, 1).0, [0, 0, 255, 255]);

        // Crop 2x2 from the left edge -> entirely red.
        let left_out = root.join("left.png");
        let left_job = Job {
            input: input.clone(),
            output: left_out.clone(),
            format: ImageFormat::Png,
            crop: CropPos { x: 0.0, y: 0.5 },
        };
        process_inner(&left_job, 2, 2, "fill", 85, true).unwrap();
        let left = image::open(&left_out).unwrap().to_rgba8();
        assert_eq!(left.get_pixel(0, 0).0, [255, 0, 0, 255]);

        let _ = fs::remove_dir_all(&root);
    }

    #[test]
    fn format_fallbacks() {
        // Explicit WebP is supported, and WebP sources keep their format under Original.
        assert_eq!(
            parse_format("webp", Path::new("a.jpg")),
            (ImageFormat::WebP, "webp".to_string())
        );
        assert_eq!(
            parse_format("original", Path::new("a.webp")),
            (ImageFormat::WebP, "webp".to_string())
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
    fn webp_encoding_uses_quality_and_preserves_alpha() {
        // A detailed alpha image: lower quality should be smaller, and the
        // lossy encoder must keep transparency intact.
        let img = DynamicImage::ImageRgba8(image::ImageBuffer::from_fn(
            64,
            64,
            |x, y| {
                let alpha = if x < 32 { 0 } else { 255 };
                let r = ((x * 37 + y * 17) % 256) as u8;
                let g = ((x * 11 + y * 53) % 256) as u8;
                let b = ((x * 71 + y * 29) % 256) as u8;
                image::Rgba([r, g, b, alpha])
            },
        ));
        let low = encode_image(&img, ImageFormat::WebP, 20).unwrap();
        let high = encode_image(&img, ImageFormat::WebP, 95).unwrap();
        assert!(low.starts_with(b"RIFF") && &low[8..12] == b"WEBP");
        assert_ne!(low, high, "quality setting must affect WebP output");
        assert!(
            low.len() < high.len(),
            "lower quality should be smaller: low={} high={}",
            low.len(),
            high.len()
        );
        let decoded = image::load_from_memory_with_format(&high, ImageFormat::WebP)
            .unwrap()
            .to_rgba8();
        assert_eq!(decoded.dimensions(), (64, 64));
        assert_eq!(decoded.get_pixel(0, 0)[3], 0);
        assert_eq!(decoded.get_pixel(32, 0)[3], 255);
    }

    #[test]
    fn webp_output_uses_webp_extension_and_preserves_alpha() {
        let root = std::env::temp_dir().join(format!("bytesize-test-webp-{}", std::process::id()));
        let _ = fs::remove_dir_all(&root);
        fs::create_dir_all(&root).unwrap();
        let input = root.join("tile.png");
        let src = DynamicImage::ImageRgba8(image::ImageBuffer::from_fn(
            16,
            16,
            |x, _| {
                let alpha = if x < 8 { 0 } else { 255 };
                image::Rgba([200, 40, 90, alpha])
            },
        ));
        src.save(&input).unwrap();
        let jobs = build_jobs(
            &[input],
            8,
            8,
            "fit",
            false,
            "webp",
            &Some(root.to_string_lossy().into_owned()),
        );
        assert_eq!(jobs.len(), 1);
        assert!(
            norm_key(&jobs[0].output).ends_with("tile-8x8.webp"),
            "got {}",
            jobs[0].output.display()
        );
        let (_, _, nw, nh, _, _) =
            process_inner(&jobs[0], 8, 8, "fit", 80, false).unwrap();
        assert_eq!((nw, nh), (8, 8));
        let bytes = fs::read(&jobs[0].output).unwrap();
        assert!(bytes.starts_with(b"RIFF") && &bytes[8..12] == b"WEBP");
        let decoded = image::open(&jobs[0].output).unwrap().to_rgba8();
        assert_eq!(decoded.dimensions(), (8, 8));
        assert_eq!(decoded.get_pixel(0, 0)[3], 0);
        assert_eq!(decoded.get_pixel(7, 7)[3], 255);
        let _ = fs::remove_dir_all(&root);
    }

    #[test]
    fn job_names_never_collide_or_overwrite_inputs() {
        // Relative generic paths so the test runs the same on Windows and Linux.
        let inputs = vec![
            PathBuf::from("a/photo.jpg"),
            PathBuf::from("b/PHOTO.png"),
            PathBuf::from("out/photo-100x100.jpg"),
        ];
        let jobs = build_jobs(
            &inputs,
            100,
            100,
            "fit",
            false,
            "original",
            &Some("out".to_string()),
        );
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
    fn output_names_use_actual_dimensions() {
        let root =
            std::env::temp_dir().join(format!("bytesize-test-names-{}", std::process::id()));
        let _ = fs::remove_dir_all(&root);
        fs::create_dir_all(&root).unwrap();
        let portrait = root.join("images.png");
        DynamicImage::ImageRgb8(image::ImageBuffer::from_pixel(
            335,
            597,
            image::Rgb([20u8, 80, 160]),
        ))
        .save(&portrait)
        .unwrap();
        let wide = root.join("wide.png");
        DynamicImage::ImageRgb8(image::ImageBuffer::from_pixel(
            2000,
            1000,
            image::Rgb([160u8, 80, 20]),
        ))
        .save(&wide)
        .unwrap();
        let inputs = vec![portrait.clone(), wide.clone()];
        let out_dir = Some(root.to_string_lossy().into_owned());

        // Crop 500x500 with Never enlarge: 335x597 -> 335x335, 2000x1000 -> 500x500.
        let jobs = build_jobs(&inputs, 500, 500, "fill", true, "original", &out_dir);
        assert!(
            norm_key(&jobs[0].output).ends_with("images-335x335.png"),
            "got {}",
            jobs[0].output.display()
        );
        assert!(
            norm_key(&jobs[1].output).ends_with("wide-500x500.png"),
            "got {}",
            jobs[1].output.display()
        );

        // Actual processed file matches both its name and the Never enlarge result.
        let res = process_one(&jobs[0], 500, 500, "fill", 85, true);
        assert!(res.error.is_none(), "unexpected error: {:?}", res.error);
        let out_path = res.output.unwrap();
        assert!(
            norm_key(Path::new(&out_path)).ends_with("images-335x335.png"),
            "got {out_path}"
        );
        assert_eq!(image::open(&out_path).unwrap().dimensions(), (335, 335));

        // Allowing upscaling reaches the exact target, so the name uses 500x500.
        let jobs = build_jobs(&inputs, 500, 500, "fill", false, "original", &out_dir);
        assert!(norm_key(&jobs[0].output).ends_with("images-500x500.png"));
        assert!(norm_key(&jobs[1].output).ends_with("wide-500x500.png"));

        // Fit with Never enlarge: portrait stays 335x597, wide becomes 1200x600.
        let jobs = build_jobs(&inputs, 1200, 1200, "fit", true, "original", &out_dir);
        assert!(
            norm_key(&jobs[0].output).ends_with("images-335x597.png"),
            "got {}",
            jobs[0].output.display()
        );
        assert!(
            norm_key(&jobs[1].output).ends_with("wide-1200x600.png"),
            "got {}",
            jobs[1].output.display()
        );

        // Pad always produces the exact target canvas.
        let jobs = build_jobs(&inputs, 500, 500, "pad", true, "original", &out_dir);
        assert!(jobs
            .iter()
            .all(|j| norm_key(&j.output).ends_with("-500x500.png")));

        // Mixed orientations in Fit: portrait stays whole inside the 1200x800
        // box, landscape is width-limited, and each name matches its result.
        let jobs = build_jobs(&inputs, 1200, 800, "fit", true, "original", &out_dir);
        assert!(
            norm_key(&jobs[0].output).ends_with("images-335x597.png"),
            "got {}",
            jobs[0].output.display()
        );
        assert!(
            norm_key(&jobs[1].output).ends_with("wide-1200x600.png"),
            "got {}",
            jobs[1].output.display()
        );

        let _ = fs::remove_dir_all(&root);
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
            "fit",
            false,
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
