# Asset manifest

Sakura Isles uses original procedural geometry, procedural shaders and browser-generated audio. There are no bundled stock images, copied portfolios, downloaded models or commercial sound assets.

| Asset / effect | Source | Notes |
|---|---|---|
| Floating island terrain | `src/scene/createWorld.js` | Height function, vertex colours and layered rock base |
| Sakura trees | `src/scene/createWorld.js` | Branch geometry plus instanced blossom petals |
| Leafy trees and bamboo | `src/scene/createWorld.js` | Procedural trunks, segments and leaf geometry |
| Grass and meadow flowers | `src/scene/createWorld.js` | Instanced geometry with a custom wind shader |
| Waterfalls | `src/scene/createWorld.js` | Animated shader curtains, droplets, foam and pools |
| Surrounding sea | `src/scene/createWorld.js` | Custom animated water shader |
| Distant mountains and clouds | `src/scene/createWorld.js` | Procedural geometry and gently animated cloud groups |
| Birds and other wildlife | `src/scene/createWorld.js` | Procedural meshes with code-driven movement |
| Ambient soundtrack | `src/audio/ambientMusic.js` | Web Audio oscillators, filtered noise, delay and generated bird calls |
| Interface and favicon | `index.html`, `src/style.css`, `public/favicon.svg` | Original HTML, CSS and SVG |

The application does not request external runtime images, models, fonts, videos, audio or APIs. User-clicked external links are limited to explicitly configured profile/project destinations in `src/data/portfolio.js`.
