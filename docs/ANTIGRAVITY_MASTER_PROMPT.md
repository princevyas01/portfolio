# Antigravity execution prompt: verify and finish the existing Sakura Isles project

You are receiving an already implemented portfolio project. Your task is to install dependencies, run it, inspect the actual browser output and fix confirmed defects. Do not replace the project with a generic portfolio template. Do not remove the 3D garden or simplify it into a flat landing page.

## Project identity

Sakura Isles is Prince Vyas's bright, colourful, Japanese-garden-inspired 3D portfolio. Its visual direction is warm daylight, vivid green foliage, sakura pink, clear cyan water, pale stone, warm timber and soft cream UI. It must not become dark, cyberpunk, monochrome, blurry or generic AI-generated visual slop.

## Existing implementation

The source already includes:

- Three.js floating island and procedural terrain.
- Five animated waterfalls, water pools and droplets.
- Sakura blossoms, leafy trees, bamboo, animated grass and falling petals.
- Moving clouds, sea animation and distant mountain silhouettes.
- Flying birds, butterflies, crane, ducks, koi, deer, fox, rabbits, frogs and squirrel.
- Sword for Projects, torii gate for About, waterfall for Journey, pagoda for Toolkit, quiet kiosk for Certifications and bridge for Contact.
- PRINCE VYAS ground lettering.
- Original Web Audio ambient score. It must begin only after the user's explicit click.
- Responsive UI, navigation, information panels, music/effects controls and keyboard interactions.

## Required execution

1. Inspect the entire repository before editing.
2. Install the pinned dependencies with `npm install`.
3. Run `npm run check` and fix any real failure.
4. Run `npm run build` and fix any real failure.
5. Start `npm run dev` and inspect the site in a real browser at desktop 1440×900 and mobile 390×844.
6. Verify the first screen, garden composition, readable ground name, landmarks, panel transitions, all navigation buttons, music toggle, effects toggle and touch/mouse controls.
7. Check the browser console for WebGL shader failures, missing modules, uncaught exceptions and performance warnings.
8. Check the scene on an integrated GPU profile. If performance is poor, reduce pixel ratio, shadow-map resolution or instanced decorative counts carefully. Do not delete core environmental features or interactions.
9. Test a production preview after building.
10. Update `docs/BUILD_STATUS.md` with exact commands, results and any remaining limitations.

## Hard constraints

- Do not recreate the site from scratch.
- Do not remove the sword, sakura trees, waterfalls, animals, birds, animated grass, bamboo grove, pond life, bridge, pagoda, torii gate or ground lettering.
- Do not replace procedural music with streamed music or add external runtime APIs.
- Do not add analytics, telemetry, trackers, mandatory accounts or hosted backends.
- Do not use external image or model URLs at runtime.
- Do not invent projects, work experience, certifications, email addresses or social accounts. The portfolio source data is editable in `src/data/portfolio.js`.
- Keep certifications visually secondary.
- Preserve a bright, colourful daylight palette and fluid but restrained motion.
- Preserve the user's identity and name as Prince Vyas.

## Final report

Report only what you actually verified. Include dependency installation, `npm run check`, production build, browser QA, desktop/mobile inspection and known issues. Do not claim a check passed unless you observed it pass. Do not silently remove a feature to get a green build.
