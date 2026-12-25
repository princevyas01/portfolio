# Sakura Isles: start here

This ZIP contains the built source project, not a blank template. The 3D world, animation systems, music, UI panels, portfolio data and navigation are already implemented.

## Run it

1. Extract `Sakura-Isles-Portfolio-Antigravity.zip`.
2. Open the extracted `sakura-isles-portfolio` folder in Antigravity.
3. Open its terminal in that folder.
4. Run:

   ```powershell
   npm install
   npm run check
   npm run dev
   ```

5. Open the local URL printed by Vite, usually `http://localhost:5173`.
6. Press **ENTER THE GARDEN** to begin. The music starts only after this click because browsers block audio autoplay.

## What Antigravity should do

Use `docs/ANTIGRAVITY_MASTER_PROMPT.md` only for dependency installation, running the existing project, browser inspection and fixing confirmed defects. It explicitly tells Antigravity not to replace the experience with a template or redesign the world from scratch.

## Before publishing

Open `src/data/portfolio.js` and verify the project descriptions, certification names, years and public profile links. Add a public email address or LinkedIn URL only if you want those links displayed. No email address has been invented.

## Production build

Run:

```powershell
npm run build
npm run preview
```

The deployable production files are written to `dist/`.
