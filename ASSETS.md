# Asset Manifest & Download List (`ASSETS.md`)

This project now includes **genuine CC0 Poly Haven HDRI and PBR texture sets** (`public/hdri/` + `public/textures/`, totaling **9.90 MB** / `10,376,982` bytes on disk after lossless/high-quality JPG sizing optimization). Sketchfab `.glb` models in `public/models/` are **not** included yet (`MISSING` — Sketchfab requires user login/download).

## Folder Structure

Place downloaded assets here:
- `public/hdri/` — HDR environment sky (`.hdr`)
- `public/textures/<name>/` — PBR texture sets (albedo `diff`, OpenGL normal `nor_gl`, `rough`, optional `ao` / `alpha`)
- `public/models/` — glTF/GLB models (`.glb`)
- `CREDITS.md` — Attribution for any `CC BY` models used

## Optimization Limits & Command

- **Triangle budgets:** Hero models `≤ 80k` tris · Medium `≤ 20k` tris · Small `≤ 5k` tris
- **Texture sizes:** Hero `2048px` · Others `1024px` · Small `512px`
- **Normal maps:** Use **OpenGL** convention (`nor_gl`), never DirectX (`nor_dx`).
- **Optimize downloaded `.glb` models:**
  ```powershell
  npx @gltf-transform/cli optimize in.glb out.glb --compress meshopt --texture-compress webp
  ```
  Note: If a model uses meshopt compression, `GLTFLoader` needs `loader.setMeshoptDecoder(MeshoptDecoder)`. Check `--help` and disable joining/simplification if animations or node names break.

## Required Assets Table

> **Note:** Exact download URLs are intentionally NOT invented. Search the listed sites using the search words below. For Sketchfab, filter by **Downloadable**, avoid `NC` (NonCommercial) and `ND` (NoDerivatives), and prefer `CC0` or `CC BY` (record any `CC BY` author/title in `CREDITS.md`).

| Element | Expected File Name(s) | Source | Search Words | Licence | Status |
|---|---|---|---|---|---|
| **HDR Sky (Pure Sky — no ground)** | `public/hdri/sunset_sky_2k.hdr` (4,434,394 B, `#?RADIANCE`, 2048×1024) | polyhaven.com (`kloppenheim_06_puresky`) | `sunset`, `partly cloudy`, `puresky` (2K `.hdr`) | CC0 | DOWNLOADED |
| **Cliff rock PBR** | `public/textures/cliff/diff.jpg` (310,115 B), `nor_gl.jpg` (354,597 B), `rough.jpg` (229,444 B) — 1024×1024 | polyhaven.com (`mossy_rock`) | `mossy rock`, `cliff`, `rock face` (1K–2K) | CC0 | DOWNLOADED |
| **Forest ground / soil / moss PBR** | `public/textures/ground/diff.jpg` (322,446 B), `nor_gl.jpg` (551,019 B), `rough.jpg` (153,297 B) — 1024×1024 | polyhaven.com (`forest_ground_04`) | `forest ground`, `soil`, `pebbles`, `moss` (1K–2K) | CC0 | DOWNLOADED |
| **Cherry / tree bark PBR** | `public/textures/bark/diff.jpg` (236,517 B), `nor_gl.jpg` (443,562 B), `rough.jpg` (272,245 B) — 1024×1024 | polyhaven.com (`sakura_bark`) | `tree bark` (1K–2K) | CC0 | DOWNLOADED |
| **Weathered wood PBR** | `public/textures/wood/diff.jpg` (208,076 B), `nor_gl.jpg` (252,482 B), `rough.jpg` (210,256 B) — 1024×1024 | polyhaven.com (`weathered_brown_planks`) | `weathered planks`, `painted wood` (1K) | CC0 | DOWNLOADED |
| **Roof tiles PBR** | `public/textures/roof/diff.jpg` (188,408 B), `nor_gl.jpg` (335,984 B), `rough.jpg` (211,379 B) — 1024×1024 | polyhaven.com (`grey_roof_01`) | `roof tiles` (1K) | CC0 | DOWNLOADED |
| **Balloon fabric PBR** | `public/textures/balloon_fabric/diff.jpg` (141,149 B), `nor_gl.jpg` (282,614 B), `rough.jpg` (259,667 B) — 1024×1024 | polyhaven.com (`terlenka`) | `fabric`, `canvas`, `nylon weave` (1K–2K) | CC0 | DOWNLOADED |
| **Twisted rope PBR** | `public/textures/rope/diff.jpg` (55,050 B), `nor_gl.jpg` (107,441 B), `rough.jpg` (66,214 B) — 512×512 *(woven hemp/jute proxy — Poly Haven has no standalone twisted-rope texture)* | polyhaven.com (`hessian_380`) | `rope` (1K) | CC0 | DOWNLOADED |
| **Courtyard / flagstone PBR** *(optional)* | `public/textures/stone/diff.jpg` (305,345 B), `nor_gl.jpg` (347,954 B), `rough.jpg` (97,327 B) — 1024×1024 | polyhaven.com (`mossy_cobblestone`) | `flagstone`, `cobblestone`, `stone path` (1K) | CC0 | DOWNLOADED |
| **Sakura tree (hero)** | `public/models/sakura_tree.glb` | sketchfab.com | `sakura tree`, `cherry blossom branch` | CC0 / CC BY (check listing) | PENDING USER DOWNLOAD (procedural PBR fallback active) |
| **Japanese Torii gate** | `public/models/torii_gate.glb` | sketchfab.com | `japanese torii` | CC0 / CC BY (check listing) | PENDING USER DOWNLOAD (beveled PBR fallback active) |
| **Japanese 3-tier Pagoda** | `public/models/pagoda.glb` | sketchfab.com | `japanese pagoda` | CC0 / CC BY (check listing) | PENDING USER DOWNLOAD (beveled PBR fallback active) |
| **Japanese arched bridge** | `public/models/arched_bridge.glb` | sketchfab.com | `japanese arched bridge` | CC0 / CC BY (check listing) | PENDING USER DOWNLOAD (beveled PBR fallback active) |
| **Stone lantern (Toro)** | `public/models/stone_lantern.glb` | sketchfab.com | `stone lantern` | CC0 / CC BY (check listing) | PENDING USER DOWNLOAD (beveled PBR fallback active) |
| **Japanese Sika Deer** *(audit species #1)* | `public/models/sika_deer.glb` | sketchfab.com | `sika deer animated rigged` | CC0 / CC BY (check listing) | PENDING USER DOWNLOAD (GLB pipeline + scaled fallback active) |
| **Red / Kitsune Fox** *(audit species #2)* | `public/models/fox.glb` | sketchfab.com | `red fox animated rigged` | CC0 / CC BY (check listing) | PENDING USER DOWNLOAD (GLB pipeline + scaled fallback active) |
| **Red-Crowned Crane (Tancho)** *(audit species #3)* | `public/models/red_crowned_crane.glb` | sketchfab.com | `red-crowned crane animated` | CC0 / CC BY (check listing) | PENDING USER DOWNLOAD (GLB pipeline + scaled fallback active) |
| **Mandarin Duck** *(audit species #4)* | `public/models/mandarin_duck.glb` | sketchfab.com | `mandarin duck animated rigged` | CC0 / CC BY (check listing) | PENDING USER DOWNLOAD (GLB pipeline + scaled fallback active) |
| **Koi Fish** *(audit species #5)* | `public/models/koi_fish.glb` | sketchfab.com | `koi fish animated` | CC0 / CC BY (check listing) | PENDING USER DOWNLOAD (GLB pipeline + scaled fallback active) |
| **Frog** *(audit species #6)* | `public/models/frog.glb` | sketchfab.com | `tree frog animated rigged` | CC0 / CC BY (check listing) | PENDING USER DOWNLOAD (GLB pipeline + scaled fallback active) |
| **Rabbit** *(audit species #7)* | `public/models/rabbit.glb` | sketchfab.com | `rabbit animated rigged` | CC0 / CC BY (check listing) | PENDING USER DOWNLOAD (GLB pipeline + scaled fallback active) |
| **Squirrel** *(audit species #8)* | `public/models/squirrel.glb` | sketchfab.com | `squirrel animated rigged` | CC0 / CC BY (check listing) | PENDING USER DOWNLOAD (GLB pipeline + scaled fallback active) |
| **Flying Bird (Swallow)** *(audit species #9 — generic bird in code)* | `public/models/swallow_bird.glb` | sketchfab.com | `swallow flying animated` | CC0 / CC BY (check listing) | PENDING USER DOWNLOAD (GLB pipeline + scaled fallback active) |
| **Butterfly** *(audit species #10)* | `public/models/butterfly.glb` | sketchfab.com | `butterfly animated` | CC0 / CC BY (check listing) | PENDING USER DOWNLOAD (GLB pipeline + scaled fallback active) |

## Activating User-Downloaded Wildlife `.glb` Models

Once you drop any `.glb` file above into `public/models/`, add its filename to the `"available"` array in `public/models/manifest.json` (e.g. `["sika_deer.glb", "fox.glb"]`). `src/scene/wildlifeSystem.js` then automatically loads it via `GLTFLoader`, clones instances via `SkeletonUtils.clone`, binds `AnimationMixer` with `0.3s` cross-fades, snaps ground animals via raycast with contact shadows, and hides the fallback mesh. Keeping unlisted files out of `manifest.json` prevents 404 console errors until downloaded.

## Priority for Phase 1

- **Phase 1 (HDR Pipeline & Lighting):** `public/hdri/sunset_sky_2k.hdr` is **DOWNLOADED** (`kloppenheim_06_puresky`, 2K `.hdr`, 4,434,394 B, CC0). Peak warm sun pixel `(1255, 485)` (`u=0.6130`, `v=0.4741`, lum `33.00`, RGB `54.0, 29.2, 8.2`, elevation `4.7°`, centroid dir `(0.767, 0.120, 0.630)`).
- **Textures (Phases 2–8):** All 8 Poly Haven PBR sets (`diff.jpg`, OpenGL `nor_gl.jpg`, `rough.jpg`) are **DOWNLOADED** (**5.67 MB** total; **9.90 MB** combined with HDRI).
- **Note on `rope`:** Poly Haven had no standalone twisted-rope texture at download time, so `hessian_380` (coarse woven jute/hemp fibers, resized to 512×512) is used as a CC0 proxy. Can be swapped later with a twisted-rope map from ambientCG if desired.
- **Note on `public/models/*.glb`:** All 15 Sketchfab `.glb` models remain **MISSING** (Sketchfab requires login; never faked). Do **not** download or commit models with `NC` or `ND` licences.
