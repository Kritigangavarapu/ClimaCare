# ClimaCare frontend

This React/Vite frontend reads its live district, risk, weather, and allocation
data from the WinterAid FastAPI service at `/api/visualization/districts`.

## Run locally

1. Start the API from the repository root:
   ```bash
   python3 -m uvicorn api.main:app --reload --port 8000
   ```
2. Install frontend dependencies and start Vite:
   ```bash
   cd frontend
   npm ci
   npm run dev
   ```

Vite proxies `/api` requests to `http://127.0.0.1:8000` by default. Copy
`.env.example` to `.env.local` to override the proxy or set
`VITE_API_BASE_URL` when the API is hosted separately. The app clearly labels
its bundled demo-data fallback if the API cannot be reached.
