# VISUAL UPGRADE SPEC: Floating Sakura Island Portfolio

You are upgrading an existing, working 3D portfolio website. It currently looks like a quick AI-generated demo. Your job is to make it look hand-crafted, detailed and cinematic, with HDR lighting and an HDR rendering pipeline, without breaking anything that works today.

Read Sections 0 to 3 before touching code. Then do ONE phase at a time.

---

## 0. HARD RULES (never break these)

1. **Audit before editing.** Do not assume the stack, file names, object names or scene scale. Read the code.
2. **One phase per turn.** Finish it, verify it, report, then STOP and wait for "next". *(User override for this run: execute all phases sequentially one by one without stopping, verifying and committing each phase before starting the next.)*
3. **Never remove or break features:** hotspots and what they open, camera controls, portfolio text, links, the profile photo, the name, mobile support.
4. **Never retype personal text** (name, college, headline). Reuse the existing strings from the code.
5. **No primitive-shape hero assets.** Trees, animals, birds, buildings, rocks and lanterns must not be made from raw boxes, spheres, cones or cylinders. Use real models (glTF/GLB) or carefully shaped geometry with PBR textures.
6. **Never invent an asset.** Do not make up URLs, file names or Sketchfab links. If a file is missing, add it to `ASSETS.md`, tell the user exactly what to download, and wait. Do NOT substitute a primitive and call it done.
7. **No flat single-colour surfaces.** Every visible surface needs colour variation and a believable roughness. Most also need a normal map.
8. **No perfect repetition.** Any repeated object gets random scale, rotation, tint and animation phase (use a seeded random so it is stable between reloads).
9. **Frame-rate independent animation.** Always use delta time. In plain three.js use `THREE.Timer` (`Clock` is deprecated in recent versions). In React Three Fiber use `useFrame((state, delta) => ...)`.
10. **Do not upgrade libraries** unless a phase truly needs it, and ask first. Check the installed `three` version in `package.json` (or the import map) and use APIs that exist in that version.
11. **Never say "it looks good" without a screenshot.** Run the site, take screenshots, and check them against the phase checklist.
12. **Commit after every passing phase** on a branch named `visual-upgrade`.
13. If you are unsure, ask one short question. Do not guess.

---

## 1. WHAT EXISTS NOW AND WHY IT LOOKS CHEAP

The scene: a floating island under a large hot-air balloon at sunset, with rain. On the island: a big pink sakura tree, a red torii gate, a pagoda, an arched bridge, a pond, bamboo, green trees, grass, flower bushes, ropes with small lanterns, signs, animals, birds and white circular hotspots. Waterfalls pour off the edges. Rocks float below. Grey mountains and a flat plane sit behind. A banner on the balloon shows a photo and name.

| Element | Current problem | Target |
|---|---|---|
| Balloon | Smooth glossy plastic, painted-on stripes | Stitched fabric with bulging panels, load tapes, soft backlight |
| Name banner | Flat dark card stuck on a curve, tiny text | Part of the fabric, follows curvature, crisp and readable |
| Balloon rigging | Pale flat strips that look like broken geometry, neck crowds the canopy | Real ropes, load ring, burner, clear anchor points |
| Sakura | Flat pink clumps, one tone, smooth trunk | Gnarled textured trunk, thousands of layered blossoms, gaps, falling petals |
| Grass | Identical spikes, evenly spread | Clumps, several species, wind, bare patches |
| Cliff | Faceted brown, stretched texture | Layered rock, moss, roots, wet streaks |
| Green blobs | Smooth low-poly balls | Moss blended into rock, or real plant clusters |
| Waterfalls | Flat striped rectangles ending in glow discs | Curved, breaking-up sheets dissolving into mist |
| Rain | Equal-length white lines over everything | Depth-layered, faint, backlit, with splashes and wetness |
| Sky | Plain gradient, blown-out disc | HDR sky with real clouds, matching sun direction |
| Mountains and plane | Grey triangles, flat floor | Sea of clouds with hazy distant ridges |
| Hotspots | Plain white dots | Elegant ring markers with labels |
| Lighting | Flat, no contact shadows | Warm sun, cool fill, soft shadows, ambient occlusion |

**Root cause:** mixed art styles (low-poly, smooth plastic, flat billboard, UI sticker) and no single light direction. Fix consistency first, then add detail.

---

## 2. ART DIRECTION (one style for everything)

**Style:** cinematic stylised realism. Realistic materials, light and motion on a fantasy floating-island composition. Not cartoon, not flat low-poly, not glossy toy.

**Moment:** golden hour just after a light sun shower. Sun low on the right of the default view. Long soft shadows. Damp surfaces catching warm light. Cool blue-violet in the shadows.

**Palette** (use as base tints, always with variation):

| Use | Colours |
|---|---|
| Sunlight | `#FFB27A` |
| Cool fill / shadows | `#8FA6D6` |
| Sakura | `#FFF1F4`, `#F6C3D2`, `#E98BAA`, centres `#B8466B` |
| Grass and leaves | `#3F5A24`, `#66802F`, `#97A84A` |
| Rock | `#4A3C33`, `#6F5E4F`, `#8D7C6A` |
| Wood | `#4A2E1F`, `#6B4630` |
| Vermilion lacquer | `#B5351F` |
| Brass / gold | `#C9A24B` |
| Balloon | cream `#F3E6DA`, rose `#C45C73`, crimson `#7E2436` |
| Lantern glow | `#FFA64D` |

**Visual hierarchy:** 1) name on the balloon, 2) sakura tree, 3) landmarks with hotspots, 4) everything else. Background elements have less contrast and saturation than foreground ones.

**Scale reference.** Measure `D` = island diameter from its bounding box, and `H` = torii height. Target proportions: sakura 2.5 to 3 H, pagoda 2.2 to 2.8 H, bridge length about 1.4 H, deer about 0.3 H, crane about 0.25 H, koi about 0.12 H, butterfly about 0.04 H. Balloon width at most 0.7 of island width.

---

## 3. WORK PROTOCOL (every phase)

1. Re-read the phase section.
2. List the files you will change and why (short plan).
3. Make the change. Keep each element in its own module or component with its tunable numbers in one `CONFIG` object at the top.
4. Run the dev server. Open it in the browser. Read the console and fix all errors and new warnings.
5. Screenshot from: (a) default camera, (b) close-up of the changed element, (c) rotated 120 degrees, (d) a 390x844 phone viewport.
6. Go through the phase checklist. Write PASS or FAIL for each line. Fix every FAIL.
7. Report: what changed, FPS, draw calls and triangles (`renderer.info`), missing assets, anything uncertain.
8. Commit.

`renderer.info` resets on each render call, so with post-processing set `renderer.info.autoReset = false` and call `renderer.info.reset()` once per frame before reading totals.

---

## PHASE 0: AUDIT (done)

See `AUDIT.md`, `ASSETS.md`, and `docs/baseline/`.

---

## PHASE 1: HDR PIPELINE AND LIGHTING

This is the foundation. Do it before any modelling.

**"HDR everywhere" means:** HDR sky used for lighting and reflections, half-float render buffers, tone mapping once at the end, light sources brighter than 1.0 so bloom comes only from real light. It does NOT mean turning brightness up.

### 1B. Plain three.js
Install: `npm i postprocessing n8ao`

- `WebGLRenderer({ antialias: false, stencil: false, powerPreference: 'high-performance' })`
- `setPixelRatio(Math.min(window.devicePixelRatio, 1.75))`
- `renderer.toneMapping = THREE.NoToneMapping` (tone mapping happens in the composer)
- `renderer.shadowMap.enabled = true`, `PCFShadowMap`
- `RGBELoader` (since `three` is `0.176.0`, `< r180`) loading `/hdri/sunset_sky_2k.hdr`:
  `hdr.mapping = THREE.EquirectangularReflectionMapping;`
  `scene.environment = hdr; scene.background = hdr;`
  `scene.environmentIntensity = 0.8; scene.backgroundIntensity = 0.9;`
  `scene.environmentRotation.y = SKY_YAW; scene.backgroundRotation.y = SKY_YAW;`
- `EffectComposer(renderer, { frameBufferType: THREE.HalfFloatType })`
- `RenderPass` -> `N8AOPostPass` (`aoRadius = D * 0.02`, `intensity = 2`, `distanceFalloff = 1`) -> `EffectPass(BloomEffect{mipmapBlur: true, luminanceThreshold: 1, luminanceSmoothing: 0.2, intensity: 0.6}, ToneMappingEffect{mode: ToneMappingMode.AGX}, HueSaturationEffect{saturation: 0.12}, VignetteEffect{offset: 0.3, darkness: 0.4})` -> `EffectPass(SMAAEffect())`
- Compare `AGX` vs `ACES_FILMIC` with screenshots; keep `AGX` unless `ACES` is clearly better.
- `composer.render(delta)`; on resize `composer.setSize(w, h)`.

### 1C. Lights
- **Sun:** `DirectionalLight`, `#FFB27A`, intensity 3, elevation 12 to 20 degrees, direction matching the sun in the HDR sky. Turn `SKY_YAW` until the sky's sun sits on the right of the default view.
- **Fill:** `DirectionalLight`, `#8FA6D6`, intensity 0.4, from the opposite side, no shadows.
- Remove the old strong `AmbientLight`/`HemisphereLight` (HDR sky provides ambient light).
- **Shadows:** 2048 map (1024 on phones), shadow camera fitted tightly around the island, `bias -0.0002`, `normalBias 0.02` (tune to scene scale). Hero objects cast and receive.
- **Practical lights:** at most 6 real point lights. All other glows use emissive materials with `emissiveIntensity` 2 to 4.

### 1D. Texture colour spaces
Colour and emissive maps: `THREE.SRGBColorSpace`. Normal, roughness, metalness, AO, noise and masks: leave as `NoColorSpace`. Use OpenGL-style normal maps (`nor_gl`). Set `anisotropy` to 8.

**Checklist:** one clear sun direction; shadows touch object bases (no floating look); highlights roll off softly, the sun is not a hard white patch; cream balloon keeps fabric detail and does not bloom; only sun, flames, lanterns and glints bloom; pinks stay pink.

---

## PHASE 2: ASSETS

Folders: `public/hdri/`, `public/textures/<name>/`, `public/models/`, plus `CREDITS.md`.
- polyhaven.com (CC0): HDR skies, PBR textures, some models.
- ambientcg.com (CC0): PBR textures, leaf and foliage sets.
- sketchfab.com (requires login): listed in `ASSETS.md` for user download; NEVER invent URLs.
- Limits: hero 80k tris, medium 20k, small 5k; textures 2048 hero, 1024 others, 512 small.
- Optimize command: `npx @gltf-transform/cli optimize in.glb out.glb --compress meshopt --texture-compress webp` (+ `MeshoptDecoder`).

---

## PHASE 3: ISLAND, CLIFFS, FLOATING ROCKS

- Keep the island's footprint so objects and hotspots stay in place.
- Subdivide the cliff and displace it with layered noise: horizontal rock strata, vertical cracks, a few overhangs, a jagged tapering underside. Recompute normals.
- Use **triplanar mapping** for rock so nothing stretches.
- Blend moss onto upward-facing areas using world normal Y plus noise, so the edge is irregular.
- Grass lip: tufts hang over the edge. No clean green outline.
- Darken the underside; darken and lower roughness (wet) beside each waterfall.
- Exposed roots curling out of the soil layer, thick to thin.
- Vines: curved tubes of different lengths and thickness with many small leaf cards, clustered, swaying slightly. Remove the evenly spaced straight strings.
- Replace smooth green balls with fern and moss clusters.
- Floating rocks: at least 4 different shapes, random size and rotation, moss on top, small pebbles around, each bobbing (amplitude `D*0.008`, period 5 to 9 s) and turning very slowly.
- Path: individual flat stepping stones with moss in the gaps.

**Checklist:** no flat facets or stretched texture; silhouette is irregular; top, soil layer and rock read as three materials; no two floating rocks look alike.

---

## PHASE 4: GRASS, FLOWERS, SMALL PLANTS

- `InstancedMesh`. Each blade: curved, tapered, 3 to 5 segments, UV `y` = 0 at root and 1 at tip.
- Desktop 30k to 60k blades; phone 8k to 15k.
- Place in clumps using noise; leave bare soil near paths, building bases and pond edge.
- Per instance: height 0.6 to 1.4, width, rotation, lean, tint.
- Dark at root, lighter and warmer at tip. `MeshStandardMaterial`, `DoubleSide`, receive shadows, do not cast.
- Add 3 other layers: taller tufts, tiny wildflowers, ferns or clover.
- Replace lumpy flower bushes with clusters of leaf and petal cards around hidden branches.
- Wind shader on `uv.y * uv.y` with `uTime` driven by delta time.

**Checklist:** no visible grid or uniform carpet; height and colour vary; a slow gust visibly travels across the field.

---

## PHASE 5: SAKURA TREE (hero object)

- **Trunk:** twisted, tapering, flared roots gripping the ground, at least 3 levels of branching, bark PBR with normal map, moss near the base.
- **Blossoms:** instanced cards, each a cluster of five-petal flowers with alpha. At least 3 card variants. 4,000 to 10,000 cards desktop, about 2,000 phone.
- Use `alphaTest: 0.5`, `DoubleSide`. Arrange in irregular clumps at branch ends, with gaps where sky and branches show.
- Colour by depth: deeper pink inside, near-white on the sunlit outer side.
- Point card normals outward from their clump centre so lighting is soft and rounded.
- Backlight: warm pink glow when sun is behind a card, below bloom threshold.
- Wind: whole branch sways slowly, clumps flutter faster; matching `customDepthMaterial` so shadows move too.
- **Falling petals:** 300 to 600 curved petal instances that tumble, drift with the wind, land, rest a few seconds, fade and respawn. Some float on the pond.
- Scatter fallen petals on ground, roof and bridge.

**Checklist:** from close up you can see individual flowers; canopy is not a solid blob; at least 3 pinks visible; trunk reads as bark; dappled shadow under the tree.

---

## PHASE 6: WATERFALLS, STREAM, POND

- **Every waterfall needs a source:** pond or spring, narrow stream over rocks, lip, fall.
- **Fall geometry:** curved sheet leaving the lip in a parabola, slightly wider at the bottom, 2 layers offset in depth. `transparent: true`, `depthWrite: false`, `side: DoubleSide`.
- Accelerating eroding noise shader (`pow(fall, 0.65)`, dual scrolling tileable noise, soft lateral edges, bottom fade into drifting mist). **Delete the bright glow discs.**
- Foam and splashes at the lip; fine spray particles peeling off the sides.
- Vary width and speed between waterfalls.
- **Pond:** two scrolling normal maps, sky reflection from the environment, darker in the middle, clear at edges, pebbles and plants below, lily pads, ripple rings from rain and fish, wet darkened stones around the rim.

**Checklist:** no rectangle outline or hard edge; streaks accelerate downward and break apart; water visibly comes from somewhere; koi visible through pond.

---

## PHASE 7: BUILDINGS AND PROPS

All: bevelled edges, PBR textures, slight wear and moss where objects meet the ground, no sharp perfect cubes.

- **Torii:** two round pillars leaning very slightly inward, curved top lintel with upturned ends and dark cap, second lintel under it, straight tie beam, small centre plaque, stone footings. Vermilion lacquer, worn at the base.
- **Pagoda:** three tiers getting smaller upward, curved upturned eaves, rows of roof tiles, rafters under eaves, balconies with rails, paper windows with warm emissive light behind, brass finial with rings, stone base with steps. (Target scale: 2.2 to 2.8 H!)
- **Bridge:** true arch, separate planks with small colour and angle differences, railing posts with caps, support beams underneath. (Target length: ~1.4 H!)
- **Paper lanterns:** ribbed paper body, dark caps, warm emissive glow brighter at centre, gentle swing with different phases. Hang on sagging catenary ropes, never straight lines.
- **Stone lanterns:** base, pillar, light box, roof, finial; mossy.
- **Bamboo:** segmented stems with node rings, varied thickness and lean, thin leaf cards at top, sway.
- **Green trees:** leaf-card canopies with visible trunks, 3 variants, no smooth balls.
- **Signs:** wood grain, readable lettering from existing strings.

**Checklist:** each landmark is recognisable from its silhouette alone; nothing floats or sinks into the ground; window light is warm and soft.

---

## PHASE 8: BALLOON AND BANNER (second hero)

- **Envelope:** smooth teardrop profile (no equatorial pinch!), target width `<= 0.7 * D`. Add 20 bulging vertical panels (`PANELS = 20`, `BULGE = 0.03`, ~160 radial segs).
- Raised load tapes along seams and horizontal bands; stitching in normal map; fine fabric weave; small wrinkles near mouth.
- `MeshPhysicalMaterial`: `roughness` 0.65 to 0.75, `metalness` 0, soft `sheen`. **No clearcoat, no plastic shine.**
- Warm inner glow rising from the mouth; subtle backlight translucency.
- Sakura motifs painted into the colour texture, not floating stickers.
- Brass crown ring on top with visible vent seam.
- **Banner:** curved patch following envelope surface (or painted into envelope texture), `>= 2048` wide, undistorted 1:1 photo circle with stitched gold ring, existing strings (`PRINCE VYAS` + `AI / ML · WEB3 · BUILDER` + `PV` seal) crisp in serif, drawn after `await document.fonts.ready`. Name `>= 24` CSS px desktop default camera, subtitle `>= 12` px; HTML heading fallback on phone if 3D text is too small. No dark rounded UI-card look.
- **Rigging:** delete pale strips. Metal load ring under mouth, 8 to 12 twisted ropes (with rope PBR) from ring to wooden/stone anchor posts on island, **routed cleanly around canopy/landmarks**, burner with small flickering flame and one warm point light.
- **Motion:** slow sway ~0.6 deg over 9 s; ropes follow dynamically!

**Checklist:** reads as cloth; panels visible; text sharp and straight; no rope or envelope passes through the tree; balloon plausibly holds the island.

---

## PHASE 9: ANIMALS, BIRDS, FISH, INSECTS

Rules for all:
- Rigged textured GLB models with animation clips via `AnimationMixer`, cloned via `SkeletonUtils.clone`.
- Different start time, speed (0.9 to 1.1) and behaviour per individual.
- Feet touch ground (raycast), no sliding, no clipping, contact shadows under ground animals.
- Simple state machine (idle, look around, feed, walk, rest) with 0.3 s cross-fades.
- Flying birds (5–9 flocking, bank into turns, flap/glide), perched birds, cranes near pond, koi (spine-wave swimming inside pond, ripples), butterflies (textured wings, 8–12 Hz flap, rest on flowers), mammals (breathing, ear/tail twitch, occasional look), fireflies (shaded areas only, emissive > 1).
- **Important:** Do NOT invent Sketchfab URLs or claim missing GLBs exist. Build the full GLB loader + `SkeletonUtils` + `AnimationMixer` + state-machine pipeline with clean fallbacks to the existing creatures (scaled toward target ratios) until the user drops the `.glb` files listed in `ASSETS.md` into `public/models/`. Clearly mark missing GLBs in the Phase 9 report and `ASSETS.md`.

---

## PHASE 10: WEATHER, SKY, DISTANCE

- **Rain (sun shower):** world-space instanced thin quads, 3 depth layers, 1,500–3,000 drops desktop, 500 phone. Random length/speed, slight wind slant, opacity 0.1–0.3, fade near camera, brighter toward sun. Small splash rings on ground/roofs/pond, no rain under solid roofs. Wet look (darker, lower roughness on rock/stone/wood). Add a rain on/off button (default light). Optional faint rainbow opposite sun.
- **Distance:** delete grey triangle mountains and flat plane. Add slowly drifting sea of clouds far below (soft multi-layer noise, no hard edges). Optional 2–3 displaced hazy distant ridges rising from clouds. Light fog matched to horizon colour; island stays crisp. Sparse drifting pollen motes in sunlight.

**Checklist:** rain has depth and never hides the name; no hard horizon edge; background is softer than island.

---

## PHASE 11: HOTSPOTS, UI, LOADING

- Replace white discs with thin ring + small inner dot, slow pulse, constant screen size. Anchor `intro` dot dynamically to the balloon surface (not static world coords that float off when orbiting!).
- Label on hover and keyboard focus. Fade when hidden behind geometry (raycast occlusion test).
- Hit area `>= 44x44` px. Keyboard reachable. Same two-step click behaviour as before.
- Loading screen with real progress percentage (`LoadingManager`). Fade in only when assets are ready.
- Respect `prefers-reduced-motion`: reduce sway, petals, rain, auto-rotation.

---

## PHASE 12: CAMERA AND COMPOSITION

- Keep current OrbitControls + WASD/Arrow keys. FOV 30 to 35 deg, adjust distance to keep framing.
- Damping on; limit vertical angle and zoom so camera never enters geometry or looks far below.
- Gentle auto-rotate after 8 s idle, stops on interaction.
- Short intro move of 2–3 s, skippable.
- Everything important fits with margin at 16:9 and 390×844 phone.

---

## PHASE 13: PERFORMANCE

Targets: 60 FPS mid-range laptop, 30 FPS mid-range phone, `< 250` draw calls, `< 1.5M` tris desktop / `500k` phone (shadow pass included), initial download `< 25 MB`.

- Instance repeated items; merge static meshes sharing material (keep clickable ones separate!).
- Quality tiers `high`, `medium`, `low` (low: no AO, no god rays, 1024 shadows, fewer blades/petals/drops, DPR 1.25).
- Auto-drop one tier if average FPS stays `< 45` desktop (`< 25` phone) for 3 s.
- Pause loop when tab is hidden (`visibilitychange`). Dispose unused geometry and textures.
- Optional only after targets met: subtle god rays (`high` tier only).

---

## OPTIONAL LAST PHASE: TRUE HDR SCREEN OUTPUT

Do NOT start unless explicitly asked. Keep WebGL pipeline.
