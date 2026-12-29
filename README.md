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
  <a href="https://github.com/angelo-destro/ByteSize/releases"><img src="https://img.shields.io/badge/version-0.1.0-12A879?style=flat-square" alt="Version 0.1.0" /></a>
</p>

| Pine Darkroom (default) | Pine Daylight |
| :---: | :---: |
| ![ByteSize in the Pine Darkroom dark theme](branding/screenshots/pine-darkroom.png) | ![ByteSize in the Pine Daylight light theme](branding/screenshots/pine-daylight.png) |

## Overview

ByteSize is a desktop batch image resizer built with Tauri 2 and Rust. Add multiple images or whole folders, set one target size for the batch, and export resized copies with before-and-after dimensions and size savings shown for every file.

The workspace is split into two focused panes: resize controls on the left and a live queue on the right. **Pine Darkroom** is the default dark theme, and **Pine Daylight** applies the same layout in a light palette. Everything runs locally on your machine.

## Features

- **Queue multiple images** — drop files or folders onto the window, or paste a list of paths. Folders are scanned recursively for images, and duplicates are skipped.
- **Resize to your target size** — enter a target width and height (each 1–10,000 px). Every image is scaled to fit inside that box with its aspect ratio preserved, so no output exceeds either dimension.
- **Prevent upscaling** — keep images that are already smaller than the target at their original dimensions (on by default).
- **Format and quality control** — keep each file's original format or export the batch as JPEG or PNG. The quality slider (10–100) applies to JPEG output.
- **Flexible output** — write copies to a `bytesize-output` folder next to each source, or send the whole batch to a custom folder.
- **Clear results** — every row shows source dimensions, output dimensions, output path, status, and output size. Batch tiles summarize size before, after, and saved.
- **Two built-in themes** — switch between Pine Darkroom and Pine Daylight from the custom title bar.

## Output

By default, resized copies are written to a `bytesize-output` folder beside each source image. Set an output folder in the sidebar to send the whole batch to one location instead.

Output names use the original stem followed by the target box:

| Target box | Input | Output |
| --- | --- | --- |
| 1200 × 900 px, original format | `photo.jpg` | `photo-1200x900.jpg` |
| 800 × 800 px, original format | `banner.webp` | `banner-800x800.webp` |

If two outputs in the same batch would share a name, the later one receives a numeric suffix such as `photo-1200x900 (2).jpg`. Existing files at the output path are replaced.

## Under the hood

- **Tauri 2 + Rust + vanilla web UI** — a small native shell with a Rust image pipeline (using `image` and Rayon) and a dependency-free HTML/CSS/JS frontend.
- **Inspect, then resize** — dimensions and file sizes are read first so the queue can preview results before processing starts.
- **Bounded parallelism** — work runs on a small worker pool sized to the batch: one worker if any image exceeds 12 MP, up to two above 4 MP, and up to four otherwise.
- **Safe writes** — resized images are encoded in memory, written to a temporary file, and renamed into place.
- **Safety limit** — images over 60 megapixels are rejected in v1 to keep memory use in check.
- **Format support** — reads JPEG, PNG, WebP, GIF, and BMP; exports JPEG or PNG, or each file's original format.

## Status

ByteSize is at **v0.1.0**. The resizing workflow and desktop interface are in place; packaging and release tooling are next.

- [x] Batch resize to a target width × height box with aspect ratio preserved
- [x] JPEG, PNG, WebP, GIF, and BMP input; JPEG and PNG export (or original format)
- [x] JPEG quality control, no-upscale guard, and custom output folder
- [x] Drag-and-drop, pasted paths, recursive folder expansion, and duplicate filtering
- [x] Pine Darkroom and Pine Daylight themes with a custom title bar
- [x] Evergreen Line app icon across platform icon sets
- [ ] Native file and folder picker
- [ ] Queue thumbnails
- [ ] EXIF orientation auto-rotate for phone photos
- [ ] Progress events, mid-batch cancel, and retry-failed-only
- [ ] SIMD resizing via `fast_image_resize`
- [ ] Windows `.exe` packaging, GitHub Releases, and code signing

## Branding

The ByteSize mark is **Evergreen Line**: an emerald-to-teal picture tile with a bitten corner and two falling crumbs, framing a white line-art sun and mountain ridge.

| Asset | Location |
| --- | --- |
| Master vector | `branding/evergreen-line-icon.svg` |
| In-app logo and favicon | `src/assets/logo.svg` |
| Platform icon set | `src-tauri/icons/` |
| README screenshots | `branding/screenshots/` |
