# Sovereign Identity Guardian

Six tools for email, Ethereum transaction and activity risk checks, document conversion, personal data redaction and tracking link cleanup. [Download the project Q&A guide](./Sovereign-Identity-Guardian-QA.pdf).

**Hosting:** [Deploy on AWS EC2 or Vercel with Render](./DEPLOYMENT.md). Set REACT_APP_SITE_URL to the public HTTPS origin before building to generate canonical links and a sitemap. Run `npm run check:release` after the build to test public HTML, private indexing rules and the API proxy.

## Run locally

Use Node.js 22.13 or newer, npm and Python 3.11–3.13 (tested on Windows with 3.13). From the repository root:

```sh
npm run setup
npm test
npm run dev
```

Setup installs the JS packages, creates a root virtual environment and trains all three models. Development runs React on http://localhost:3000 and Express on http://localhost:5000. For a single server run `npm run build` then `npm start` and open http://127.0.0.1:5000. The default bind is loopback. The Bash deployment script builds a local bundle, not a hosted service.

## Public and member tools

The redactor and link cleaner work entirely in the browser without consuming conversion credits. Redaction is pattern-based; review results before sharing. Removing trackers does not establish that a URL is safe.

The landing page, guide and converter are public. The Recruiter demo button opens an isolated, expiring scanner session. Registration creates an account and a 24-hour session. Scans and model health require a session cookie or the bearer token from login. Sign-out revokes the session. Cookies are HttpOnly and SameSite=Lax.

POST a multipart field named `file` to `/api/convert/:format`. Inputs: TXT, DOC, DOCX, PDF, PPT, PPTX, XLS, XLSX up to 5 MB. Outputs: PDF, DOCX, TXT, PPTX, XLSX, XLS. Pick a different extension. Add `?preview=1` for JSON with a text excerpt, word count and base64 file. Conversion extracts text, not page layout, images, formulas or scanned pages. Legacy PPT text order may differ. PDF output uses a Latin font. GET `/api/convert/quota` returns remaining credits and the next expiry (milliseconds since epoch). Three successful conversions per rolling 24 hours are shared by users with the same IP. Failed requests do not count. Uploaded files are processed in memory. Usage entries store keyed digests of addresses and expire automatically.

## Try the demo

Select **Recruiter demo** for a separate 30-minute session without registration, or sign in normally. Demo sessions can run the scanners but cannot administer models or persist preferences.

- Email: compare a meeting reminder with an urgent password request containing a shortened link.
- Transaction: load the examples without a wallet. Quantities use integer wei or hexadecimal; quote large values. Wallet lookup checks the latest confirmed Ethereum mainnet block only, not pending approvals or account history.
- Activity: paste one line per event, such as `02:30 - Failed login attempt from unknown IP`. The app does not monitor a device.

| API | Input |
| --- | --- |
| GET /api/health | API availability |
| GET /api/ai-health | Attempts to load each local model |
| POST /api/scan/email | emailContent |
| POST /api/scan/transaction | transactionData object |
| POST /api/scan/auto-scan | userAddress |
| POST /api/daily-usage/scan | activityData and optional activityType |

## Models and configuration

`npm run train:ai` rebuilds local joblib artifacts under ai-models/trained. Never load untrusted joblib files. Only explicitly added samples go into ai-models/accumulated_data.json. The built-in fallback training sets have only 6 emails, 4 transactions and 16 activity examples. Scores are for demonstration, not validated probabilities. If Python fails the API identifies rule-only results.

Optional backend environment settings: PORT, HOST, FRONTEND_URL (comma-separated allowed origins), ETH_RPC_URL (mainnet), PYTHON_BIN and MODEL_ADMIN_TOKEN. Model administration requires a live session and the configured X-Model-Admin header; leave unset to disable. Accounts, sessions and usage records persist in SQLite (backend/guardian.sqlite by default).

## Hosting

Use one Linux service with Node 22.13+, npm, Python 3.11–3.13 and venv support. Serve the UI and API at the same HTTPS origin. Use a persistent disk for SQLite. Do not include local databases, .env files or real training data in a deployment.

- Full source: run `npm run setup && npm run build` at build time, then `npm start`. Set REACT_APP_SCHOOL_NAME before building for the school credit. The contact tab links to the project issue tracker.
- Prebuilt bundle: extract the archive and run `bash start.sh` in the extracted directory with FRONTEND_URL set to the actual HTTPS origin. Generate the archive after building with `node scripts/package-host.js`. The bundle includes the React build, demo models and API but no accounts.
- Configure HOST=0.0.0.0 only behind your hosting firewall, NODE_ENV=production, COOKIE_SECURE=true, FRONTEND_URL=https://your-domain.example and GUARDIAN_DB=/data/guardian.sqlite (mount a writable persistent /data volume). Set PORT as assigned by the host.
- Behind a reverse proxy, set TRUSTED_PROXY to the exact trusted proxy IP address or CIDR and configure it to overwrite forwarded client address headers. Without this, everyone may share the proxy quota. Never trust arbitrary client forwarding headers. Use /api/health for public uptime checks.

Never submit passwords, seed phrases or private data. Inputs are sent to Express. There is no verified zero-knowledge reporting, live threat feed or production assurance. No scanner signs or broadcasts transactions.
