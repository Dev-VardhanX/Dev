# Deploy Dev’s portfolio

The free deployment uses one Worker named `dev-vardhan`, one D1 database named `dev-vardhan-data`, and static files from `dist/`. Only `/api/*` needs to run Worker code. The site and API share an origin. No domain purchase, paid plan or server rental is required.

## First deployment from this computer

1. Create or sign in to a [Cloudflare account](https://dash.cloudflare.com/) on Workers Free. Verify your email. In Workers & Pages, choose an available account subdomain for `workers.dev` if prompted.
2. In PowerShell, open this project with Node.js 24 or later. On a fresh checkout, run `npm ci` first.

   ```powershell
   Set-Location D:\me
   npx wrangler login
   npx wrangler d1 create dev-vardhan-data --location apac --no-update-config
   npm run deploy
   ```

3. Approve Wrangler in your browser. Run the database creation command only once. If the database already exists in your account, confirm that it belongs to this portfolio before proceeding. The pinned Wrangler version resolves the DB binding by database name. No keys belong in Git.
4. Approve the pending schema migration when prompted. The deploy command builds the site, applies pending D1 migrations, and publishes the Worker. Open the URL printed by Wrangler, typically `https://dev-vardhan.<account-subdomain>.workers.dev`.

The public wall starts empty. Local test dots stay on this computer. The production cookie belongs to one browser on one hostname. If you switch to a custom domain later, visitors on the new hostname will see the same dots but cannot undo marks placed on the old hostname.

## Automatic deployment from GitHub

In the [Worker build settings](https://developers.cloudflare.com/workers/ci-cd/builds/), connect `Dev-VardhanX/Dev` to the existing Worker and grant the Cloudflare GitHub app access to that repository. Use these production settings.

| Setting | Value |
| --- | --- |
| Worker | `dev-vardhan` |
| Production branch | `main` |
| Root | Repository root |
| Build | `npm run build` |
| Deploy | `npm run cf:deploy` |
| Node version | 24 |

The deploy identity needs permission to publish the Worker and apply D1 migrations. Keep non-production branch builds disabled unless you give them a separate database. Without Git integration, run `npm run deploy` again to publish changes.

## Verify the live site

- Open the portfolio and a copied project link in a new tab. Check that the interactive portrait, project demo and certificates load.
- Open `/api/profiles/github` and `/api/profiles/leetcode`. Check that each returns JSON with an `updatedAt` timestamp. First requests populate empty profiles. A [Cron Trigger](https://developers.cloudflare.com/workers/configuration/cron-triggers/) runs every 15 minutes UTC. Check timestamps again after a scheduled run. If a provider rejects requests, check Worker logs. The last successful snapshot stays in D1.
- Test `/#mark-wall` in two browser profiles. Place one dot, confirm it appears in both, then undo from the original profile. A direct navigation to `/api/marks` returns 403 because the site requires a wall request header.
- Monitor [Worker limits](https://developers.cloudflare.com/workers/platform/limits/) and [D1 usage](https://developers.cloudflare.com/d1/platform/pricing/) in the dashboard. An unchanged poll still uses one Worker request. Static assets are served separately.

## Local checks

Run `npm test` for the existing suite and `npm run test:cf` for the Worker with isolated local D1. Run `npm run cf:local` for a production build with a persistent local D1 database. To exercise the cron handler locally, open `/cdn-cgi/handler/scheduled?cron=*/15+*+*+*+*` on that local server. Run `npx wrangler deploy --dry-run` after building to check packaging without publishing.
