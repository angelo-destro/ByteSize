# Graph Report - ByteSize  (2026-12-29)

## Corpus Check
- 14 files · ~4,502 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 4 file(s) not represented in the graph (top: (none) 2, .icns 1, .ico 1)

## Summary
- 189 nodes · 238 edges · 27 communities (20 shown, 7 thin omitted)
- Extraction: 89% EXTRACTED · 11% INFERRED · 0% AMBIGUOUS · INFERRED: 26 edges (avg confidence: 0.86)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `fa7519c2`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- Rust Resize Engine
- Product Concepts and UI
- Tauri App Configuration
- README Guide and Roadmap
- Frontend Queue Logic
- Package Configuration
- App Icon 256px
- App Icon 150px
- App Capabilities
- App Icon 107px
- App Icon 284px
- App Icon 128px
- App Icon 71px
- Master App Icon
- App Icon 142px
- App Icon 310px
- App Icon 89px
- Store Logo Icon
- App Icon 32px
- App Icon 44px
- App Icon 30px
- ByteSize Package
- AGENTS.md

## God Nodes (most connected - your core abstractions)
1. `renderList()` - 8 edges
2. `process_one()` - 7 edges
3. `Resize Settings Section` - 7 edges
4. `Job` - 6 edges
5. `resize_batch()` - 6 edges
6. `process_inner()` - 5 edges
7. `Local Batch Image Resizing` - 5 edges
8. `Bounded Worker Pool` - 5 edges
9. `Intertwined two-loop figure-eight mark` - 5 edges
10. `Interlocking Figure-Eight Motif` - 5 edges

## Surprising Connections (you probably didn't know these)
- `Originals Never Touched` --semantically_similar_to--> `Originals Safe via Atomic Writes`  [INFERRED] [semantically similar]
  src/index.html → README.md
- `Aspect Ratio Preservation` --conceptually_related_to--> `Local Batch Image Resizing`  [INFERRED]
  src/index.html → README.md
- `Target Size Input (default 600px)` --references--> `Local Batch Image Resizing`  [INFERRED]
  src/index.html → README.md
- `Output Folder Input (blank = bytesize-output next to each original)` --references--> `bytesize-output Folder`  [INFERRED]
  src/index.html → README.md
- `Dropzone for Files or a Whole Folder` --conceptually_related_to--> `Local Batch Image Resizing`  [INFERRED]
  src/index.html → README.md

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **Dual-Color Intertwined Loops Logo Design** — src_tauri_icons_square310x310logo_app_icon, src_tauri_icons_square310x310logo_intertwined_loops_mark, src_tauri_icons_square310x310logo_gold_upper_loop, src_tauri_icons_square310x310logo_teal_lower_loop [EXTRACTED 1.00]
- **Interlocking Figure-Eight Logo Composition** — src_tauri_icons_128x128_2x_app_icon, src_tauri_icons_128x128_2x_yellow_orange_arc, src_tauri_icons_128x128_2x_teal_cyan_arc, src_tauri_icons_128x128_2x_upper_yellow_dot, src_tauri_icons_128x128_2x_lower_teal_dot [EXTRACTED 1.00]
- **Batch Processing Flow with Flat Memory and Safe Outputs** — readme_dimension_probe, readme_bounded_worker_pool, readme_bytesize_output_folder, readme_originals_safe_atomic_writes [EXTRACTED 1.00]
- **Square142x142Logo Composition** — src_tauri_icons_square142x142logo_square142x142logo, src_tauri_icons_square142x142logo_interlocking_circular_arcs, src_tauri_icons_square142x142logo_dual_colored_dots [EXTRACTED 1.00]
- **Square44x44 Application Icon** — src_tauri_icons_square44x44logo_square44x44logo, src_tauri_icons_square44x44logo_intertwined_loop_mark, src_tauri_icons_square44x44logo_dual_tone_palette_on_white [EXTRACTED 1.00]
- **Resize Settings Controls** — src_index_dimension_width_height_selector, src_index_target_size_600px_default, src_index_output_format_selector, src_index_jpeg_quality_slider, src_index_dont_upscale_checkbox, src_index_output_folder_input [EXTRACTED 1.00]
- **Interlocking Two-Arc Logo Composition** — src_tauri_icons_128x128_cyan_arc, src_tauri_icons_128x128_golden_yellow_arc, src_tauri_icons_128x128_solid_dots, src_tauri_icons_128x128_interlocking_circular_arcs_logo [EXTRACTED 1.00]
- **Dual Interlocking Brand Mark** — src_tauri_icons_icon_bytesize_app_icon, src_tauri_icons_icon_interlocking_arcs, src_tauri_icons_icon_dual_center_dots, src_tauri_icons_icon_dual_color_palette [EXTRACTED 1.00]
- **Interlocking Circular Logo Motif** — src_tauri_icons_square71x71logo_bytessize_app_icon, src_tauri_icons_square71x71logo_teal_circular_arc, src_tauri_icons_square71x71logo_golden_yellow_circular_arc, src_tauri_icons_square71x71logo_teal_center_dot, src_tauri_icons_square71x71logo_golden_yellow_center_dot [EXTRACTED 1.00]
- **Two-color two-loop logo composition** — src_tauri_icons_square284x284logo_mustard_yellow_upper_loop, src_tauri_icons_square284x284logo_teal_lower_loop, src_tauri_icons_square284x284logo_mustard_yellow_center_dot, src_tauri_icons_square284x284logo_teal_center_dot [EXTRACTED 1.00]
- **Two-Tone Interlocking Logo Composition** — src_tauri_icons_square107x107logo_yellow_arc, src_tauri_icons_square107x107logo_teal_arc, src_tauri_icons_square107x107logo_central_dots, src_tauri_icons_square107x107logo_interlocking_circular_logo_design [EXTRACTED 1.00]
- **Dual-Arc Logo Composition** — src_tauri_icons_square150x150logo_logo_icon, src_tauri_icons_square150x150logo_interlocking_circular_arcs, src_tauri_icons_square150x150logo_gold_yellow_upper_arc, src_tauri_icons_square150x150logo_cyan_lower_left_arc, src_tauri_icons_square150x150logo_gold_yellow_central_dot, src_tauri_icons_square150x150logo_cyan_central_dot [INFERRED 0.85]
- **Store Logo Brand Identity** — src_tauri_icons_storelogo_store_logo, src_tauri_icons_storelogo_abstract_circular_mark, src_tauri_icons_storelogo_teal_and_yellow_orange_palette, src_tauri_icons_storelogo_minimalist_text_free_app_icon [INFERRED 0.85]

## Communities (27 total, 7 thin omitted)

### Community 0 - "Rust Resize Engine"
Cohesion: 0.12
Nodes (19): build_jobs(), collect_recursive(), compute_dims(), encode_image(), expand_paths(), file_name(), inspect_images(), inspect_one() (+11 more)

### Community 1 - "Product Concepts and UI"
Cohesion: 0.12
Nodes (15): bytesize-output Folder, Local Batch Image Resizing, Size-Suffix Output Naming, ByteSize Main UI (index.html), Width/Height Resize-By Selector, Dropzone for Files or a Whole Folder, JPEG Quality Slider (85%, range 10-100), main.js Module Script Reference (+7 more)

### Community 2 - "Tauri App Configuration"
Cohesion: 0.12
Nodes (15): app, security, windows, withGlobalTauri, build, frontendDist, bundle, active (+7 more)

### Community 3 - "README Guide and Roadmap"
Cohesion: 0.16
Nodes (13): Branded Icon, Code Signing, and GitHub Release Builds, ByteSize README, EXIF Orientation Auto-Rotate for Phone Photos, Native Folder/File Picker Dialog, Progress Events, Cancel Mid-Batch, and Retry-Failed-Only, Recommended IDE Setup: VS Code + Tauri + rust-analyzer, Rust-Generated Cached Queue Thumbnails, SIMD Resize via fast_image_resize (+5 more)

### Community 4 - "Frontend Queue Logic"
Cohesion: 0.29
Nodes (13): addPaths(), dimensionMode(), els, escapeHtml(), extOf(), fmtBytes(), items, previewDims() (+5 more)

### Community 5 - "Package Configuration"
Cohesion: 0.17
Nodes (12): description, devDependencies, @tauri-apps/cli@^2, name, private, scripts, build, dev (+4 more)

### Community 6 - "App Icon 256px"
Cohesion: 0.48
Nodes (6): 128x128@2x App Icon, Interlocking Figure-Eight Motif, Lower Teal Dot, Teal-Cyan Arc, Upper Yellow Dot, Yellow-Orange Arc

### Community 7 - "App Icon 150px"
Cohesion: 0.38
Nodes (7): Cyan Central Dot, Cyan Lower-Left Arc, Gold-Yellow Central Dot, Gold-Yellow Upper Arc, Interlocking Circular Arcs Mark, Square 150x150 Logo Icon, White Background

### Community 8 - "App Capabilities"
Cohesion: 0.33
Nodes (5): description, identifier, permissions, $schema, windows

### Community 9 - "App Icon 107px"
Cohesion: 0.53
Nodes (6): Central Pair of Yellow and Teal Dots, Interlocking Circular Logo Design, Square 107x107 Logo, Teal Lower-Left Arc, Windows 107x107 Tile Icon, Yellow-Orange Upper-Right Arc

### Community 10 - "App Icon 284px"
Cohesion: 0.60
Nodes (6): ByteSize Square 284x284 Logo, Intertwined two-loop figure-eight mark, Mustard yellow center dot, Mustard yellow upper loop, Teal center dot, Teal lower loop

### Community 11 - "App Icon 128px"
Cohesion: 0.50
Nodes (5): ByteSize App Icon 128x128, Cyan Arc, Golden Yellow Arc, Interlocking Circular Arcs Logo, Yellow and Cyan Solid Dots

### Community 12 - "App Icon 71px"
Cohesion: 0.60
Nodes (5): ByteSize App Icon (71x71), Golden Yellow Center Dot, Golden Yellow Circular Arc, Teal Center Dot, Teal Circular Arc

### Community 13 - "Master App Icon"
Cohesion: 0.83
Nodes (4): ByteSize App Icon, Dual Center Dots, Cyan and Mustard Yellow Dual Color Palette, Interlocking Circular Arcs

### Community 14 - "App Icon 142px"
Cohesion: 0.83
Nodes (4): Circular Symmetrical Logo Design, Dual Colored Dots on White Central Forms, Interlocking Circular Arcs (Yellow Upper and Cyan Lower), Square142x142Logo

### Community 15 - "App Icon 310px"
Cohesion: 1.00
Nodes (4): Square310x310Logo App Icon, Gold Upper Loop with Center Dot, Intertwined Dual-Color Loops Mark, Teal Lower Loop with Center Dot

### Community 16 - "App Icon 89px"
Cohesion: 0.67
Nodes (4): Cyan Lower Arc and Dot, Orange Upper Arc and Dot, Square89x89Logo, Two-Tone Circular Logo Mark

### Community 17 - "Store Logo Icon"
Cohesion: 0.50
Nodes (3): Abstract Circular Mark, Store Logo, Teal and Yellow-Orange Gradient Palette

### Community 18 - "App Icon 32px"
Cohesion: 0.67
Nodes (3): 32x32 App Icon, Interlocking Circular Arrows, Yellow and Teal Color Scheme

### Community 19 - "App Icon 44px"
Cohesion: 0.67
Nodes (3): Cyan and Yellow-Orange Palette on White Background, Intertwined Cyan and Yellow-Orange Loop Mark, Square44x44Logo

## Knowledge Gaps
- **27 isolated node(s):** `bytesize`, `Size-Suffix Output Naming`, `Width/Height Resize-By Selector`, `JPEG Quality Slider (85%, range 10-100)`, `main.js Module Script Reference` (+22 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 77 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **7 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `ByteSize README` connect `README Guide and Roadmap` to `Product Concepts and UI`?**
  _High betweenness centrality (0.014) - this node is a cross-community bridge._
- **What connects `bytesize`, `Size-Suffix Output Naming`, `Width/Height Resize-By Selector` to the rest of the system?**
  _27 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Rust Resize Engine` be split into smaller, more focused modules?**
  _Cohesion score 0.12473118279569892 - nodes in this community are weakly interconnected._
- **Why does `Resize Settings Section` connect `Product Concepts and UI` to `README Guide and Roadmap`?**
  _High betweenness centrality (0.011) - this node is a cross-community bridge._
- **Should `Product Concepts and UI` be split into smaller, more focused modules?**
  _Cohesion score 0.11904761904761904 - nodes in this community are weakly interconnected._
- **Should `Tauri App Configuration` be split into smaller, more focused modules?**
  _Cohesion score 0.125 - nodes in this community are weakly interconnected._