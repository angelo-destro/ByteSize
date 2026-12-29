# ByteSize

Batch-resize images on your desktop — to 600px wide or any size you pick. 100% local, no uploads, originals never modified.

## Run it (Windows, PowerShell)

Prerequisites: Rust (`rustup`), Microsoft C++ Build Tools, and WebView2 (preinstalled on most Windows 10/11 machines).

```powershell
npm.cmd install
npm.cmd run tauri dev
```

Build installers / a portable exe:

```powershell
npm.cmd run tauri build
```

> Note: on this machine `npm.ps1` is blocked by the PowerShell execution policy, so use `npm.cmd`.

## How it works

- **Tauri 2 + Rust backend + vanilla HTML/CSS/JS frontend.** No Electron, no bundled Chromium — the installer stays in the single-digit MB range and idle memory stays low.
- **Batch by design:** drop files or a whole folder; one target size applies to the entire queue. Rust probes each file's dimensions first, then processes through a bounded worker pool (1 worker for very large images, up to 4 for ordinary ones) so peak memory stays roughly constant regardless of batch size.
- **Originals are safe:** output defaults to a `bytesize-output` folder next to each source file with a size suffix, e.g. `photo-600w.jpg`. Writes are atomic (temp file, then rename).
- **Safety limits:** single images over 60 megapixels are rejected in v1 to guard memory.

## Status / roadmap

- [x] Batch resize (width/height, JPEG/PNG/WebP/GIF/BMP), format + quality, no-upscale guard
- [ ] Native folder/file picker dialog
- [ ] Thumbnails in the queue (generated in Rust, cached on disk)
- [ ] EXIF orientation auto-rotate for phone photos
- [ ] Progress events + cancel mid-batch, retry-failed-only
- [ ] SIMD resize via `fast_image_resize` (replacing the `image` crate resize)
- [ ] Branded icon, code signing, GitHub release builds

## Recommended IDE setup

- [VS Code](https://code.visualstudio.com/) + [Tauri](https://marketplace.visualstudio.com/items?itemName=tauri-apps.tauri-vscode) + [rust-analyzer](https://marketplace.visualstudio.com/items?itemName=rust-lang.rust-analyzer)
