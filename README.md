# ClimaCare

[**Open the live demo**](https://climacare.amplify.app)

### Every Season. Every Condition. Every You.

ClimaCare is a climate-driven emergency risk assessment and humanitarian resource allocation platform designed to support disaster preparedness across **726 Indian districts in 35 states and union territories**, using **44 years of historical weather data (1981–2024)**.

Built for **WeMakeDevs Winter Hacks — Bharat Builds Tour, December 2026**.

## Problem Statement

Extreme weather events such as cold waves, heatwaves and heavy rainfall affect millions of people across India. Uneven resource availability, regional vulnerabilities and fragmented climate information make effective emergency preparedness challenging.

ClimaCare addresses these challenges by transforming historical climate, population and resource data into actionable district-level risk assessments and resource allocation insights.

## Key Features

- **All-Season Climate Intelligence:** Explore cold waves, extreme heat and heavy rainfall through an interactive seasonal interface.
- **Interactive India Risk Map:** Visualize geographical risk patterns and explore district-level information.
- **District Risk Assessment:** Identify vulnerable districts using historical weather anomalies, estimated population exposure and priority scores.
- **Resource Allocation:** Analyze resource requirements, available inventory, allocation coverage and unmet demand.
- **Impact Simulator:** Explore how changes in resource availability affect humanitarian relief coverage.
- **Custom CSV Import:** Overlay custom district data and restore the original dataset when required.
- **AWS Integration:** Secure Amazon S3 connectivity and dataset retrieval through the Python backend.
- **Offline-Safe Fallback:** Local backend datasets and a bundled frontend demonstration dataset provide resilience when cloud or API connectivity is unavailable.

## Supported Climate Events

| Climate event | Relief resources |
|---|---|
| Cold waves | Blankets, warm clothing, heating support |
| Heatwaves | Drinking water, cooling support, ORS |
| Heavy rainfall | Emergency supplies, shelter support, rain protection |

## System Architecture

```mermaid
flowchart TD
    A[Historical Weather Data 1981-2024] --> D[Climate Risk Pipeline]
    B[Population Data] --> D
    C[Resource Inventory] --> D
    D --> E[Risk Assessment]
    E --> F[Population Exposure]
    F --> G[District Prioritization]
    G --> H[Resource Allocation]
    H --> I[Processed CSV Datasets]
    I --> J[Amazon S3]
    I --> K[Local CSV Storage]
    J --> L[FastAPI Backend]
    K --> L
    L --> M[React Frontend]
    M --> N[Interactive Risk Dashboard]
    M --> O[District Explorer]
    M --> P[Impact Simulator]
```

## Methodology

1. **Historical Baseline:** Establish district-level climate baselines using weather observations from 1981–2023.
2. **Climate Anomaly Detection:** Calculate temperature and rainfall deviations using Z-scores.
3. **Risk Classification:** Identify abnormal climate conditions using statistical thresholds.
4. **Population Exposure:** Estimate the population potentially affected by identified climate events.
5. **District Prioritization:** Rank districts based on climate risk and event severity.
6. **Resource Estimation:** Calculate relief resource requirements using estimated exposure and coverage assumptions.
7. **Resource Allocation:** Evaluate inventory availability, allocation coverage and resource deficits.
8. **Visualization and Simulation:** Present results through an interactive decision-support dashboard.

## Technology Stack

| Layer | Technologies |
|---|---|
| Frontend | React, TypeScript, Vite, Tailwind CSS |
| Visualization | Recharts, interactive maps, Framer Motion |
| Backend | Python, FastAPI, Uvicorn |
| Data Processing | Pandas, NumPy |
| Cloud Storage | Amazon S3 |
| Cloud Authentication | AWS IAM |
| AWS SDK | boto3 |
| Version Control | Git, GitHub |

## AWS Integration

ClimaCare integrates Amazon S3 as a cloud dataset storage layer.

Nine CSV datasets containing approximately 114.6 MB of climate, population, risk and resource allocation data have been uploaded to Amazon S3 in the Mumbai region (`ap-south-1`).

### Verified AWS Capabilities

- Private S3 bucket configuration.
- Restricted IAM authentication.
- Successful backend-to-S3 connectivity.
- Successful direct retrieval of district priority data.
- Dynamic AWS connectivity reporting through `/api/health`.

The backend supports S3 dataset loading with local CSV fallback. End-to-end cloud data provenance and snapshot export permissions require further verification.

Lambda uses its IAM execution role for read access to S3. Keep local credentials outside version control.

## AWS deployment guide

Open [Explore India](https://climacare.amplify.app) and select a season. Choose a district to compare estimated exposure with available relief supplies. In **Impact Simulator**, change the inventory level to see how it affects unmet demand.

| Component | Production configuration |
| --- | --- |
| React and Vite | AWS Amplify builds the frontend from `main`. Set `VITE_API_BASE_URL` to the API Gateway invoke URL before building. |
| Amazon API Gateway | The HTTP API routes `GET /api/visualization/districts` and `POST /api/simulate` to Lambda. The other endpoints below are available locally. |
| FastAPI | AWS Lambda runs Python 3.12 on x86_64 in Mumbai. Mangum connects API Gateway events to the FastAPI app. |
| District data | Lambda can read private S3 objects under `CLIMACARE_S3_PREFIX` in `CLIMACARE_S3_BUCKET`. Local CSVs provide a fallback. |

### Updating the backend

1. Package the Linux x86_64 dependencies for Python 3.12 from `api/requirements.txt` with `lambda_function.py`, `api/`, `src/` and the fallback CSVs in `data/` at the ZIP root.
2. Update Lambda from the private deployment ZIP in S3. Set the handler to `lambda_function.lambda_handler`.
3. Allow the Amplify origin in API Gateway CORS for GET and POST requests with the `content-type` header. After changing the API URL, rebuild the frontend.
4. Check that the map loads district records from the API and that a simulation returns results. A demo-data warning indicates the frontend used its bundled fallback.

## Project Structure

```text
ClimaCare/
├── api/
│   ├── main.py
│   ├── aws_adapter.py
│   ├── data_service.py
│   └── requirements.txt
├── frontend/
│   ├── src/
│   ├── public/
│   └── package.json
├── data/
├── src/
│   ├── risk_logic.py
│   ├── match_population.py
│   ├── people_at_risk.py
│   ├── resource_requirement.py
│   └── resource_allocation.py
├── app.py
├── amplify.yml
├── lambda_function.py
├── .env.example
├── .gitignore
└── README.md
```

## Installation and Local Setup

### 1. Clone the repository

```bash
git clone https://github.com/Kritigangavarapu/ClimaCare.git
cd ClimaCare
```

### 2. Set up the backend

```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -r api/requirements.txt
```

Start FastAPI:

```bash
python -m uvicorn api.main:app --port 8000
```

Backend API documentation:

http://localhost:8000/docs

### 3. Set up the frontend

Open a separate terminal:

```bash
cd frontend
npm ci
npm run dev
```

Open the local URL displayed by Vite.

The frontend retrieves district data through `/api/visualization/districts`, using the Vite development proxy.

## Optional AWS Configuration

Create a `.env` file using `.env.example` as a reference.

```dotenv
CLIMACARE_S3_BUCKET=your-bucket-name
CLIMACARE_S3_PREFIX=climacare/data
AWS_REGION=ap-south-1
```

Configure authorized AWS credentials using the standard boto3 credential chain. Never commit credentials to GitHub.

Start the backend with the environment configuration:

```bash
set -a
source .env
set +a
python -m uvicorn api.main:app --port 8000
```

Verify AWS connectivity at:

http://localhost:8000/api/health

## API Endpoints

| Endpoint | Purpose |
|---|---|
| `/api/health` | Backend and AWS connectivity status |
| `/api/overview` | Climate risk and allocation overview |
| `/api/districts` | District-level records |
| `/api/districts/detail` | Detailed district information |
| `/api/visualization/districts` | Frontend-compatible district dataset |
| `/api/simulate` | Backend allocation simulation |
| `/docs` | Interactive API documentation |

## Data Transparency and Limitations

- Historical weather coverage: 1981–2024.
- District coverage: 726 districts.
- Population records matched: 633 of 726 district-state pairs.
- Districts are identified using both state and district names to avoid naming collisions.
- Population exposure represents model-based estimates rather than confirmed disaster casualties.
- Historical climate risk assessments are not real-time weather forecasts.
- Resource allocation outputs are decision-support recommendations rather than confirmed emergency dispatches.
- Missing population matches and historical administrative boundary changes may affect estimates.

## Sustainable Development Goals

ClimaCare aligns with:

- **SDG 3 — Good Health and Well-Being**
- **SDG 10 — Reduced Inequalities**
- **SDG 11 — Sustainable Cities and Communities**
- **SDG 13 — Climate Action**

## Deployment Status

The deployed frontend loaded 726 district records through API Gateway. The bundled map matched 599 of those records to district boundaries. The demo uses historical weather observations from 1981–2024.

Amazon S3 connectivity and direct dataset retrieval have been verified.

ClimaCare is deployed on AWS. AWS Amplify hosts the React frontend.

## Future Scope

- Real-time weather API integration.
- Predictive climate risk modelling.
- Automated emergency alerts.
- Live humanitarian inventory management.
- Geospatial resource dispatch optimization.
- Cloud-hosted dashboards for disaster management authorities and humanitarian organizations.

## Vision

ClimaCare aims to make climate preparedness more proactive, transparent and equitable by helping decision-makers understand who is at risk, what resources are needed and where assistance should be prioritized.

**Every Season. Every Condition. Every You.**