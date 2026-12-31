# Deploy Guardian

Choose one path. Use the source repository, not the prebuilt ZIP. The image trains the three demonstration models from bundled examples at build time, without copying a local database, virtual environment, accumulated training data or secrets. The database holds users, sessions, a signing salt and conversion counts. Run **one API instance** per persistent volume. Neither setup needs a paid AI provider.

## AWS: single EC2 instance

1. Launch a Linux EC2 instance with a persistent encrypted EBS volume, Docker Engine and the Compose plugin. Allow inbound TCP 80 and 443; restrict administration to your own network or use Session Manager. Keep 5000 private. Point the chosen DNS name at the instance's stable public address. Ensure any AAAA record also reaches this machine.
2. Check out this repository on the instance. At its root create a local `.env` with `DOMAIN=your.real.hostname` (no scheme or path) and optionally `SCHOOL_NAME=Your School`. Replace the hostname with your DNS name. The site origin is compiled into the public HTML.
3. From the repository root:

```sh
docker compose config --quiet
docker compose up -d --build
docker compose ps
docker compose logs --tail=60 guardian caddy
```

Caddy handles HTTPS and forwards client addresses. The application trusts one hop only because the app port is internal. Keep Docker's data directory on persistent storage. The named volumes hold SQLite and TLS state. Enable encrypted backups, use SQLite-aware backups or stop writes during a snapshot, and verify restoration. Check the volume's delete-on-termination setting before replacing the instance. Do not use `down -v` for ordinary restarts. To update, check out the new revision and rerun `docker compose up -d --build`. To roll back, rebuild the last good revision and keep its compatible database.

## Vercel frontend + Render API

1. Decide the production frontend origin (e.g. the Vercel project domain or a custom domain), with HTTPS and no trailing slash. Create a Render Blueprint from the repository using [render.yaml](./render.yaml). It uses a **paid** web instance and persistent disk. Review provider costs before creating resources. Enter that frontend origin as `FRONTEND_URL`. Keep the generated `GUARDIAN_PROXY_SECRET` private.
2. Verify the Render HTTPS URL at `/api/health` returns OK. Other direct API requests should return 403. Copy the generated secret from the service environment into the matching **server-side** Vercel variable. Do not put it in source code or prefix it with REACT_APP_.
3. Import the same repository into Vercel. Set Root Directory to **frontend**, use Node 22.x or newer and keep the project's build and install commands. Configure these production variables:

| Variable | Value |
| --- | --- |
| RENDER_API_ORIGIN | Render service origin, HTTPS, no trailing slash or /api |
| GUARDIAN_PROXY_SECRET | Same private value as Render; use only with trusted deployments |
| REACT_APP_SITE_URL | Public HTTPS frontend origin, matching FRONTEND_URL |
| REACT_APP_SCHOOL_NAME | Optional public school credit |
| GENERATE_SOURCEMAP | false |

Leave `REACT_APP_API_URL` unset. Deploy, then update Render's allowed origin if Vercel assigned a different hostname. Rebuild after changing the site URL. Use separate credentials and services for previews; never expose production secrets to untrusted branches. Configure both sides together when rotating the proxy secret.

Vercel routing middleware rewrites only API and guide requests. The browser receives first-party session cookies. The API accepts the client address from the authenticated proxy for per-network limits, not arbitrary forwarding headers. Do not expose the backend as an alternative browser endpoint. Avoid adding a CDN cache for API traffic.

## Verify before sharing

- Locally run `npm run setup`, `npm test`, `npm run build`, then `npm run check:release`. Export `REACT_APP_SITE_URL` before both build and checks to verify the expected production canonical links and sitemap. The release workflow also tests both image builds on Linux.
- On the public site check `/api/health`, then use Recruiter demo, reload a scanner, try an example, and sign out. Confirm direct scanner access now requires login. Try a sample conversion and download, then verify the quota survives a restart. Visit the project guide.
- Check `/robots.txt` and `/sitemap.xml` on the frontend. The four public pages should have the production hostname. Inspect page source without JavaScript, test a missing URL for HTTP 404 and submit the sitemap in the search engine's webmaster console after verifying domain ownership.
- Without a configured origin, local builds deliberately omit absolute canonical and sitemap URLs rather than advertising a placeholder. Vercel can fall back to VERCEL_PROJECT_PRODUCTION_URL. Keep the production hostname consistent.
- The models use tiny training sets, not validated predictions. Keep model administration disabled in the immutable image. Monitor memory under concurrent scans, errors and disk usage. Do not store secrets in build arguments or public frontend variables.

Provider references: [EC2/EBS persistence](https://docs.aws.amazon.com/ebs/latest/userguide/ebs-volumes.html), [Render Blueprints](https://render.com/docs/blueprint-spec), [Vercel routing middleware](https://vercel.com/docs/routing-middleware).
