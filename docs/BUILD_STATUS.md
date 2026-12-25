# Build status

Project revision: 2.1.0 (Exact `main` Professional View · 1:1 Balloon Portrait Plaque · Full-Screen Creative Overlays)  
Branch: `feat/sakura-isles`  
Updated: 22 December 2026

## Summary of changes

- **Exact Preserved Professional View (`public/pro/`):** Removed the custom Swiss-editorial `src/ui/professionalView.js` replacement and built the actual `main` branch (`https://github.com/princevyas01/portfolio`, extracted cleanly via `git archive main`) into `public/pro/` (`0.55 MB`) with `base: './'`, hash routing inside the iframe, and relative `../projects/` + `../certificates/` asset paths (reusing the existing 8.83 MB screenshots without duplication). Mounted via `#pro-iframe` inside `#pro-view` with subtle bottom-right `Views` and `Creative 3D ↗` buttons. Replaced `public/media/pro-preview.png` (`150,277` bytes) with a real screenshot of the dark-mode `main` hero (`http://localhost:4190/pro/index.html`).
- **Fixed 1:1 Curved Balloon Portrait Medallion:** Resolved the ~1.75× horizontal `LatheGeometry` UV stretch by separating the cream-and-rose silk envelope texture (`createBalloonTextures()`) from a dedicated 2:1 curved plaque (`buildBalloonMedallionGeometry` + `createBalloonMedallionTexture('./media/profile.webp')`) mounted flush on both front and rear faces inside the belly curve (`yCenter = -1.6`, `18.8 × 9.4`, `32` segments). Preserves Prince's natural studio portrait tones with a true 1:1 circular crop and clean editorial `PRINCE VYAS` typography.
- **Sweet-Spot Hero Camera & Clearer Atmosphere:** Adjusted balloon geometry (`BALLOON_RADIUS = 22.0`, `BALLOON_HEIGHT = 33.0`, `BALLOON_POS = [0, 40.5, -4.5]`), pulled `home` in from `z = 152` to `z = 99` (`y = 22.0`, `target = [0, 20.5, -4.0]`, `fov = 45`), pulled `arrival` from `z = 198` to `z = 122`, and reduced `FogExp2` density (`0.0052 → 0.0028`) so both the floating pink sakura island and the giant balloon read crisply with comfortable top/bottom margin. Moved the balloon's clickable pearl dot below the nameplate (`[0, 33.4, 18.2]`) so it never covers `PRINCE VYAS`.
- **Full-Screen Creative Story Overlays:** Expanded `.story-view` to full viewport with a translucent blurred dusk scrim over the live 3D island (`max-width: 1140px` centered inner layout), 2-column Projects & Certifications grids, balanced 2×2 case-study gallery grid (`align-items: start`), and full single-column stacking below `760px`.
- **Matching Web3Forms Contact Form:** Added the Web3Forms contact form (`name`, `email`, `message`, hidden `botcheck` honeypot, validation, POST to `https://api.web3forms.com/submit` reading `import.meta.env.VITE_WEB3FORMS_ACCESS_KEY`) to the Creative View Contact chapter (`src/ui/panels.js`), matching `main:src/components/Contact.jsx`.
- **Sculpted Wildlife & Landscape:** Retained `src/scene/wildlife.js` (articulated deer, fox, crane, ducks with wake rings, koi, frogs, rabbits, squirrel, birds, butterflies), volumetric pink sakura blossoms + alpha cards, dual-layer curved waterfalls with concentric foam rings, boulder pond coping, cedar viewing pier, 14,500 grass blades, and automatic rain.

## Commands executed and results

- **`main` build into `public/pro/`:** `npm install --no-audit --no-fund && npm run build` (`vite v8.0.13`, 1769 modules, built in `547ms`, `dist/pro/` `0.55 MB`).
- **`npm run check`:** **PASS** (`Sakura Isles validation passed: 16 required files, 9 projects, 10 learning milestones, 5+ waterfalls.`).
- **`npm run build`:** **PASS** (`vite v6.3.5`, 26 modules, `dist/index.html` `6.80 kB`, `dist/assets/index-BaWE-RGC.css` `14.93 kB`, `dist/assets/index-KKiIk1IP.js` `689.74 kB`, built in `1.86s`).
- **Asset check:** `36` asset references checked in `src/data/portfolio.js`, `0` missing.
- **Preview server:** Running at `http://localhost:4190/` (restarted after server restart).

## Visual QA status

- **Pass on `http://localhost:4190/` (1440×900, pre-final-polish build):** Verified `0` console errors, `0` 404s/failed network requests, and `0` broken images across:
  - `/pro/index.html` (exact dark-mode `main` hero, all 9 project images on scroll, Web3Forms contact form)
  - `#view-chooser` and `#pro-view` iframe integration with `Views` / `Creative 3D ↗` switch buttons
  - Creative 3D hero (sweet-spot framing, true 1:1 circular portrait medallion preserving natural studio colors, crisp `PRINCE VYAS` text)
  - Full-screen translucent story views (`00/06`, `02/06` 2-column grid, FarmWatch AI full case study & 4-image gallery, `06/06` Web3Forms form, `← Return to sky`)
- **Final 4 polish edits applied & rebuilt (NOT yet re-captured in browser due to `BROWSER_HUB_WINDOW_REQUIRED` after server restart):**
  1. Replaced `public/media/pro-preview.png` with the captured dark-mode `main` hero screenshot (`step_2_shot_1.png`, `150,277` bytes).
  2. Shifted the curved balloon plaque lower inside the smooth belly curve (`yCenter = -1.6`, `18.8 × 9.4`, `32` segs) to eliminate the slight top-edge step at the crown transition.
  3. Moved the balloon's clickable pearl dot below the nameplate (`[0, 33.4, 18.2]`) so it no longer overlaps `R/I` in `PRINCE VYAS`.
  4. Pulled `home` slightly back (`z = 92 → 99`, `y = 22.0`) for breathing room above the balloon crown, and switched `.story-gallery` to a balanced 2-column `align-items: start` grid.

## Notes & caveats

- **Web3Forms API key:** GitHub `main` only commits a blank `VITE_WEB3FORMS_ACCESS_KEY=` in `.env.example` (no `.env` file or secret key exists in git history or locally). To enable live email delivery in **both** views, add `VITE_WEB3FORMS_ACCESS_KEY=<your key>` to `.env` (or Vercel project env vars) and rebuild both `public/pro/` and the root app.
- **No pushes made:** `main` and all other branches remain untouched; nothing has been pushed to `origin`.
- **Dependency notice:** Earlier `npm audit` noted 1 critical vulnerability in pinned `vite@6.3.5` (unchanged in this pass).
- **Pending manual/browser check:** Re-open `http://localhost:4190/` in a Hub window or browser to visually confirm the 4 final polish edits, narrow split viewport (`600×700`), and mobile (`390×844`) framing.
