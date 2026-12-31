# Build plan

[Portfolio overview](README.md) · [Content and decisions](content.md)

**Phase 10 is ready for review.** Sample content stays in place until Dev Vardhan supplies the final material.

## How to work through a phase

1. Read the section brief and check which decisions are still open. Use clearly labeled samples where content is missing.
2. Build just that section and its connection to the previous one. Keep the existing Vite, TypeScript and Three.js setup. Use HTML and CSS for readable content and controls.
3. Run `npm run dev` for visual checks. Try desktop, a narrow viewport, keyboard navigation, touch scrolling and reduced motion where relevant. Recheck the portrait and previously completed sections.
4. Run `npm run build` for the TypeScript check and production build. Use `npm run preview` to inspect the built page.
5. Record the result, remaining placeholders and any decisions in these docs. Review the section with Dev Vardhan before starting the next phase.

## Phase 0 — Existing portrait · complete

Preserve the mesh, eye tracking, drag, release and tap response. Before changing the layout, try these interactions in the demo as a baseline. The D key opens the debug controls.

| Existing code | Responsibility |
| --- | --- |
| [index.html](../index.html) and [style.css](../src/style.css) | Full-screen canvas, hint, debug UI and page styles |
| [main.ts](../src/main.ts) | Three.js scene, sizing, pointer events and animation |
| [SoftMesh.ts](../src/physics/SoftMesh.ts) | Portrait deformation |
| [avatarShader.ts](../src/shaders/avatarShader.ts) and [assets](../public/assets/) | Portrait rendering, eye textures, masks and configuration |

## Phase 1 — Hero · complete

The desktop hero uses the existing portrait with a sky-blue background, a rounded white heading, gold stars and a handwritten drag prompt. Narrow screens move the draft intro above the title. The production build passes. Touch gestures on a physical phone still need checking.

- Turn the demo into the first screen of a scrolling page. Add the sky-blue background, oversized heading behind the portrait and bottom-left [introduction](content.md). Keep the demo hint and debug panel out of the normal visitor view.
- Remove the page-wide scroll and touch restrictions in the stylesheet and restore browser zoom in the viewport tag. Limit gesture handling to the portrait interaction. Allow vertical swipes through the hero.
- Size the renderer and camera from the hero container. Keep pointer mapping and debug coordinates aligned with the canvas after scrolling and resizing. Pause unnecessary rendering while offscreen.

**Ready for review when** the heading and intro are readable, the portrait still follows and stretches correctly after resize, and visitors can scroll past it. Use temporary overflow during testing if needed. Leave the clouds for phase 2.

## Phase 2 — First cloud transition · complete

[The Three.js divider](../src/clouds.ts) was redesigned with a custom seamless marshmallow-cloud shader, overlapping the hero bottom edge so the flat chest cut stays hidden across desktop, laptop, and phone viewports. Clouds, two glossy toy propeller planes (with feathered dissolving vapor trails), and three pastel birds drift, bob, and loop continuously on their own without scroll or cursor coupling. Reduced motion holds a calm composed frame. Committed and pushed at `a30a55f`.

## Phase 3 — Achievements and experience · complete

Five fictional [sample certificates](../src/data/achievements.ts) hang from a line with wooden clips. Each has a visible Sample label. The [gallery](../src/achievements.ts) and [styles](../src/achievements.css) keep about five certificates visible on desktop.

- Tug the [rope](../src/ropeSim.ts) or a certificate to swing the sheets. A long pull frees the line. Drag near a screen edge to scroll. Once both hooks release, the [loose line](../src/looseLine.ts) joins the footer’s Matter.js world. Wind travels across the hanging sheets. Each paper swings from its clip and pushes against the shapes. Five [flexible strips](../src/paperFlex.ts) per sheet respond to local impacts and drive the folds in the paper mesh. Slack spans carry no compression. Each clip shares its position with the rope after collisions, and overlapping sheets slide past each other. Only the clothesline moves above the heading so the movable trophy stays visible. Drop the line near its original position, drag a knot back to its hook, select an empty hook or use Reattach rope.
- The [paper mesh](../src/paperSim.ts) swings about the clip and bends along strips of fixed length. Select a certificate to enlarge it. Escape closes the preview.
- Reduced motion uses native horizontal scrolling with snap points.
- Run `npm test` to check settling, reattachment, drag offsets and refresh rate independence.

- Replace sample records with approved certificate images, results, dates and optional links. Separate experience entries are still undecided.

## Phase 4 — Short cloud break · complete

The divider below the certificate controls reuses the phase 2 scene at half height. The flight directions are mirrored. The original automatic motion and reduced-motion behavior are shared by both dividers. The production build passed and the new band clears the controls in desktop and phone-width previews.

## Phase 5 — Skills · complete

The [pinboard](../src/skills.ts) defaults to Android Development. Selecting a category changes the pinned tiles and any accompanying note. A check mark identifies the current choice. The controls move above the board at 880px and below.

The [Android board](../src/data/skills.ts) shows six confirmed skills and a manually maintained Google Play release summary in index.html. The AI/ML board distinguishes current learning from tools used with substantial AI agent assistance. Web & Frontend lists tools used to build products with AI agents and describes their role in writing the code.

## Phase 6 — Clouds before projects · complete

The divider after Skills reuses the phase 2 models and automatic motion. The pink plane flies above the gold plane, the birds start in a staggered formation, and the foreground and distant clouds have new positions. Browser checks covered all three skills categories and the phone layout.

## Phase 7 — Projects · complete

[Sprout and Pocket Forecast](../src/data/projects.ts) are fictional. Their technology lists describe the sample Android concepts. Each card links to a full-size SVG screen and a [browser demo](../public/projects/demo.html) built with HTML, SVG and JavaScript. Replace the examples with real projects and links before release.

Scrolling rotates the cards while the Projects stage stays in place. Stickers dropped on the stage stay where visitors put them during card changes. Falling shapes and the loose clothesline keep their momentum as the stage moves. Dragging near the top or bottom edge scrolls across section boundaries with card snapping temporarily disabled.

## Phase 8 — Mark wall interaction · complete

The [wall](../src/wall.ts) supports a preset or custom color, pointer placement and undo. Keyboard users can move with arrow keys and place with Enter. The original local demo was retired in phase 9.

## Phase 9 — Shared mark storage · implemented

The [server](../server/wall.mjs) stores marks in SQLite and uses an anonymous cookie for ownership. See [running the mark wall](mark-wall.md) for setup, limitations and testing. Tests covered independent visitors, concurrent submissions, validation, undo isolation, stale retries and persistence on restart. Browser checks covered the count, reload and replacement. Public deployment is still pending.

## Phase 10 — Layout and animation polish · ready for review

Reviewed the full scroll sequence at desktop, tablet and phone viewport sizes, including narrow portrait and short landscape layouts. Adjusted hero spacing, flight paths, certificate previews and navigation, skills labels, project controls and the mark wall. Cloud scenes pause offscreen. Reduced motion disables idle portrait movement while keeping eye tracking and manual dragging.

## Before release

Resolve the [open decisions](content.md). If new sections are chosen, give each a separate build and review phase. Replace samples with approved content, omit empty optional fields and verify links. Check the whole scroll sequence on desktop and phone, including zoom, reduced motion, keyboard focus and portrait performance.

**Ready for release when** the production build passes, no sample claims or demo marks remain, and the shared wall works across sessions.
