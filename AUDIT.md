# Phase 0 Audit — Sakura Isles 3D Portfolio

> Audited directly from source code and live headless Chrome capture on `2026-12-25`. No project source code was modified in Phase 0.

## 1. Stack & Installed Versions

| Item | Value | Source |
|---|---|---|
| Architecture | Plain Three.js (vanilla ES modules, no React / R3F) | `package.json`, `src/main.js` |
| Build tool | `vite` `6.3.5` (`base: './'`, `target: 'es2022'`) | `package.json`, `vite.config.js` |
| Three.js | `three` `0.176.0` (`< r180` — use `RGBELoader`, NOT `HDRLoader`) | `package.json`, `node_modules/three/package.json` |
| `@react-three/*` | Not installed (plain Three.js) | `package.json` |
| `postprocessing` (pmndrs) | Not installed (currently uses Three's built-in `three/addons/postprocessing/*`) | `package.json`, `src/scene/createWorld.js:3-6` |
| `n8ao` | Not installed | `package.json` |
| Node.js | `v24.11.1` (engine requirement `>=20.0.0`) | `package.json`, runtime check |
| Verified Three.js addons present | `RGBELoader.js` (`true`), `HDRLoader.js` (`false`), `Timer.js` (`true`), `SkeletonUtils.js` (`true`) | `node_modules/three/examples/jsm/` |
| Dual-view wrapper | Dual-portal `#view-chooser` opening either `#pro-view` (pre-built iframe `public/pro/index.html`) or Creative 3D View (`#world` canvas) | `index.html`, `src/main.js` |
| Validation script | `npm run check` (`node --check` + `scripts/validate-project.mjs` asserts specific files, ids, and function names including `makeCherryTree`, `makeWaterfall`, `makeBambooGrove`, `makeCrane`, `makeDuck`, `makeFrog`, `makeSquirrel`, `makeSword`, `makeTorii`, `makePagoda`, and `>= 5` `makeWaterfall(world,` calls) | `package.json`, `scripts/validate-project.mjs` |
| Audio | Web Audio API procedural ambient synth (`createAmbientMusic`) — zero external audio files | `src/audio/ambientMusic.js` |

### Preserved Identity Strings & Assets (DO NOT ALTER / RETYPE)

- Portfolio owner strings live in `src/data/portfolio.js` (`name`, `role`, `institution`, `degree`, `email`, `github`, `linkedin`, `projects`, `experience`, `skills`, `certifications`).
- Balloon crest currently draws `PRINCE VYAS`, `AI / ML   ·   WEB3   ·   BUILDER`, and `PV` stamp (`src/scene/textures.js:365-402`), using `./media/profile.webp`.
- Ground medallion under the sword courtyard draws `PRINCE VYAS` and `SAKURA ISLES · 2026` (`src/scene/textures.js:937-940`).
- Torii plaque draws `桜` / `島` (`src/scene/textures.js:956-958`).
- Landmark wooden signboards display `Projects`/`剣`, `About`/`鳥`, `Journey`/`滝`, `Toolkit`/`塔`, `Milestones`/`証`, `Contact`/`橋` (`src/scene/createWorld.js:1720-1727`).
- Exact preserved Professional View lives in `public/pro/` and must not be broken.
- Note: `.env` with `VITE_WEB3FORMS_ACCESS_KEY` is not present locally (same as noted in `docs/BUILD_STATUS.md`).

### Git Branch Notice

- Current branch is `feat/sakura-isles` pointing at `385c58c` (`storybook-orrery`), with all Sakura Isles source/asset files currently untracked and 249 previous `storybook-orrery` files deleted in the working tree. No branch switch or commit was made in Phase 0.

---

## 2. Core Pipeline Locations (`src/scene/createWorld.js`)

| Component | File & Lines | Current Implementation |
|---|---|---|
| Renderer | `src/scene/createWorld.js:1468-1475` | `THREE.WebGLRenderer({ canvas, antialias: !isMobile, alpha: false, powerPreference: 'high-performance' })`; DPR capped at `1.15` (mobile) / `1.5` (desktop); `PCFSoftShadowMap`; `SRGBColorSpace`; `ACESFilmicToneMapping`, exposure `1.12` |
| Scene / Background / Fog | `src/scene/createWorld.js:1459-1461` | `scene.background = Color('#6a5b52')`; `FogExp2('#7c6a5e', 0.0028)` |
| Camera | `src/scene/createWorld.js:1409-1455, 1463-1466` | `PerspectiveCamera`, `near=0.2`, `far=1100`; `home` pose `pos=(1.5, 22, 99)`, `target=(0, 20.5, -4)`, `fov=45`; `arrival` pose `pos=(12, 32, 122)`, `fov=46` |
| Controls | `src/scene/createWorld.js:1494-1505` | `OrbitControls` with damping `0.06`, `minDistance=8`, `maxDistance=300`, `minPolarAngle=0.18`, `maxPolarAngle=2.08`, `rotateSpeed=0.62`, `zoomSpeed=0.85`, `enablePan=false` + WASD/Arrow keys (`2083-2099`) |
| Environment map | `src/scene/createWorld.js:1477-1485` | `PMREMGenerator.fromScene(envScene)` built from procedural `createSkyDome()`; `environmentIntensity=0.72` |
| Lights | `src/scene/createWorld.js:1508-1524`, plus point lights in `makeHeroBalloon:313`, `makeSword:1030`, `makeCampfire:1073`, `makePagoda:1255`, `makeLantern:1303` | `HemisphereLight('#f2dce4', '#725c48', 1.65)`; Sun `DirectionalLight('#ffc996', 2.65)` at `(34, 42, -30)` with `2048` (`1024` mobile) shadow map, `left=-36, right=36, top=52, bottom=-32, near=5, far=140, bias=-0.0004, normalBias=0.04`; `frontFill` `DirectionalLight('#ffe8f0', 1.65)` at `(-22, 24, 58)`; `underBounce` `DirectionalLight('#b58d6b', 0.95)` at `(0, -30, 32)`; **9 PointLights total** (1 burner + 1 sword + 1 campfire + 1 pagoda + 5 stone lanterns) |
| Post-processing | `src/scene/createWorld.js:1487-1492` | Three built-in `EffectComposer` (default unsigned target, NOT half-float) → `RenderPass` → `UnrealBloomPass(strength 0.22 / 0.14 mobile, radius 0.45, threshold 0.86)` → `OutputPass` (no AO, no AgX, no SMAA, no vignette) |
| Render loop | `src/scene/createWorld.js:2038, 2060-2232` | `THREE.Clock` (deprecated in newer Three), `delta = Math.min(clock.getDelta(), 0.04)`, `composer.render()` inside `requestAnimationFrame(animate)`. No tab-hidden pause. |
| Interaction / Raycasting | `src/scene/createWorld.js:1866-2033` | Raycaster against `hotspotMeshes` + 7 HTML overlay buttons in `#world-points` projected from static world-space anchors. Note: `intro` dot is hardcoded at `(0, 32.8, 19.0)`, so it floats off the balloon when orbiting! |
| Resize & Dispose | `src/scene/createWorld.js:2234-2245, 2268-2282` | Handles DPR, camera, renderer, composer, bloomPass, and disposes controls/envRT/composer/renderer on `pagehide` / HMR |

---

## 3. Complete Scene Object Inventory

| Object | File & Function | How Built | Material Type | Animated? | Clickable? |
|---|---|---|---|---|---|
| Sky dome | `shaders.js:createSkyDome` | Procedural `SphereGeometry(420, 48, 32)` | `ShaderMaterial` (flat dusk gradient + wide/core sun glow + noise bands) | Yes (`uTime`) | No |
| Distant mountains (4) | `createWorld.js:1577-1583` | Primitive `ConeGeometry` (scaled) | `ShaderMaterial` (`createMountainSilhouetteMaterial`) | No | No |
| Main floating island | `geometry.js:buildFloatingIsland` (`createWorld.js:1588`) | Procedural polar mesh (top cap, cliff underside, turf rim skirt) | `MeshStandardMaterial` (canvas albedo + bump, `vertexColors`, cliff `flatShading: true`, skirt `DoubleSide`) | No | No |
| Upper floating island | `geometry.js:buildFloatingIsland` (`createWorld.js:1597`) | Procedural polar mesh at `(-10.2, 9.8, -8.8)` | Same as main island | No | No |
| Mini floating island | `geometry.js:buildFloatingIsland` (`createWorld.js:1607`) | Procedural polar mesh at `(24.8, 0.2, -5.2)` | Same as main island | No | No |
| Cliff mossy ledges (3) | `createWorld.js:1617-1626` | Primitive `DodecahedronGeometry(1, 1)` scaled | `MeshStandardMaterial` (`flatShading: true`, ground canvas map) | No | No |
| Hanging cliff vines (26) + leaves | `createWorld.js:makeCliffVines` | Procedural `TubeGeometry` + `InstancedMesh` flat `PlaneGeometry` leaves | `MeshStandardMaterial` (single flat green `#4d8739`, `DoubleSide`) | No | No |
| Floating rocks (11) | `createWorld.js:makeFloatingRocks` | Primitive `DodecahedronGeometry(0.75-1.9, 0)` | `MeshStandardMaterial` (`flatShading: true`, rock map) | Yes (vertical bob) | No |
| Crystal cluster (5 shards) | `createWorld.js:makeCrystalCluster` | Primitive `ConeGeometry` | `MeshStandardMaterial` (`emissive: '#9452f2'`, `flatShading: true`) | No | No |
| **Hero Hot-Air Balloon** | `geometry.js:buildBalloonEnvelopeGeometry` + `createWorld.js:makeHeroBalloon` | Procedural `LatheGeometry` (16-gore puff) + `BoxGeometry`/wicker gondola + `TorusGeometry` collar/rings/finial + `ConeGeometry` burner flame + `PlaneGeometry` pennants | `MeshStandardMaterial` (canvas `2048×1024` silk + bump + self-emissive `0.24`), `MeshBasicMaterial` flame | Yes (bob, tilt, flame pulse, pennants) | Yes (`intro`) |
| Balloon crest plaque (front + rear) | `geometry.js:buildBalloonMedallionGeometry` + `textures.js:createBalloonMedallionTexture` | Procedural curved patch (`1280×640` transparent canvas) | `MeshStandardMaterial` (`transparent`, `depthWrite: false`) | Moves with balloon | Yes (`intro`) |
| Mooring bollards (6), shackles, cables (6), fairy lanterns (8) | `createWorld.js:334-376` | `CylinderGeometry`, `TorusGeometry`, `TubeGeometry`, `SphereGeometry` lanterns | `MeshStandardMaterial` + `MeshBasicMaterial` flat lanterns | No (do NOT follow balloon sway!) | No |
| Pond + Outflow stream | `createWorld.js:1637-1646`, `shaders.js:createWaterSurfaceMaterial` | `CircleGeometry` + `ShapeGeometry` | `ShaderMaterial` (opaque/translucent sine shimmer + hardcoded rain rings) | Yes (`uTime`, ripples) | Yes (`experience`) |
| Pond reeds / cattails (42 stalks) | `createWorld.js:makePondReeds` | Primitive `CylinderGeometry` + `CapsuleGeometry` heads | `MeshStandardMaterial` (flat `#4e8438` / `#5c3926`) | No | No |
| Pond shoreline boulders (~19) | `createWorld.js:1649-1662` | Primitive `DodecahedronGeometry` | `MeshStandardMaterial` (`flatShading: true`) | No | No |
| Viewing pier | `createWorld.js:1664-1672` | Primitive `BoxGeometry` planks + `CylinderGeometry` posts | `MeshStandardMaterial` (wood canvas + bump) | No | No |
| Fallen mossy log | `createWorld.js:1674-1677` | Primitive `CylinderGeometry` | `MeshStandardMaterial` (flat `#5c4130`) | No | No |
| **Waterfalls (5)** | `createWorld.js:makeWaterfall` + `shaders.js:createWaterfallMaterial` | Dual `PlaneGeometry` curtains + lip `PlaneGeometry` + `RingGeometry` foam + `PlaneGeometry` mist billboards + `InstancedMesh` `SphereGeometry` droplets | `ShaderMaterial` (striped cel bands) + `MeshBasicMaterial` rings/mist/drops | Yes (flow, drops, mist, rings) | Yes (`experience`) |
| Scattered island rocks (11) | `createWorld.js:1687-1699` | Primitive `DodecahedronGeometry` | `MeshStandardMaterial` (`flatShading: true`) | No | No |
| Grass (14,500 max), flowers (680), fallen petals (420) | `createWorld.js:makeGrass`, `geometry.js:buildGrassBladeGeometry` | `InstancedMesh` 3-seg tapered blades, `IcosahedronGeometry(0)` flowers, `PlaneGeometry` petals | `MeshStandardMaterial` (`onBeforeCompile` wind, no `uv.y`) / `MeshBasicMaterial` petals | Yes (wind shader on grass) | No |
| Flagstone paths (3) | `createWorld.js:makeFlagstonePath` | Individual `CylinderGeometry` slabs (7-sided) | `MeshStandardMaterial` (courtyard canvas + bump) | No | No |
| **Twisted Blade & Courtyard** | `createWorld.js:makeSword`, `geometry.js:buildTwistedBladeGeometry` | `BoxGeometry` courtyard/kerbs, `CircleGeometry` medallion & ember pit, `DodecahedronGeometry` rocks, procedural skull (`Icosahedron`+`Box`+`Sphere`+`Cone`), `BoxGeometry` ribs, lofted helical blade, `ExtrudeGeometry` guard, `Cylinder`/`Torus` hilt | `MeshStandardMaterial` (metallic blade `0.78`, emissive pit, flat rocks/bones) + `PointLight` | Yes (ember flicker, click lift) | Yes (`projects`) |
| **Arched Timber Bridge** | `createWorld.js:makeBridge` | `TubeGeometry` beams/rails, `BoxGeometry` planks/posts, `SphereGeometry` giboshi caps + lantern pole (`MeshBasicMaterial` bulb) | `MeshStandardMaterial` (wood canvas + bump) + `MeshBasicMaterial` lantern | No | Yes (`contact`) |
| **Torii Gate** | `createWorld.js:makeTorii` | `CylinderGeometry` footings/pillars, `BoxGeometry` lintels/wedges/shide/plaque, `TubeGeometry` curved shimaki/kasagi/rope | `MeshStandardMaterial` (flat vermilion `#c24739`, darkCap `#332524`, canvas plaque) | No | Yes (`about`) |
| **3-Tier Pagoda** | `createWorld.js:makePagoda`, `geometry.js:buildCurvedRoofGeometry` | `BoxGeometry` base/tiers/rails/pillars, procedural curved hip roofs, `Cylinder`/`Torus`/`Sphere` finial, `SphereGeometry` corner lanterns | `MeshStandardMaterial` (roof tile canvas + bump, emissive shoji) + `MeshBasicMaterial` lanterns + `PointLight` | No | Yes (`skills`) |
| **Certification Kiosk (Ema Shrine)** | `createWorld.js:makeCertificationKiosk` | `BoxGeometry` base/board/ema plaques/cords, `CylinderGeometry` posts, `buildCurvedRoofGeometry` | `MeshStandardMaterial` (roof tile canvas + flat wood/plaques) | No | Yes (`certifications`) |
| Campfire + tripod kettle | `createWorld.js:makeCampfire` | `CylinderGeometry` logs/tripod, `SphereGeometry` kettle, `DodecahedronGeometry` stones, `ConeGeometry` flames | `MeshStandardMaterial` + `MeshBasicMaterial` flames + `PointLight` | Yes (flame flicker) | No |
| Stone lanterns (5) | `createWorld.js:makeLantern` | `CylinderGeometry` base/post, `BoxGeometry` chamber/glow, `ConeGeometry` cap | `MeshStandardMaterial` (`flatShading`) + `MeshBasicMaterial` glow + `PointLight` × 5 | No | No |
| Landmark signboards (6) | `createWorld.js:makeSignBanner` | `CylinderGeometry` post/dowel, `BoxGeometry` crossarm/cloth, `SphereGeometry` cap | `MeshStandardMaterial` (washi canvas `256×128`, mild emissive) | Yes (gentle swing) | Yes (maps to each section) |
| **Sakura Trees (4 — 1 hero + 3 smaller)** | `createWorld.js:makeCherryTree`, `geometry.js:buildTaperedBranch` | Procedural tapered spline trunk/roots/limbs + `IcosahedronGeometry(1)` puffs + `InstancedMesh` blossom cards (`260` hero, `92` small) | `MeshStandardMaterial` (bark canvas + bump, alphaTest `0.34` cards with emissive `0.36`, solid pink puffs) | Yes (whole-tree Z sway) | No |
| Green leafy trees (6) | `createWorld.js:makeLeafTree` | Procedural spline trunk/branches + `InstancedMesh` leaf cards (`62` each) | `MeshStandardMaterial` (bark canvas, alphaTest `0.34` leaf cards) | No | No |
| Flower bushes (13) | `createWorld.js:makeBush` | `InstancedMesh` alpha cards (16 each) — yellow, white, pink | `MeshStandardMaterial` (alphaTest `0.34`, emissive `0.08`) | No | No |
| Bamboo grove (18 stalks) | `createWorld.js:makeBambooGrove` | Individual `CylinderGeometry` stalks + `TorusGeometry` nodes + `PlaneGeometry` leaf cards | `MeshStandardMaterial` (flat green + alphaTest `0.35` leaves) | Yes (stem sway) | No |
| Lily pads (3) | `createWorld.js:makeLilyPad` | `CircleGeometry` leaf + `SphereGeometry` lotus petals | `MeshStandardMaterial` (flat colors) | Yes (gentle bob) | No |
| Falling sakura petals (240) | `createWorld.js:makeSakuraPetals` | `InstancedMesh` `PlaneGeometry(0.26, 0.26)` | `MeshBasicMaterial` (transparent canvas petal, `depthWrite: false`) | Yes (drift/spin loop) | No |
| Ember sparks (34 sword + 28 fire) | `createWorld.js:makeSparkSystem` | `InstancedMesh` `PlaneGeometry(0.18, 0.18)` | `MeshBasicMaterial` (additive glow sprite) | Yes (rise/billboard) | No |
| Rain (780 streaks) | `createWorld.js:makeRainSystem` | `LineSegments` (`BufferGeometry`) | `LineBasicMaterial` (`#e6f0f7`, opacity `0.28`) | Yes (constant-speed drop loop) | No |
| CSS lens droplets | `index.html:18`, `src/style.css:30-39` | `.rain-glass` radial-gradient CSS overlay | CSS overlay | No | No |
| Wildlife (see Section 4) | `src/scene/wildlife.js` | Primitive spheres, cones, capsules, cylinders, boxes, `ShapeGeometry`, `PlaneGeometry`, spline tubes | `MeshStandardMaterial` (flat single colors, zero textures) + `MeshBasicMaterial` duck wake | Yes (procedural sin/cos) | No |

---

## 4. Animals, Birds, Fish & Insects (Exact Species from Code)

| Species / Name in Code | Function (`src/scene/wildlife.js`) | Count | Placement (`src/scene/createWorld.js`) | Current Build | Current Animation |
|---|---|---|---|---|---|
| **Japanese Sika Deer** (`// Sculpted Japanese Sika Deer`) | `makeDeer` (`L51`) | 1 | `(-7.8, -1.8)` | Spline tubes + spheres (body, chest, rump, raised spot spheres, skull, nose, eyes) + cones (ears) + cylinders (hooves) + multi-tine tube antlers | Neck sway, subtle leg swing |
| **Japanese Kitsune Fox** (`// Sculpted Japanese Kitsune Fox`) | `makeFox` (`L128`) | 1 | `(12.2, 1.2)` | Spline tubes + spheres (ruff, skull, nose, eyes) + cones (ears, dark tips, tail tip) + tube legs | Tail wag (`rotation.y`) |
| **Red-Crowned Crane (Tancho)** | `makeCrane` (`L174`) | 1 | `(7.6, -3.6)` (pond edge) | Spheres (body, wings, skull, red crown) + cone beak + spline tubes (S-neck, tail bustle, legs, toes) | Head sway (`rotation.z`) |
| **Mandarin-style Garden Duck** | `makeDuck` (`L216`) | 2 | Orbiting pond `(3.2, -3.4)` | Spline tubes + spheres (wings, head) + `BoxGeometry` bill + cone tail + `RingGeometry` wake | Circular pond orbit + wake scale |
| **Japanese Koi fish** (Kohaku pattern noted) | `makeKoi` (`L247`) | 3 | `(2.8, -2.8)`, `(4.6, -4.1)`, `(1.5, -4.2)` | Spline tube body + sphere head & dorsal spot + `PlaneGeometry` pectoral & tail fins | Ellipse swim + tail wag |
| **Frog** | `makeFrog` (`L273`) | 2 | Lily pads `(1.2, -2.6)`, `(4.8, -2.4)` | Spheres (body, eyes, pupils) + spline tube legs | Periodic vertical hop |
| **Rabbit** | `makeRabbit` (`L291`) | 2 | `(-6.2, 8.2)`, `(15.2, 6.2)` | Spheres (body, head, tail, eyes) + `CapsuleGeometry` ears & inner ears | Vertical hop |
| **Squirrel** | `makeSquirrel` (`L314`) | 1 | `(-2.5, 5.8, 1.25)` (on hero sakura trunk) | Spheres (body, belly, head) + spline tube tail | Tail sway (`rotation.z`) |
| **Generic Flying Bird** (unspecified species; 6 color tints) | `makeBird` (`L333`) | 6 | Orbiting air `y=14..27` | Spline tube body + flat `ShapeGeometry` wings | Elliptical flight + sin flap |
| **Butterfly** (4 flat emissive colors) | `makeButterfly` (`L349`) | 4 | Floating `y=1.8..2.2` | Flat `ShapeGeometry` wings (`emissiveIntensity: 0.6`) | Lissajous bob + sin flap |

---

## 5. Hotspots & What Each Opens

Two-step interaction (`createWorld.js:1900-1927`): 1st click flies to preset & focuses dot; 2nd click (or clicking `Contact` pill / `‹ ›` stepper) opens `#story-view` (`src/ui/panels.js`).

| Key | Label (`HOTSPOT_LABELS` / `#world-points`) | 3D Trigger Objects | Dot Anchor | Opens (`src/ui/panels.js`) |
|---|---|---|---|---|
| `intro` | `Prince Vyas · Sky Balloon` | Hero balloon + plaque + gondola + cables | `(0.0, 32.8, 19.0)` *(hardcoded; floats off when orbiting)* | Chapter `00 / 06` — `THE SKY BALLOON` (bio, photo, links, facts) |
| `about` | `About · Torii Gate` | Torii gate + `About` signpost | `(-13.8, 5.4, 5.2)` | Chapter `01 / 06` — `THE TORII GATE` (about paragraphs, portrait, languages, strengths) |
| `projects` | `Projects · Full Case Studies` / `Projects · 9 Case Studies` | Twisted blade courtyard + `Projects` signpost | `(3.8, 3.6, 6.2)` | Chapter `02 / 06` — `THE TWISTED BLADE` (9 clickable projects → detail case studies + galleries + GitHub/Live links) |
| `experience` | `Journey · Waterfalls & Pond` | 5 waterfalls + pond + stream + `Journey` signpost | `(-1.4, 4.8, -4.8)` | Chapter `03 / 06` — `THE WATERFALL PATH` (5 education/competition milestones) |
| `skills` | `Toolkit · Pagoda` | 3-tier pagoda + `Toolkit` signpost | `(14.2, 4.6, -1.8)` | Chapter `04 / 06` — `THE PAGODA` (5 skill groups) |
| `certifications` | `Milestones · 10 Credentials` | Ema shrine kiosk + `Milestones` signpost | `(-15.5, 2.6, -2.8)` | Chapter `05 / 06` — `THE EMA SHRINE` (10 clickable certificates → preview modal + verify links) |
| `contact` | `Contact · Timber Bridge` | Arched bridge + `Contact` signpost + top-right `Contact` pill | `(9.4, 2.2, 5.2)` | Chapter `06 / 06` — `THE TIMBER BRIDGE` (email copy, social links, Web3Forms contact form) |

---

## 6. Measured Dimensions, Proportions & Baseline Performance

### Scale Measurements (computed from exact geometry functions)

| Metric | Measured Value | Target (Spec §2) | Status |
|---|---|---|---|
| Main island diameter `D` (X width) | **47.84** units (`-22.76` to `+25.07`; Z depth `36.36`) | Reference `D` | Baseline |
| Torii height `H` (kasagi apex) | **6.34** units (stone footing at `y≈0`) | Reference `H` | Baseline |
| Hero sakura height | **~16.35** units (`2.58 H`) | `2.5–3.0 H` | On target |
| Pagoda height (to finial orb) | **9.16** units (`1.44 H`) | `2.2–2.8 H` | Too small |
| Bridge arch length | **6.20** units (`0.98 H`) | `~1.4 H` | Slightly short |
| Deer height (antler top) | **3.08** units (`0.49 H`) | `~0.3 H` | Oversized |
| Crane height (crown top) | **2.89** units (`0.46 H`) | `~0.25 H` | ~1.8× too tall |
| Koi length | **0.96** units (`0.15 H`) | `~0.12 H` | Slightly large |
| Butterfly wingspan | **0.44** units (`0.069 H`) | `~0.04 H` | ~1.7× too big |
| Balloon max width (incl. puff) | **45.69** units (`0.96 D`) | `≤ 0.7 D` (`≤ 33.5`) | Too wide vs island |
| Suggested Phase 1 `AO_RADIUS` (`D * 0.02`) | **~0.96** world units | `D * 0.02` | Ready for Phase 1 |

### Baseline Runtime Metrics (`http://127.0.0.1:4173/`, `docs/baseline/metrics.json`)

Measured via non-invasive WebGL context draw wrapper across full frame (shadow pass + render pass + bloom passes + output pass):

- GPU renderer (Chrome headless D3D11): `ANGLE (Intel, Intel(R) Arc(TM) Graphics (0x00007D55) Direct3D11 vs_5_0 ps_5_0, D3D11)` (WebGL 2)
- Console errors: **0** | Page errors: **0** | Failed requests: **0**

| Viewport | Avg FPS | Avg Frame Time | Draw Calls / Frame | Triangles / Frame | Line Segments / Frame |
|---|---|---|---|---|---|
| Desktop `1440×900` (DPR 1) | **58.1 FPS** | 17.2 ms | **1,538** *(target `<250`)* | **222,470** | 780 |
| Mobile `390×844` (DPR 2, emulated) | **75.1 FPS** *(on Intel Arc)* | 13.3 ms | **1,546** *(target `<250`)* | **222,770** | 780 |

> Note: The high draw-call count (`1,538`) comes largely from non-instanced individual meshes in the bamboo grove, flagstones, bridge planks, pagoda tiers, wildlife limbs/tubes, cliff vines, and shadow pass duplication. Phase 13 will bring this below 250.

---

## 7. Baseline Screenshots (`docs/baseline/`)

All captured cleanly from live dev server (`http://127.0.0.1:4173/`):
- `docs/baseline/chooser.png` — Dual-portal landing chooser (`1440×900`)
- `docs/baseline/default.png` — Default Creative View hero framing (`1440×900`)
- `docs/baseline/rotated-120.png` — Orbited ~120° around island (`1440×900`)
- `docs/baseline/closeup-balloon.png` — Balloon & crest plaque close-up (`1440×900`)
- `docs/baseline/closeup-sword.png` — Twisted Blade courtyard, pond, bridge, fox, crane close-up (`1440×900`)
- `docs/baseline/closeup-torii.png` — Torii gate, deer, rabbit, bamboo, sakura trunk close-up (`1440×900`)
- `docs/baseline/closeup-pagoda.png` — Pagoda, mini island, sun glow close-up (`1440×900`)
- `docs/baseline/closeup-waterfalls.png` — Sakura canopy/bark, waterfall ribbon, grass close-up (`1440×900`)
- `docs/baseline/mobile-390x844.png` — Mobile portrait framing (`390×844`, DPR 2)

### Key Visual Defects Observed in Baseline Screenshots

1. **Sky & Horizon:** Plain flat gradient sky with blown-out beige sun disc; 4 triangular grey `ConeGeometry` mountains floating with a hard straight bottom edge.
2. **Balloon & Rigging:** Noticeable equatorial bulge pinch (abrupt `t = 0.62` profile join); glossy/flat emissive surface; thick smooth tan mooring tubes slicing directly across the front of the torii gate, sakura canopy, and pagoda; flat pale-oval `MeshBasicMaterial` fairy lanterns; hardcoded `intro` hotspot dot floats off the balloon in `rotated-120.png`. (Crest plaque itself is curved and readable on desktop, though small on mobile, and keeps existing `PRINCE VYAS` + `AI / ML · WEB3 · BUILDER` + `PV` seal.)
3. **Island & Cliffs:** Smooth green `DodecahedronGeometry` blobs (`ledgeMat`) pasted onto the dark brown cliff face; sharp uniform dark-green turf skirt rim around upper and mini islands; coarse stretched rock texture; unnaturally straight hanging vine strings.
4. **Sakura & Grass:** Hero bark texture looks coarsely tiled/stretched; dark branches pierce flat pink cards + solid pink icosahedron puffs; grass blades look like scattered uniform light-green confetti triangles over a flat dark green plane.
5. **Waterfalls & Pond:** Straight cerulean-striped ribbons ending in hard circular white glow/ring discs with no mist dissolve; pond surface hides koi underneath; opaque-looking bright blue water.
6. **Rain:** Bright, uniform-length white `LineSegments` drawn indiscriminately across the entire sky, balloon, and nameplate.
7. **Wildlife:** All 10 species built from raw spheres, tubes, cones, capsules, and boxes (deer has protruding dot spheres for spots; squirrel clips on trunk; fox partially buried behind stone lantern; butterfly wings are flat emissive triangles; duck bill is a box).
8. **Lighting & Post-Processing:** Excessive `HemisphereLight` + `frontFill` + `underBounce` + `9 PointLights` flatten shadows; no AO; no half-float composer; no AgX tone mapping; `emissive` on non-light materials (balloon, sakura cards, leaves, bushes, signboards).
