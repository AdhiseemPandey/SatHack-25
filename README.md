# Sovereign Identity Guardian

A local demonstration of three risk scanners: email, Ethereum transaction JSON and pasted activity logs. [Download the project Q&A guide](./Sovereign-Identity-Guardian-QA.pdf).

## Run locally

Use Node.js 22, npm and Python 3.11–3.13 (tested on Windows with 3.13). From the repository root:

```sh
npm run setup
npm test
npm run dev
```

Setup installs the JS packages, creates a root virtual environment and trains all three models. Development runs React on http://localhost:3000 and Express on http://localhost:5000. For a single server run `npm run build` then `npm start` and open http://127.0.0.1:5000. The default bind is loopback. The Bash deployment script builds a local bundle, not a hosted service.

## Try the demo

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

Optional backend environment settings: PORT, HOST, FRONTEND_URL (comma-separated allowed origins), ETH_RPC_URL (mainnet), PYTHON_BIN, JWT_SECRET and MODEL_ADMIN_TOKEN. Model administration requires the configured bearer token; leave unset to disable. Accounts live in memory and reset on restart. Use REACT_APP_API_URL at frontend build time for a separate API origin.

Never submit passwords, seed phrases or private data. Inputs are sent to Express. There is no verified zero-knowledge reporting, live threat feed or production assurance. No scanner signs or broadcasts transactions.
