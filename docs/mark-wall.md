# Running the shared mark wall

Use Node.js 24 or later. From the project root, run `npm ci` and `npm run dev` for local development with Express and SQLite, or `npm run cf:local` to test the Cloudflare Worker with local D1. Visit `/#mark-wall` on the local site.

## Cloudflare production

See [Cloudflare setup](cloudflare.md). D1 holds both marks and profile snapshots. When the wall is visible, the browser sends its last version with each poll. If the wall and the visitor's ownership are unchanged, the Worker returns HTTP 204 after an indexed lookup. A change returns a full snapshot.

## Optional Node server

Run `npm run build` and then `npm start`. The Node process serves both `dist/` and `/api/marks`. A static-only host cannot run the API.

- The default address is `127.0.0.1:3000`. Configure `HOST` and `PORT` for your hosting environment.
- Use HTTPS on the public host. Serve the frontend and API on the same origin and preserve the public host header when proxying.
- Use one Node deployment with persistent local storage. Set `WALL_DATA_DIR` to a writable persistent directory outside the published files. The default is `.wall-data/` in the working directory. Separate development and production directories to avoid sharing data. Independent disks produce independent walls.
- Keep the database and SQLite journal files private. Use SQLite-aware backups or stop the server before copying the directory.

## Visitor identity and count

An anonymous HTTP-only cookie lasts one year. The database stores its hash and enforces a unique active row for that hash. Anyone using that browser profile shares its mark. Losing the cookie loses the ability to undo the old mark. A different browser, device, private session or cleared cookie can create a new identity. Enforcing one mark per person across devices would require stronger identity verification.

The client reads the shared snapshot on entry and every four seconds while near the visible wall. Each successful write returns a fresh snapshot. The count is the number of active marks, including dots that overlap. The phase 8 samples and local demo marks are excluded.

## Checks

Run `npm test` for HTTP integration tests using a temporary SQLite database. The tests open two independent sessions, submit repeated writes, check invalid requests, reopen the database, and verify that a visitor cannot remove someone else's mark or accidentally undo a replacement with a stale request.
