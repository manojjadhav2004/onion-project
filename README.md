# OnionWatch

Smart Storage and Inventory Monitoring System Using AI

OnionWatch is a smart agricultural monitoring platform designed to track onion storage conditions in real time, detect spoilage risk, and help farmers make faster and safer storage decisions. The system combines sensor data collection, backend processing, AI-based prediction, and a user-friendly dashboard for operational monitoring.

## Features

- Real-time monitoring of storage environment conditions
- AI-powered spoilage and shelf-life prediction
- Farmer-specific authentication and protected inventory access
- Dashboard for storage health, alerts, and recommendations
- Historical data tracking for analysis and reporting
- Multi-language frontend support
- Blynk Cloud integration for live environmental sensor polling

## Tech Stack

- Frontend: React, TypeScript, Vite, Tailwind CSS
- Backend: Node.js, Express.js
- Database: MySQL
- AI Model: Python, TensorFlow/Keras
- Checks: Vite production build and TypeScript typecheck

## Deployment

See [DEPLOYMENT.md](./DEPLOYMENT.md) for Render, MySQL-compatible database, environment variable, and verification instructions. The pre-change findings are recorded in [DEPLOYMENT_AUDIT.md](./DEPLOYMENT_AUDIT.md).

## Project Structure

```text
.
├── backend/                 # Express API, auth, routes, database logic
├── frontend-only/           # React + Vite frontend
├── aimodel/onionAI/         # Keras model, training code, and Blynk polling script
├── README.md
├── DEPLOYMENT.md
└── DEPLOYMENT_AUDIT.md
```

## System Overview

The project follows a three-layer architecture:

1. Sensor and data acquisition layer
   - Reads live storage metrics such as temperature, humidity, moisture, and gas levels.
   - Blynk polling collects the current values and stores them in the backend flow.

2. Prediction and decision layer
   - The AI model analyzes the incoming conditions and estimates spoilage risk.
   - Recommendations are generated to support better storage actions.

3. User-facing monitoring layer
   - The frontend provides login, dashboard, spoilage insights, alerts, history, and profile sections.
   - Farmers can monitor their storage status and act on recommendations.

## Prerequisites

Before running the project, install:

- Node.js 18+
- npm
- Python 3.10+
- MySQL

## Setting Up the Backend

From the project root:

```bash
cd backend
npm install
```

Create a `.env` file inside the `backend/` folder with values similar to:

```env
PORT=8080
NODE_ENV=development
FRONTEND_URL=http://localhost:5173
ENABLE_BLYNK_POLLER=false
DB_HOST=localhost
DB_USER=root
DB_PASSWORD=your_password
DB_NAME=onionwatch
DB_PORT=3306
DB_SSL=false
DB_SSL_REJECT_UNAUTHORIZED=true
JWT_SECRET=replace_with_a_long_random_secret
```

You can copy `backend/.env.example` and fill in local values. Never commit `.env`.

Run the backend:

```bash
npm run dev
```

The API will be available at:

```text
http://localhost:8080/api
```

## Setting Up the Frontend

From the project root:

```bash
cd frontend-only
npm install
npm run dev
```

The frontend runs by default on:

```text
http://localhost:5173
```

## AI inference status

The tracked inference program is `aimodel/onionAI/predict_from_blynk.py`. It runs a Python polling worker that loads the `.keras` model, reads Blynk values, and writes predictions to MySQL; it is not an HTTP/FastAPI service. Its dependencies and deployment prerequisites are not fully described in a requirements file. Review [DEPLOYMENT.md](./DEPLOYMENT.md#ml-service-status) before attempting to run it in the cloud.

## Testing

The frontend package provides build, typecheck, and lint scripts:

```bash
cd frontend-only
npm ci
npm run build
npm run typecheck
npm run lint
```

The tracked repository does not currently include a root package manifest, Playwright configuration, or E2E test files. From the `backend/` directory, check backend JavaScript syntax with:

```bash
node --check index.js
```

## Default App Flow

- User registers or logs in
- Authentication validates the session
- The dashboard loads storage data and alerts
- AI prediction logic determines spoilage risk
- Recommendations are displayed for storage decisions
- Historical records can be reviewed from the history section

## Notes

- The frontend uses `VITE_API_BASE_URL`, defaulting to `http://localhost:8080/api` for local development.
- If the backend is not running, the app will not load live data correctly.
- The Blynk poller is optional and disabled unless explicitly enabled.
- Profile photos are stored on local disk by default. Hosted free-tier filesystems may be ephemeral; see the deployment guide before relying on photo persistence.

## License

This project is licensed under the ISC license.

## Project Purpose

This solution is designed for smart onion storage management and supports a practical use case in agriculture and post-harvest monitoring. It focuses on both operational visibility and predictive intelligence to reduce spoilage and help farmers manage inventory better.
