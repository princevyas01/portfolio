# Sakura Isles acceptance checklist

Use this after installing dependencies and launching the existing implementation. Record actual results. Do not mark an item as passed without testing it.

## Build and launch

- [ ] `npm install` completes without dependency or integrity errors.
- [ ] `npm run check` completes successfully.
- [ ] `npm run build` completes successfully.
- [ ] `npm run dev` launches and displays the Vite local URL.
- [ ] No fatal console errors, failed module imports or WebGL shader failures.

## Visual direction

- [ ] First view is bright, colourful and readable in daylight colours.
- [ ] Scene reads as a 3D floating Japanese garden, not a flat hero background.
- [ ] Five waterfalls, pond pools, sakura trees, bamboo and distant mountains are visible.
- [ ] Sword, torii gate, pagoda, certification kiosk and bridge are recognisable.
- [ ] `PRINCE VYAS` ground lettering is legible and sits on the island surface.
- [ ] Certification corner remains visually secondary.
- [ ] No critical content overlaps at 1440×900.

## Environment and motion

- [ ] All five waterfall curtains animate and droplets move down the falls.
- [ ] Grass sways subtly.
- [ ] Sakura petals drift downward and reset without falling forever below the island.
- [ ] Blossom trees have trunks, branches and distinct petal clusters.
- [ ] Bamboo stems sway.
- [ ] Clouds and sea move slowly.
- [ ] Birds flap and follow varied flight paths.
- [ ] Butterflies move around the garden.
- [ ] Crane, ducks and koi move around the water.
- [ ] Deer, fox, rabbits, frogs and squirrel animate.
- [ ] No animal visibly falls through the ground or clips through major structures.

## Interactions

- [ ] Sword opens Projects and responds to a click animation.
- [ ] Torii gate opens About.
- [ ] Waterfall or pond opens Journey / Experience.
- [ ] Pagoda opens Toolkit / Skills.
- [ ] Certification kiosk and corner teaser open Certifications.
- [ ] Bridge opens Contact.
- [ ] All five top navigation buttons open the correct panels.
- [ ] Panel close button, backdrop click and Escape work.
- [ ] Mouse drag orbits smoothly.
- [ ] Wheel zoom is bounded and stable.
- [ ] Keyboard controls work without scrolling the page.
- [ ] Touch drag and tap work on a mobile device / emulator.

## Sound and accessibility

- [ ] Music starts only after the visitor's explicit click.
- [ ] Music toggle fades out and resumes correctly.
- [ ] Sound-effects toggle works independently.
- [ ] No remote audio requests occur.
- [ ] Reduced-motion preference reduces or disables decorative movement.
- [ ] Controls have accessible labels and visible keyboard focus.
- [ ] Browser console shows no repeated audio errors.

## Performance and delivery

- [ ] Desktop performance is acceptable on integrated graphics.
- [ ] Mobile uses reduced pixel ratio, shadow resolution and no antialiasing.
- [ ] Resize does not stretch the scene or break the UI.
- [ ] Animation stops and disposes resources on page exit / hot reload.
- [ ] Production preview works after the build.
- [ ] Portfolio text, status claims and public links have been reviewed.
- [ ] Final ZIP contains source, documentation and dependency manifest.
