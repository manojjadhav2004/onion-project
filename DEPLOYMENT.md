# OnionWatch Deployment Guide

This guide deploys the existing React/Vite frontend and Express API together in one Render Web Service and connects the API to a MySQL-compatible managed database. It does not deploy or alter the trained model, access your local database, run migrations, or push changes to GitHub.

Read [DEPLOYMENT_AUDIT.md](./DEPLOYMENT_AUDIT.md) before deploying. It records the inspected architecture and items that need manual decisions.

In production, Express serves the Vite build from `frontend-only/dist` and handles the API on the same origin. The frontend uses `/api` for production requests, so no separate Render Static Site or cross-origin cookie configuration is needed.

## 1. Environment variables

Set backend variables in the Render Web Service's **Environment** page. Do not upload `.env` files.

| Variable | Required | Value |
| --- | --- | --- |
| `NODE_ENV` | Yes | `production` |
| `FRONTEND_URL` | Yes | Exact HTTPS origin of the browser app. Multiple comma-separated origins are supported. |
| `JWT_SECRET` | Yes | A unique, long random secret. Generate locally with `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` and paste the output into Render. |
| `DEVICE_API_SECRET` | For device ingestion | A unique random secret sent as `Authorization: Bearer <secret>` by the trusted device client. Keep it out of the frontend. |
| `PREDICTION_API_SECRET` | For prediction ingestion | A separate random secret sent as `Authorization: Bearer <secret>` by the trusted prediction worker. Keep it out of the frontend. |
| `DB_HOST` | Yes | MySQL-compatible database endpoint/host |
| `DB_PORT` | Yes | Database port supplied by the provider |
| `DB_USER` | Yes | Database username |
| `DB_PASSWORD` | Yes | Database password |
| `DB_NAME` | Yes | Existing application database/schema name |
| `DB_SSL` | No | Defaults to TLS enabled. Use `false` only for a trusted local development database. |
| `DB_SSL_REJECT_UNAUTHORIZED` | No | Defaults to `true`; keep certificate validation enabled. |
| `DB_SSL_CA` | No | Optional provider CA certificate (PEM content) if the provider requires a custom CA. |
| `ENABLE_BLYNK_POLLER` | No | Defaults to off. Set to `true` only when intentionally enabling the server-side five-second poller. |
| `BLYNK_TOKEN` | If using Blynk | Blynk device token; keep it private. |
| `BLYNK_BATCH_ID` | No | Optional batch identifier; defaults to `BATCH-001`. |
| `DATA_GOV_IN_API_KEY` | If using market data | Despite the variable name, the current backend expects the **complete provider request URL**, including its key. Store it as a secret. |
| `UPLOAD_DIR` | Local development only | Local profile-image directory. Uploads are disabled unless `NODE_ENV=development`; setting a path does not make production uploads durable. |
| `PORT` | No | Render sets this automatically; do not hardcode a production port. |

The production frontend API base is fixed to the relative path `/api`; do not set `VITE_API_BASE_URL` in Render. For local development, `frontend-only/.env.example` uses `http://localhost:8080/api`. This value is public in the built frontend and must never contain secrets.

`backend/.env.example` and `frontend-only/.env.example` are templates for local development only. Never commit actual `.env` files, API keys, database passwords, or generated database dumps.

## 2. Prepare GitHub

1. Review the local changes and ensure `backend/.env`, any other `.env`, private certificates, and SQL dumps are not staged.
2. Keep the existing repository and collaboration branch workflow. Commit and push using your normal workflow; this guide does not push changes for you.
3. Confirm the Render-connected GitHub repository contains the deployment code and the existing shared branch is the one you intend to deploy.
4. Do not commit `node_modules`, build output, or database exports.

## 3. Create a cloud MySQL-compatible database

TiDB Cloud Starter currently offers a MySQL-compatible tier with monthly free storage and Request Unit quotas. The quotas and availability can change; check the current [TiDB Cloud Starter plan documentation](https://docs.pingcap.com/tidbcloud/select-cluster-tier/?plan=starter&compatibility=mysql) before relying on its free allowance.

1. Create a **MySQL-compatible TiDB Cloud Starter** instance (or another managed MySQL 8-compatible provider).
2. Create/select the application database and a dedicated database user with only the permissions the app needs.
3. Enable the provider's secure/public connection method and note the host, port, user, database name, and TLS/CA requirements.
4. Configure Render's outbound access as required by the provider. Do not make a database publicly writable or disable authentication to work around network errors.
5. Add those values to the Render backend environment variables. Keep `DB_SSL_REJECT_UNAUTHORIZED=true`; configure `DB_SSL_CA` if the provider supplies a custom CA.
6. Monitor free quotas and usage. TiDB documents that reaching the free MySQL-compatible quota can restrict new connections or throttle existing workloads.

The repository does not contain the application's full SQL schema. It does include [`backend/migrations/001_create_auth_sessions.sql`](./backend/migrations/001_create_auth_sessions.sql), which creates only the authentication-session revocation table and must be applied manually before authentication is used. Obtain the remaining schema from your existing database or its maintainer; do not create guessed tables. Verify that every existing table, column, index, and constraint is supported by the selected MySQL-compatible provider before importing.

## 4. Export/import an existing database (manual)

The following is a guide only; no local database has been touched. Back up the source database first. Use MySQL 8 client tools and run the commands from **Command Prompt** or another shell that supports `>` and `<` redirection. `-p` prompts for the password instead of putting it in the command.

Export from the source database to a private local file:

```text
mysqldump --host=SOURCE_HOST --port=3306 --user=SOURCE_USER -p --single-transaction --routines --triggers --skip-add-drop-table SOURCE_DATABASE > onionwatch.sql
```

Inspect the dump and test compatibility before importing it into a **new, empty cloud database**:

```text
mysql --host=CLOUD_HOST --port=CLOUD_PORT --user=CLOUD_USER -p CLOUD_DATABASE < onionwatch.sql
```

Replace the uppercase placeholders with provider values. Do not add a password directly to either command. Do not import into the original/local database or an environment that contains data you need to preserve. Keep the dump out of GitHub and delete the private copy securely after verifying the cloud import. Confirm the imported schema and row counts with the database owner before switching the application.

## 5. Deploy the complete application to Render

Create a **Web Service** in Render and connect the repository:

- **Root Directory:** leave blank (repository root). Do not set it to `backend`; the build needs access to both package directories.
- **Runtime:** Node
- **Build Command:** `npm ci --prefix backend && npm ci --prefix frontend-only && npm run build --prefix frontend-only`
- **Start Command:** `npm start --prefix backend`
- **Instance Type:** Free (for hobby/testing use)
- **Health Check Path:** `/api/health`

Add the backend environment variables from section 1 before the first deploy. Set `FRONTEND_URL` to the exact HTTPS origin Render assigns to this same service (for example, `https://onionwatch.onrender.com`). Set `NODE_ENV=production`. Render supplies `PORT`; Express binds to `0.0.0.0`. The service starts one Express process and serves the built frontend. The Blynk polling loop remains off unless `ENABLE_BLYNK_POLLER=true`.

After deployment, test:

```text
https://YOUR-SERVICE.onrender.com/api/health
```

The response should be JSON indicating that the API is running. Open `https://YOUR-SERVICE.onrender.com/` to verify the frontend. A healthy response does not prove that the database, Blynk, uploads, or ML worker is operational; inspect Render logs and test those separately.

## 6. Same-origin frontend and API

Do not create a separate Static Site. Express serves `frontend-only/dist` in production, returns the frontend app for extensionless browser routes, and responds with JSON for unknown `/api` routes or missing static assets. Frontend API calls use the relative `/api` path, and cookie-authenticated requests remain same-origin. `FRONTEND_URL` should match the Web Service origin; `http://localhost:5173` remains allowed for local development.

## 7. ML service status

The tracked Python program is `aimodel/onionAI/predict_from_blynk.py`. It is an always-running worker that loads TensorFlow/Keras, reads Blynk, and writes directly to MySQL; it is not a FastAPI/HTTP service. Render does not provide free Background Worker instances, and the repository has no pinned Python `requirements.txt` or HTTP inference entry point.

The local `model_artifacts.json` required by that script is ignored by Git and is not included in the repository. Do not retrain or change the `.keras` model to address this. Before deploying inference, the project owner must decide how to supply that non-secret preprocessing artifact, define and pin the Python runtime dependencies, choose a host that can run the worker within its free-tier limits, and validate database compatibility.

There is also a current prediction contract mismatch: the Python worker inserts predictions without `reading_id`, while the Node prediction POST route requires it; the trained risk classes include `Very High`, but the Node route accepts only `LOW`, `MEDIUM`, and `HIGH`. Validate the existing production schema and decide how to map these contracts before running the worker. Do not rely on prediction writes until this is resolved.

If running the Python worker elsewhere, it also needs the database and Blynk variables listed above. `GEMINI_API_KEY` is optional (a fallback recommendation is used without it); `GEMINI_MODEL` and `GEMINI_RECOMMENDATION_REFRESH_SECONDS` are optional tuning variables. Review TLS settings for the Python MySQL connector separately; the backend's `DB_SSL` settings do not configure that script's direct database connection.

## 8. CORS, cookies, and authentication

- Configure `FRONTEND_URL` to the exact deployed browser-app origin (scheme and hostname, no path). A comma-separated list may be used for additional allowed origins.
- The backend enables credentialed CORS and keeps `http://localhost:5173` for development.
- The JWT cookie remains `HttpOnly`, host-only, `Path=/`, `SameSite=Lax`, and `Secure` when `NODE_ENV=production`. The CSRF cookie is readable by the frontend and is signed using `JWT_SECRET`; frontend mutations send it in `X-CSRF-Token`.
- Browser mutations are checked against `FRONTEND_URL`; authenticated profile mutations also require a valid CSRF token. Login, registration, and logout require an allowed `Origin`.
- Readings and predictions require a JWT for GET requests. Their POST routes require the respective device/prediction bearer secret; the Blynk online check is not an authentication mechanism.
- Before enabling login, manually apply [`backend/migrations/001_create_auth_sessions.sql`](./backend/migrations/001_create_auth_sessions.sql) to the target database. This creates only the session-revocation table; the application does not run the migration automatically. Authentication will not work until the table exists. No database was changed as part of these code changes.
- Never put `JWT_SECRET`, database credentials, Blynk tokens, or provider keys in frontend `VITE_` variables.

## 9. Upload persistence

Profile-photo uploads are enabled only in `NODE_ENV=development` and return `503` in production. The UI explains that uploads are unavailable there; existing image references are not deleted. `UPLOAD_DIR` does not enable or persist production uploads. Durable uploads require an external storage adapter, which is not implemented.

## 10. Verification after deploy

1. Open `https://YOUR-SERVICE.onrender.com/api/health` and inspect backend logs for database connection errors.
2. Open `https://YOUR-SERVICE.onrender.com/` and use browser DevTools → Network to verify API requests stay on the same origin under `/api`, not `localhost`.
3. Test registration, login, refresh while logged in, profile read/update, and logout; confirm the browser stores/sends the secure session cookie.
4. Test authenticated readings/predictions, device status, and market data (if configured). Confirm production photo upload returns `503`; do not store uploads on Render Free's filesystem.
5. Test the Blynk poller only if intentionally enabled and the token/device/database are ready.
6. Test ML separately only after resolving the prerequisites and data-contract mismatch in section 7.
7. Local checks from the repository root (these do not start the backend or connect to a database):

```text
npm ci --prefix backend
npm ci --prefix frontend-only
npm run build --prefix frontend-only
npm run typecheck --prefix frontend-only
npm test --prefix backend
node --check backend/index.js
node --check backend/middleware/frontendHosting.js
```

Do not treat successful local builds or `/api/health` as proof that the live end-to-end application works.

## 11. Common deployment errors

| Symptom | Check |
| --- | --- |
| Browser reports CORS failure | `FRONTEND_URL` must exactly match the Web Service origin; save and redeploy the service. |
| Frontend still calls localhost | Production builds use `/api`; confirm `NODE_ENV=production`, rebuild the frontend, and redeploy the Web Service. |
| Login succeeds but session disappears | Ensure frontend requests use `credentials: 'include'`, backend CORS credentials are enabled, the correct origin is allowed, and `NODE_ENV=production`. |
| Backend exits during startup | Check missing DB/JWT variables, Node logs, and the selected start command (`npm start`). |
| DB TLS or connection errors | Check endpoint, port, network rules, CA instructions, and SSL env values. Keep certificate validation enabled unless the provider's documented setup says otherwise. |
| API returns table/column errors | The cloud database schema may be missing or incompatible. Compare it with the original database; no schema is generated by this project. |
| Uploaded image later returns 404 | The file was stored on an ephemeral filesystem or the directory changed. Use durable storage and migrate the image URL/storage configuration. |
| Predictions do not appear | The API does not load the model. Check the Python worker prerequisites and resolve the documented insert/risk-level contract mismatch. |
| First request after inactivity is slow | A free Render web service may have spun down and needs to start again. |
