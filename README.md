# ClimaCare

> **Every Season. Every Condition. Every You.**

**ClimaCare** is a climate-driven emergency risk assessment and resource allocation command center built across **726 Indian districts (35 states & UTs)** using **44 years of historical weather data (1981–2024)**.

Built for **WeMakeDevs Winter Hacks (Bharat Builds Tour · Dec 17–20, 2026)**.

---

## What It Does

1. **Command Overview** — Executive KPI ribbon (High-Risk Alerts, Peak Unique People at Risk vs. Person-Months, Peak Month, Resource Coverage, Data Coverage), offline-safe interactive **India State Risk Map**, clickable **12-month Jan–Dec seasonality timeline**, **Every Condition** event mix donut, and Top 10 priority district leaderboard.
2. **Risk Explorer & Alert Triage** — Searchable, sortable alert feed with one-click presets (*Cold Wave Winter Aid*, *October Peak Surge*, *Extreme Heat*, *Heavy Rainfall*), expandable **Z-score explanations** showing exact °C / mm deviations vs. 1981–2023 baselines, CSV export, and AWS S3 snapshot sync.
3. **Resource Allocation & What-If Simulator** — Breakdown across all 9 relief essentials (Blankets, Warm Clothing, Heating Support, Drinking Water, Cooling Support, ORS, Emergency Supplies, Shelter Support, Rain Protection), top deficit states, dispatch plan CSV export, and a **live What-If Policy Simulator** enforcing strict **single-use inventory conservation** (`Local Only` vs. `State Pooling` vs. `National Pooling`, inventory surge slider `1×–150×`, exposure assumptions, coverage presets).
4. **District Deep-Dive & 44-Year Climate Timeline** — Inspect any of the 726 districts (keyed by `(State, District)` so duplicate district names never collide across states), **compare two districts side by side**, explore the **12-month 2024 risk calendar**, and view the **1981–2024 temperature & rainfall anomaly chart** with ±2σ thresholds.

---

## Architecture

- **Backend API (`api/`):** FastAPI + Pandas + NumPy service wrapping the `src/` climate pipeline formulas (1981–2023 baselines, ±1σ/±2σ Z-score risk rules, exposure & coverage factors, single-use inventory conservation).
- **AWS Integration (`api/aws_adapter.py`):** Optional live **Amazon S3** dataset loading & snapshot export (`boto3`) with graceful local CSV fallback.
- **Frontend (`frontend/`):** React 19 + Vite + TypeScript + Tailwind CSS + Recharts + Lucide Icons, deployable to **AWS Amplify Hosting**.

---

## Quick Start (Local)

### 1. Run the FastAPI Backend
```bash
pip install -r api/requirements.txt
python3 -m uvicorn api.main:app --reload --port 8000
```
API docs available at: http://localhost:8000/docs

### 2. Run the React Frontend
```bash
cd frontend
npm ci
npm run dev
```
Open: http://localhost:5173

The frontend loads live district, climate, and allocation data from
`/api/visualization/districts`; Vite proxies this to `http://127.0.0.1:8000`
during local development. For separate/deployed frontend hosting, set
`VITE_API_BASE_URL` to the FastAPI service URL. If the API is unavailable, the
frontend explicitly labels its bundled demonstration-data fallback.

---

## AWS Setup (For Winter Hacks Demo & Deployment)

### Amazon S3 (Dataset Hosting & Snapshot Sync)
1. Create an S3 bucket (e.g., `climacare-winterhacks-2026` in `ap-south-1`).
2. Upload the CSV files from `data/` to `s3://<bucket>/climacare/data/`.
3. Export environment variables before running FastAPI:
   ```bash
   export CLIMACARE_S3_BUCKET=climacare-winterhacks-2026
   export CLIMACARE_S3_PREFIX=climacare/data
   export AWS_REGION=ap-south-1
   ```
4. The header pill in ClimaCare automatically switches from **`Local Mode · S3 Ready`** to **`AWS S3 Connected`**, and clicking **Sync Snapshot (S3)** uploads live dispatch CSVs to `s3://<bucket>/climacare/data/exports/`.

### AWS Amplify Hosting (Frontend)
Include [amplify.yml](amplify.yml) at the repository root when connecting your GitHub repository to AWS Amplify. Set `VITE_API_BASE_URL` in Amplify Environment Variables to your deployed FastAPI URL (App Runner / EC2 / Elastic Beanstalk).

---

## Data Transparency & Integrity Notes

- **633 / 726** `(District, State)` pairs match census population records; unmatched pairs are disclosed transparently in the UI rather than silently dropped.
- **Peak vs. Person-Months:** Separates peak unique district exposure (**~416.6M**) from cumulative monthly exposure (**1.76B** person-months).
- **Duplicate District Keys Fixed:** Always keys districts by `(State, District)` (18 rows across India share identical district names in different states).
- **Single-Use Inventory Conservation:** The live What-If Simulator strictly deducts allocated units from district inventory so no unit is ever double-counted across HIGH/MEDIUM rows.
