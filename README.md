# Sakura Isles | Prince Vyas Portfolio

Sakura Isles is an explorable, bright 3D Japanese garden portfolio. The visitor enters a floating island, moves the camera, follows paths and clicks landmarks to open the relevant portfolio section. This is a source project with a complete Three.js scene, interaction logic, responsive interface, original browser-generated music and project documentation.

The project takes broad inspiration from the explorable 3D portfolio format of Bruno Simon and the environmental presentation of Jordan Breton. It does not reuse their source code, branding, models, textures, artwork or music.

## Experience map

| Garden landmark | Portfolio section |
|---|---|
| Sword set into a stone | Projects |
| Torii gate | About |
| Waterfall path | Journey / experience |
| Three-tier pagoda | Toolkit / skills |
| Small wooden certification kiosk | Certifications |
| Curved wooden bridge | Contact |

The top navigation also opens About, Projects, Journey, Toolkit and Contact. A subdued certification card remains in a lower corner so credentials are available without competing with the 3D world.

## What's built

### Living 3D environment

- Floating island with procedural rolling terrain, layered rock strata and surrounding animated sea.
- Five animated waterfall curtains with falling droplets, foam and pools.
- Sakura grove with procedurally built trunks, branching silhouettes and instanced blossom petals.
- Additional leafy trees, a bamboo grove, flowering shrubs, grass and small flowers.
- Animated grass shader, drifting petals, slowly moving clouds and distant mountain silhouettes.
- Stone lanterns, stepping rocks, winding paths, torii gate, pagoda, certification kiosk and bridge.
- `PRINCE VYAS` ground lettering.

### Wildlife and motion

- Six small flying songbirds with animated wings and distinct colours.
- Butterflies, a red-crowned crane, two ducks, koi fish, a grazing deer, a roaming fox, hopping rabbits, hopping frogs and a squirrel with a moving tail.
- Continuous water, grass, foliage, cloud, petal and animal motion.

### Sound

- Original procedural ambient score generated with the Web Audio API.
- Soft evolving chord pads, gentle plucked notes, a filtered water-like noise bed and occasional subtle bird calls.
- Music begins only after the visitor presses **Enter the Garden**, respecting browser autoplay restrictions.
- Music and sound effects have separate toggles.
- No audio files are streamed or fetched.

### Portfolio UI

- Slide-in information panels for About, Projects, Journey, Toolkit, Certifications and Contact.
- Mouse/touch camera orbit, wheel zoom and keyboard camera controls.
- Hover labels for 3D landmarks.
- Responsive desktop and mobile UI.
- Reduced-motion preference support and accessible control labels.

## Run locally

Requirements: Node.js 20+ and npm.

### Windows PowerShell

1. Extract the ZIP.
2. Open the extracted `sakura-isles-portfolio` folder in Antigravity or VS Code.
3. Open a terminal in that folder and run:

```powershell
npm install
npm run check
npm run dev
```

4. Open the local URL printed by Vite, normally `http://localhost:5173`.
5. Press **Enter the Garden** to begin. This click also unlocks the ambient audio.

### Production build

```powershell
npm run build
npm run preview
```

Vite writes the deployable site to `dist/`.

## Controls

| Input | Action |
|---|---|
| Mouse drag | Orbit the camera |
| Mouse wheel | Zoom in / out |
| Tap / click a landmark | Open its portfolio section |
| A / D or Left / Right | Rotate the camera |
| W / S or Up / Down | Zoom in / out |
| M | Toggle ambient music |
| C | Open certifications |
| Escape | Close an open panel |

On touch screens, drag on the 3D canvas to look around and tap a landmark to open it. The top navigation remains available as a direct alternative.

## Personalise your details

Edit `src/data/portfolio.js`. It is the single source of truth for public profile information.

Review the following before publishing:

- Current role, education and location.
- JARVIS and NORYX project descriptions, development status and any public repository URLs.
- Certification titles, issuers and completion years.
- GitHub profile and optional LinkedIn / public contact email.

The included contact email and LinkedIn fields are blank by design. No address or profile has been fabricated. Remove or change any project or credential that you do not want displayed.

## Performance

The scene uses procedural geometry, instanced grass and blossom petals, custom shaders and a capped device-pixel ratio. Desktop rendering is capped at 1.4× device pixel ratio and uses a 1536px directional shadow map; small screens use a lower pixel ratio, no antialiasing and a 1024px shadow map.

For lower-end hardware, tune these values in `src/scene/createWorld.js` in this order:

1. Reduce renderer pixel ratio.
2. Reduce the grass instance count in `makeGrass()`.
3. Reduce the sakura petal count in `makeSakuraPetals()`.
4. Reduce shadow map resolution.
5. Reduce the bloom strength.

Preserve the major landmarks, wildlife, waterfalls and interaction system when optimising.

## Offline and privacy behaviour

The application makes no runtime API calls and does not use analytics, trackers, accounts, hosted backends or remote media. The initial `npm install` needs access to the npm package registry. Once dependencies are installed, the app runs locally and does not need network access to render its scene or play its generated music.

## Project structure

```text
sakura-isles-portfolio/
├── index.html
├── package.json
├── vite.config.js
├── public/
│   └── favicon.svg
├── scripts/
│   └── validate-project.mjs
├── src/
│   ├── main.js
│   ├── style.css
│   ├── audio/
│   │   └── ambientMusic.js
│   ├── data/
│   │   └── portfolio.js
│   ├── scene/
│   │   └── createWorld.js
│   └── ui/
│       └── panels.js
└── docs/
    ├── ANTIGRAVITY_MASTER_PROMPT.md
    ├── ACCEPTANCE_CHECKLIST.md
    ├── ASSET_MANIFEST.md
    └── BUILD_STATUS.md
```

## Verification status

`npm run check` passes in the preparation environment. Dependency installation could not complete because the npm registry was unreachable from that environment, so the Vite production build and real-browser visual QA remain unverified here. The exact limitation and required local verification steps are recorded in `docs/BUILD_STATUS.md`.
