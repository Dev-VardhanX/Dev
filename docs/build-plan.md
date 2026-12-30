# Build plan

[Portfolio overview](README.md) · [Content and decisions](content.md)

**Phase 8 is ready for review.** Build one phase at a time. Keep later sections out of the implementation until their turn. Each phase should leave a working page that can be reviewed independently.

## How to work through a phase

1. Read the section brief and check which decisions are still open. Use clearly labeled samples where content is missing.
2. Build just that section and its connection to the previous one. Keep the existing Vite, TypeScript and Three.js setup. Use HTML and CSS for readable content and controls.
3. Run `npm run dev` for visual checks. Try desktop, a narrow viewport, keyboard navigation, touch scrolling and reduced motion where relevant. Recheck the portrait and previously completed sections.
4. Run `npm run build` for the TypeScript check and production build. Use `npm run preview` to inspect the built page.
5. Record the result, remaining placeholders and any decisions in these docs. Review the section with Devardhan before starting the next phase.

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

Seven fictional [sample certificates](../src/data/achievements.ts) hang from a line with wooden clips. Each has a visible Sample label. The [gallery](../src/achievements.ts) and [styles](../src/achievements.css) keep about five certificates visible on desktop.

- Cards move right at 22 pixels per second and wrap offscreen. Each certificate has one keyboard stop.
- Hover or focus to pause, drag to browse, or use the previous, pause and next buttons. Select a certificate to enlarge it. Escape closes the preview.
- Reduced motion uses native horizontal scrolling with snap points.
- The production build passed. Browser checks covered desktop and phone layouts, rightward motion, manual wrapping, pause and resume, drag and the preview.
- Replace sample records with approved certificate images, results, dates and optional links. Separate experience entries are still undecided.

## Phase 4 — Short cloud break · complete

The divider below the certificate controls reuses the phase 2 scene at half height. The flight directions are mirrored. The original automatic motion and reduced-motion behavior are shared by both dividers. The production build passed and the new band clears the controls in desktop and phone-width previews.

## Phase 5 — Skills · complete

The [pinboard](../src/skills.ts) defaults to Android Development. Selecting AI/ML or Web Development changes the six pinned clay tiles. A check mark identifies the current choice. The controls move above the board at 880px and below.

The [sample skills](../src/data/skills.ts) are fictional. Replace the examples with confirmed skills and remove the sample tape when the content is approved. Icons come from Simple Icons. The production build passed. Browser checks covered category changes, keyboard selection and phone-width layout.

## Phase 6 — Clouds before projects · complete

The divider after Skills reuses the phase 2 models and automatic motion. The pink plane flies above the gold plane, the birds start in a staggered formation, and the foreground and distant clouds have new positions. Browser checks covered all three skills categories and the phone layout.

## Phase 7 — Projects · complete

[Sprout and Pocket Forecast](../src/data/projects.ts) are fictional. Their technology lists describe the sample Android concepts. Each card links to a full-size SVG screen and a [browser demo](../public/projects/demo.html) built with HTML, SVG and JavaScript. Replace the examples with real projects and links before release.

Show one project at a time. Previous and next buttons cycle through the list. All projects opens a thumbnail chooser for direct selection. The page scrolls normally at all times outside the chooser. Temporary tests with ten records verified direct selection and a single project display on desktop and phone.

## Phase 8 — Mark wall interaction · ready for review

The [demo wall](../src/wall.ts) starts with 30 fixed sample dots. Pick a preset or custom color and click or tap the board. Keyboard users can move the preview with the arrow keys and press Enter. Undo removes only the visitor’s dot. Positions use fractions of the board dimensions.

The count includes the samples and one optional local mark. The browser stores that mark under `portfolio.demo-mark.v1` when local storage is available. No data is sent to a server. Browser checks covered the 30 → 31 → 30 → 31 sequence, custom color, reload, resizing, corner placement and keyboard controls. Physical touch input remains untested.

## Phase 9 — Shared mark storage

Decide how to recognize returning visitors and what the counter represents before choosing a backend. Add persistent storage and operations to load the board, save a mark and undo the visitor’s own mark. Validate colors and positions, enforce ownership on the server and handle repeated submissions. Keep demo records separate.

**Ready for review when** two browser sessions see the same saved board after reload, neither can undo the other’s mark, and failed saves or retries leave the count accurate.

## Phase 10 — Content and release review

Resolve the [open decisions](content.md). If new sections are chosen, give each a separate build and review phase. Replace samples with approved content, omit empty optional fields and verify links. Check the whole scroll sequence on desktop and phone, including zoom, reduced motion, keyboard focus and portrait performance.

**Ready for release when** the production build passes, no sample claims or demo marks remain, and the shared wall works across sessions.
