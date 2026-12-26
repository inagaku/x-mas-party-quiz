# Postcard style: implementation plan

**Goal:** move the approved look of [scene.html](scene.html) and [mockup.html](mockup.html) into the game. **Spec:** [design.md](design.md).

**Architecture:** the drawings stay SVG strings, pure functions that also run in Node. `public/scene.js` reads them once into `Path2D` shapes and paints them on the canvas: still parts into four layers at start, moving parts every frame. Pages, `render.js`, server and rules do not change.

## Constraints

- `startScene(canvas, kind)` returns `{ cheer, setParty }`; `nextVisitor`, `snowman`, `snowmanRadius`, `colourOf`, `hatOf`, `buzzerPad`, `painting` keep their names and sizes.
- At most 30 frames a second; the TV canvas is 1920 px wide at most; phones at most 2x.
- `prefers-reduced-motion`: a still picture. Nothing in the scene knows answers or scores.
- No new dependency, no build step, no theme switch.

## Tasks

1. **Players and styles.** `public/sprites.js` from the draft; the rules of `postcard.css` go into the rules of `public/style.css` themselves; pixel frames, snow caps and stepped motion go away. Check: `npm test`.
2. **Drawings.** `public/market.js` (town, stalls, posts, wires, tram, rocket; exports `TV` and `PHONE`), `public/people.js`, `public/animals.js` (riders and the Berlin bear). Test: no drawing contains `NaN` or `undefined`, every tag is closed.
3. **Scene.** `public/scene.js`: painter, layers, snow, rocket, wheel, garlands, people, cafés, guests, fireworks, taps.
4. **Docs.** `DESIGN.md` describes the new shapes and motion; drafts that moved to `public/` leave this folder.
5. **Check in a real game:** all phases with 1, 4, 7 and 12 players; 16:9 and 16:10; phones 360x640 and 390x844; reduced motion; frame rate.

## What could bite

- Sign font not loaded yet when layers are drawn: draw again when it is.
- Older iPhones: no `roundRect`; use plain paths.
- The phone's keyboard changes the height: only a new width rebuilds the scene.
- Tab in the background for a while: time must not jump when it returns.
