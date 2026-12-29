# ByteSize

Desktop batch image resizer — resize to 600px wide, 600px tall, or any size you pick, with copies written to an output folder.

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
- **Output:** copies default to a `bytesize-output` folder next to each source file with a size suffix, e.g. `photo-600w.jpg`. Writes are atomic (temp file, then rename); source files are left as they are.
- **Safety limits:** single images over 60 megapixels are rejected in v1 to guard memory.

## Status / roadmap

- [x] Batch resize (width/height, JPEG/PNG/WebP/GIF/BMP), format + quality, no-upscale guard
- [ ] Native folder/file picker dialog
- [ ] Thumbnails in the queue (generated in Rust, cached on disk)
- [ ] EXIF orientation auto-rotate for phone photos
- [ ] Progress events + cancel mid-batch, retry-failed-only
- [ ] SIMD resize via `fast_image_resize` (replacing the `image` crate resize)
- [x] Pine Darkroom (default) and Pine Daylight themes with a custom title bar
- [x] Branded app icon (Evergreen Line mark) for Windows, macOS, Linux, iOS, Android, Store and title bar
- [ ] Code signing, GitHub release builds

## Branding

The ByteSize icon is the **Evergreen Line** mark: an emerald-to-teal picture square with a scalloped bite taken out of the top-right corner and two falling crumbs, holding a white line-art sun ring and mountain ridge.

- Master SVG (1024-ready): `branding/evergreen-line-icon.svg`
- In-app header logo and favicon: `src/assets/logo.svg`
- Regenerate every platform icon (ICO, ICNS, PNGs, Windows Store logos, iOS, Android) from the master:

```powershell
.\node_modules\.bin\tauri.cmd icon branding\evergreen-line-icon.svg -o src-tauri\icons
```

The generated `src-tauri/icons/icon.ico` is embedded into the executable, so it is the taskbar, window and desktop shortcut icon after a rebuild; the PNG/ICNS/Store/mobile sets cover bundling on other platforms.

## Recommended IDE setup

- [VS Code](https://code.visualstudio.com/) + [Tauri](https://marketplace.visualstudio.com/items?itemName=tauri-apps.tauri-vscode) + [rust-analyzer](https://marketplace.visualstudio.com/items?itemName=rust-lang.rust-analyzer)
