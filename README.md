<p align="center">
  <img src="branding/evergreen-line-icon.svg" alt="ByteSize icon" width="96" height="96" />
</p>

<h1 align="center">ByteSize</h1>

<p align="center">
  <strong>A desktop batch image resizer for Windows.</strong><br />
  Queue multiple images, choose the size you want, and export resized copies in one pass.
</p>

<p align="center">
  <a href="https://tauri.app"><img src="https://img.shields.io/badge/Tauri-2-24C8DB?style=flat-square&logo=tauri&logoColor=white" alt="Tauri 2" /></a>
  <a href="https://www.rust-lang.org"><img src="https://img.shields.io/badge/Rust-backend-000000?style=flat-square&logo=rust&logoColor=white" alt="Rust backend" /></a>
  <a href="https://www.microsoft.com/en-us/windows"><img src="https://img.shields.io/badge/Windows-desktop-0078D4?style=flat-square&logo=windows&logoColor=white" alt="Windows desktop" /></a>
  <a href="https://github.com/angelo-destro/ByteSize/releases"><img src="https://img.shields.io/badge/version-0.1.1-12A879?style=flat-square" alt="Version 0.1.0" /></a>
</p>

| Light theme | Dark theme |
| :---: | :---: |
| ![ByteSize in the light theme](branding/screenshots/pine-daylight.png) | ![ByteSize in the dark theme](branding/screenshots/pine-darkroom.png) |

## Overview

ByteSize is a desktop batch image resizer built with Tauri 2 and Rust. Add multiple images or whole folders, set one target size for the batch, and export resized copies with before-and-after dimensions and size savings shown for every file.

The workspace centers on a large preview canvas with the queue in a filmstrip below and resize controls in the sidebar on the right. **Light** is the default theme, and the built-in dark theme applies the same layout in a dark palette. Everything runs locally on your machine.

## Features

- **Queue multiple images** — drop files or folders onto the window, or paste a list of paths. Folders are scanned recursively for images, and duplicates are skipped.
- **Resize to your target size** — enter a target width and height (each 1–10,000 px) and pick a mode: **Fit image** scales inside the box, **Crop canvas** covers the box and center-crops to the exact size, **Pad canvas** centers the image on an exact-size canvas. Aspect ratio is never distorted.
- **Preview before you export** — queue rows show real thumbnails, and the preview pane above the queue shows the exact output — cropping, padding, and final dimensions — for the selected image, updating live as you change mode or target. Expand fills the window area for a closer look.
- **Prevent upscaling** — keep images that are already smaller than the target at their original dimensions (on by default).
- **Format and quality control** — keep each file's original format or export the batch as JPEG or PNG. The quality slider (10–100) applies to JPEG output.
- **Flexible output** — write copies to a `bytesize-output` folder next to each source, or send the whole batch to a custom folder.
- **Clear results** — every row shows source dimensions, output dimensions, output path, status, and output size. Batch tiles summarize size before, after, and saved.
- **Two built-in themes** — light is the default; switch to the dark theme with the sun/moon button in the bottom rail, directly above Keyboard shortcuts.

## Output

By default, resized copies are written to a `bytesize-output` folder beside each source image. Set an output folder in the sidebar to send the whole batch to one location instead.

Output names use the original stem followed by the target box:

| Target box | Input | Output |
| --- | --- | --- |
| 1200 × 900 px, original format | `photo.jpg` | `photo-1200x900.jpg` |
| 800 × 800 px, original format | `banner.png` | `banner-800x800.png` |

If two outputs in the same batch would share a name, the later one receives a numeric suffix such as `photo-1200x900 (2).jpg`. If an output file already exists, a numeric suffix is added instead of overwriting it.

## Under the hood

- **Tauri 2 + Rust + vanilla web UI** — a small native shell with a Rust image pipeline (using `image` and Rayon) and a dependency-free HTML/CSS/JS frontend.
- **Inspect, then resize** — dimensions and file sizes are read first so the queue can preview results before processing starts.
- **Bounded parallelism** — work runs on a small worker pool sized to the batch: one worker if any image exceeds 12 MP, up to two above 4 MP, and up to four otherwise.
- **Safe writes** — resized images are encoded in memory, written to a temporary file, and renamed into place.
- **Safety limit** — images over 60 megapixels are rejected in v1 to keep memory use in check.
- **Format support** — reads JPEG, PNG, WebP, GIF, and BMP; exports JPEG or PNG (GIF/BMP keep their format under Original, WebP photos export as PNG, and animated GIFs export as a still first frame).


