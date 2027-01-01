# Dev Vardhan’s portfolio

[Deploy to Cloudflare for free](cloudflare.md) · [Mark wall behavior](mark-wall.md)

Based on the idea draft dated 31 December 2026.

Dev Vardhan is an Android developer. The portfolio should feel like a playful trip through a blue sky. Visitors meet Dev Vardhan through an interactive portrait, scroll past clouds to explore his experience, skills and projects, then leave a colored dot on a shared whiteboard.

**Current state** — The stretchy portrait, cursor-following eyes, hero, autonomous cloud transition (Phase 2), and interactive certificate clothesline (Phase 3, with five original certificates) are implemented. The short cloud break leads into the skills pinboard. A full-height cloud divider leads to two sample projects with interactive previews. The [shared mark wall](mark-wall.md) stores one active mark per browser cookie in SQLite.

- [Build plan](build-plan.md) covers the implementation order and checks for each phase.
- [Content and decisions](content.md) tracks what Dev Vardhan will supply and which ideas are provisional.

## The scroll experience

| Section | What the visitor sees and does |
| --- | --- |
| Hero | A pink-clad portrait against sky blue, with a large “Portfolio” behind it. The eyes follow the cursor. Dragging stretches the portrait. A short introduction sits at bottom left. |
| Clouds | Fluffy clouds drift continuously on their own across the bottom edge of the portrait, with rounded toy planes and birds passing smoothly below. |
| Achievements and experience | Five certificates hang from a draggable rope. Select a sheet to enlarge it. Pull the line free and carry it anywhere on the page. The loose rope and certificates tumble onto the footer shapes and push them around. Reattach rope brings it back. |
| Short cloud break | A brief return to the same sky, planes and birds. |
| Skills | Five compact choices stay visible on the left. Selecting one changes the board on the right. |
| Clouds | Another cluster of clouds leads into the work. |
| Projects | Browse one project at a time or open All projects to choose by thumbnail and name. Each project includes a demo, screenshot and technologies. |
| Mark wall | Visitors choose any color, place a dot on a whiteboard, undo it or place it again. A count shows participation. |

## Design direction

Use the portrait as the reference for the rest of the artwork. Repeat its soft shapes, rounded edges and gentle shadows on clouds, cards and controls. Keep text crisp and give screenshots and certificates enough room to read. Motion should respond to the visitor without making them wait for content or taking control of scrolling.

Design for desktop first. Test narrow screens during each phase so the phone layout can evolve alongside the desktop version. Keep the draft order until Dev Vardhan decides whether to move projects earlier.
