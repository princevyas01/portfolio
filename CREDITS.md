# Asset Credits (`CREDITS.md`)

All environment HDRIs and PBR texture sets committed in `public/hdri/` and `public/textures/` were downloaded directly via the public [Poly Haven API](https://api.polyhaven.com/) under the **CC0 1.0 Universal (Public Domain)** licence. Attribution is not legally required for CC0, and is included here for transparency and appreciation.

## HDR Environment (`public/hdri/`)

| File | Poly Haven Name | Asset ID | Authors | Licence | Resolution / Format |
|---|---|---|---|---|---|
| `public/hdri/sunset_sky_2k.hdr` | Kloppenheim 06 (Pure Sky) | `kloppenheim_06_puresky` | Greg Zaal, Jarod Guest | CC0 | 2048×1024 Radiance `.hdr` (4,434,394 B) |

- Source page: `https://polyhaven.com/a/kloppenheim_06_puresky`
- Measured sun peak: pixel `(1255, 485)` (`u=0.6130, v=0.4741`), luminance `33.00`, RGB `(54.0, 29.2, 8.2)`, elevation `~4.7°` above horizon (`az ≈ +40.7°` from center; centroid dir `~(0.767, 0.120, 0.630)` for `lum > 20`).

## PBR Texture Sets (`public/textures/`)

All texture sets contain `diff.jpg` (albedo, sRGB), `nor_gl.jpg` (OpenGL tangent-space normal, non-color, re-encoded at JPEG quality 86 with `subsampling=0`), and `rough.jpg` (roughness, non-color, JPEG quality 82). Total size on disk for `public/textures/`: **5,942,588 B (~5.67 MB)**; combined with `public/hdri/`: **10,376,982 B (~9.90 MB)**.

| Slot | Poly Haven Name | Asset ID | Authors | Licence | Downloaded Res → On-Disk Res |
|---|---|---|---|---|---|
| `cliff` | Mossy Rock | `mossy_rock` | Rob Tuytel | CC0 | 1k JPG → 1024×1024 |
| `ground` | Forest Ground 04 | `forest_ground_04` | Rob Tuytel, Rico Cilliers | CC0 | 1k JPG → 1024×1024 |
| `bark` | Sakura Bark | `sakura_bark` | Charlotte Baglioni | CC0 | 1k JPG → 1024×1024 |
| `wood` | Weathered Brown Planks | `weathered_brown_planks` | Dimitrios Savva, Rico Cilliers | CC0 | 1k JPG → 1024×1024 |
| `roof` | Grey Roof 01 | `grey_roof_01` | Rob Tuytel | CC0 | 1k JPG → 1024×1024 |
| `balloon_fabric` | Terlenka | `terlenka` | colormass, Rico Cilliers | CC0 | 1k JPG (1024×1026) → 1024×1024 |
| `rope` | Hessian 380 *(jute/hemp weave proxy)* | `hessian_380` | colormass, Rico Cilliers | CC0 | 1k JPG → 512×512 |
| `stone` | Mossy Cobblestone | `mossy_cobblestone` | Sơn Nguyễn | CC0 | 1k JPG → 1024×1024 |

- Source pages: `https://polyhaven.com/a/<asset_id>` for each ID listed above.
- Original Poly Haven `1k` JPG downloads totaled 23,498,152 B (~22.41 MB incl. HDRI) before high-quality POT JPEG optimization (`1024×1024` for terrain/hero/medium, `512×512` for thin ropes).

## 3D Models (`public/models/`)

No third-party `.glb` models are currently bundled in this repository (see `ASSETS.md` for Sketchfab search terms and `MISSING` entries). Add `CC BY` attribution lines here whenever any Sketchfab model is added.
