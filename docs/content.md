# Content and decisions

[Portfolio overview](README.md) · [Build plan](build-plan.md)

Dev Vardhan will provide the final content later. Keep sample records together in a separate data file when a section needs them. Use blank optional fields or clearly visible “Sample” labels. Never present invented credentials, projects or visitor counts as real.

## Copy available now

- **Heading** — Portfolio
- **Introduction draft** — “Hi, I’m Dev Vardhan, an Android developer, and I build…”
- **Skills categories** — Android Development, Languages, AI/ML and Web Development

Keep the ellipsis in the preview until the final line is supplied.

## Live coding activity

The About cards use [Dev-VardhanX on GitHub](https://github.com/Dev-VardhanX) and [\_dev\_0 on LeetCode](https://leetcode.com/u/_dev_0/). The footer shares the GitHub link. Keep [the handles](../src/data/profiles.ts) available to both the build and the Node server.

Run `npm run build` and `npm start` with Node 24. The [profile service](../server/profiles.mjs) also runs with Vite development and preview. It fetches both public profiles on startup and every 15 minutes without credentials. Open pages check `/api/profiles/github` and `/api/profiles/leetcode` every five minutes.

GitHub supplies the public calendar and daily color levels. The total includes all contributions shown on the calendar. LeetCode supplies solved questions by difficulty and language, rank and calendar streak. A problem can count toward several languages, so the overall total comes from the difficulty breakdown. Acceptance is accepted submissions divided by all submissions.

Each source keeps its last successful response in `profiles.sqlite` under `WALL_DATA_DIR` (default `.wall-data`). Keep this directory persistent. If the public calendar markup or LeetCode query changes, check the server logs for refresh failures. After 30 minutes the affected card shows its last update time. With no saved data the card keeps its profile link and shows an availability message.

## Content to collect

| Section | Needed later | During layout work |
| --- | --- | --- |
| Achievements and experience | Certificate or event title, issuer, date, participation or result, image and optional credential link. Ask for role and dates if separate experience entries are wanted. | Use numbered sample cards with varied title lengths and blank image areas. |
| Skills | Web Development skills | Android, Languages and AI/ML are confirmed. |
| Projects | Selected projects, screenshots, descriptions, technologies, repository and live links where available | Use “Sample project 01” and “Sample project 02” with image placeholders. Leave URLs empty. |
| Contact | Resume | GitHub, LinkedIn and the public email are connected. |
| About and education | Optional bio revisions | The profile lists the B.Tech. program and both CBSE qualifications. |
| Mark wall | Final prompt and count wording | Show the shared count of active marks. |

## Decisions still open

| Decision | Working assumption for the first preview |
| --- | --- |
| How should the introduction end? | Keep the supplied fragment. |
| Where do About and education belong? | Decide whether to add About and whether education fits inside it or deserves its own section. |
| Where should contact links go? | Try a compact row below the wall once links are available. |
| Should projects appear earlier? | Keep achievements, skills, then projects. |
| Which certificates and projects should appear? | Wait for Dev Vardhan’s selection and wording. |
| How should skills and projects look? | Try clay tiles on a pinboard and one large card per project. |
| How should phones work? | Try tap-to-wobble with free vertical scrolling, controls above the skills board and stacked project cards. Review the portrait gesture on a real phone. |
| How should returning visitors be recognized? | One active mark per anonymous browser cookie. Cross-device identity would require an account or another identity mechanism. |
