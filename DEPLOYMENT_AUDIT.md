# OnionWatch Deployment Audit

## Scope and method

Inspected the tracked backend, frontend, and `aimodel/onionAI` sources, package manifests, environment examples, Docker/Compose files, and project README. Local `.env` files and database contents were not opened or changed. No deployment, database export, or Git push was performed.

## Findings before deployment changes

### Repository and build

- The repository contains separate `backend` and `frontend-only` projects. There is no root `package.json`, despite the README describing root Playwright scripts and a `tests` folder.
- The pre-change README also described Redis support, but the tracked backend has no Redis dependency/configuration and neither Compose file starts Redis. The tracked Dockerfiles are development-oriented and are not used by the native Render instructions.
- The frontend production build and TypeScript check pass locally. The build reports an outdated `caniuse-lite`/Browserslist data warning.
- Backend JavaScript files pass `node --check`; its dependencies are installed.
- No SQL schema, migration, or database export is tracked. Table definitions and seed data must be obtained from the existing MySQL instance or its existing owner; this audit does not infer a schema.

### Backend and API

- `backend/index.js` mounts the existing health, readings, predictions, authentication, profile, device, and market-price routes.
- The server uses `process.env.PORT || 8080`, but does not bind explicitly to `0.0.0.0`.
- The current `start` script starts two Express processes on fixed ports 5001 and 5002. It also references `concurrently` and `cross-env`, which are not listed as backend dependencies.
- CORS allows only `http://localhost:5173`, with credentials enabled. A deployed frontend origin is not currently allowed.
- The Blynk polling loop is gated by `ENABLE_BLYNK_POLLER === 'true'`; the existing two-process start script enables it for one of the processes.
- Blynk status is called by the device-status, reading, and prediction paths. Without a configured token, the device status is unavailable and sensor writes that check Blynk fail.

### Database and authentication

- `mysql2/promise` reads `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, and `DB_NAME` from the process environment; no database password is hardcoded in the backend source.
- TLS is always enabled, but `rejectUnauthorized: false` disables server-certificate validation. The connection pool logs connection errors while allowing the HTTP process to continue starting.
- Registration/login use JWTs in `httpOnly`, `SameSite=Lax` cookies; `Secure` is enabled when `NODE_ENV=production`. The JWT secret is required by the auth controller.
- Authenticated profile requests include cookies in the frontend. Other API routes are currently public and do not require cookies.
- The tracked `backend/.env.example` contains only placeholder database values. The actual `backend/.env` is ignored and is not tracked.

### Frontend

- API requests in the app use hardcoded `http://localhost:8080` URLs across `App.tsx`, `Navbar.tsx`, `useDeviceStatus.ts`, and the page components. A production build would continue requesting localhost.
- The app switches screens internally and does not use a client-side router, so it does not currently require a Render SPA rewrite rule.
- Cookie credentials are already included for login, registration, profile, and auth-session calls; these must remain intact.

### Uploads

- Profile images use Multer disk storage at `backend/uploads/profiles`, are limited to 5 MB, and are served from `/api/uploads`.
- Profile-photo URLs are saved in MySQL as backend-relative paths. Render free web-service filesystems are ephemeral, so uploaded images can disappear on restart/redeploy/spin-down.
- There is no external object-storage provider or adapter configured in the project. A configurable disk path can support a mounted persistent disk, but does not make uploads durable on Render's free filesystem.

### Machine learning

- Node.js does not load the Keras model. `aimodel/onionAI/predict_from_blynk.py` loads the `.keras` model with TensorFlow/Keras, reads model artifacts, polls Blynk, optionally requests a Gemini recommendation, and writes predictions directly to MySQL in an infinite loop.
- The tracked model file is approximately 103 KiB. `model_artifacts.json`, which the inference script requires, exists locally but is ignored by Git; it is not part of the tracked deployment source.
- No Python `requirements.txt`, FastAPI app, or HTTP inference endpoint is tracked. The Python script is a worker, not a web service, and is not wired to the Node API.
- There is a data-contract mismatch to resolve before relying on that worker: its insert omits `reading_id`, while the Node prediction POST route requires it; the trained artifact also has a `Very High` risk class while the Node route accepts only `LOW`, `MEDIUM`, and `HIGH`.
- The model and training code should remain unchanged for this deployment work. A separate deployable inference service needs an explicit runtime/dependency and API/database integration decision.

## Planned deployment changes

1. Make the backend start as one process, listen on Render's `PORT` at `0.0.0.0`, allow the configured `FRONTEND_URL` plus local development origin, and preserve the existing routes and explicitly gated poller.
2. Make MySQL TLS behavior configurable and certificate validation explicit; document the values needed for a MySQL-compatible managed database.
3. Replace all frontend localhost API bases with one `VITE_API_BASE_URL` setting while keeping the existing cookie credentials.
4. Make the local upload directory configurable without implying that Render free storage is persistent.
5. Add safe environment examples, a deployment guide, and this before-change audit. Document the missing schema/export, object storage, and inference prerequisites instead of inventing or silently replacing them.

## Baseline verification

- Frontend: `npm run build` and `npm run typecheck` pass.
- Backend: JavaScript syntax checks pass; dependencies are present.
- No live Render services or cloud database were tested.

## References

- [Render free instance limitations](https://render.com/docs/free)
- [TiDB Cloud Starter plans and MySQL-compatible quota](https://docs.pingcap.com/tidbcloud/select-cluster-tier/?plan=starter&compatibility=mysql)
