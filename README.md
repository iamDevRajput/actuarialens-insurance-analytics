# ActuariaLens — Motor Insurance Portfolio & Underwriting Intelligence Platform

> **Full-stack actuarial portfolio analytics, automated DuckDB SQL data-quality pipeline, credibility scoring, and interactive underwriting rate-adequacy simulator.**

[![CI](https://github.com/iamDevRajput/actuarialens-insurance-analytics/actions/workflows/ci.yml/badge.svg)](https://github.com/iamDevRajput/actuarialens-insurance-analytics/actions/workflows/ci.yml)
![Python 3.9+](https://img.shields.io/badge/Python-3.9%2B-3776AB?logo=python&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-0.115%2B-009688?logo=fastapi&logoColor=white)
![DuckDB](https://img.shields.io/badge/DuckDB-SQL%20Warehouse-FFF000?logo=duckdb&logoColor=black)
![React 18](https://img.shields.io/badge/React-18%20TypeScript-61DAFB?logo=react&logoColor=black)
![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)

---

## Problem Statement

Motor insurance portfolios can post rapid top-line premium growth while silently eroding underwriting profitability beneath the surface. High-level premium and incurred totals mask critical segment dynamics:

- Which policy tiers and vehicle-age cohorts are driving loss ratios above break-even?
- Is adverse performance caused by **claim frequency** (frequent minor incidents) or **claim severity** (high-cost claims)?
- Are extreme loss ratios in tiny cells statistically **credible**, or just small-sample noise?
- How much rate increase or frequency intervention is needed to restore target combined ratios?

**ActuariaLens** solves this by transforming raw motor insurance records into an interactive, reproducible full-stack analytical workbench powered by an embedded **DuckDB SQL warehouse**, a **FastAPI REST engine**, and a **React + TypeScript** decision interface.

---

## What Makes This Implementation Different

This project is a ground-up full-stack engineering rebuild inspired by the domain problem in [Utulu1/Insurance-Portfolio-Analytics](https://github.com/Utulu1/Insurance-Portfolio-Analytics):

| Dimension | Original Static SQL + Power BI Repo | ActuariaLens Full-Stack Rebuild |
|---|---|---|
| **Reproducibility** | Raw dataset omitted; Windows-only `BULK INSERT` path | Deterministic 60,000-policy multi-year generator + custom CSV upload |
| **Analytical Engine** | Manual T-SQL scripts + `.pbix` binary | Automated `raw → staging → analytics` DuckDB SQL warehouse + REST API |
| **Statistical Rigor** | Unweighted segment loss ratios | Classical limited-fluctuation **Credibility Scoring ($Z \in [0, 1]$)** guarding small cells |
| **Decision Support** | Static historical tables | **Interactive Rate-Adequacy & Claims What-If Simulator** with Combined Ratio impact |
| **Data Quality** | Offline manual audit queries | Live automated **Reconciliation & Audit UI** (NA standardization, sci-notation parsing, dedupe) |
| **Quality & DevOps** | No tests or CI | `pytest` + `Vitest` + TypeScript checks + Docker Compose + GitHub Actions CI |

---

## Key Features

1. **Executive Portfolio Overview**: Tracks earned premium, incurred claims, loss ratio, earned exposure, premium per exposure, and frequency × severity across 2022–2024 with YoY growth deltas and dimensional filters.
2. **Risk & Claims Driver Matrix**: Decomposes loss ratios into a **Frequency vs. Severity bubble quadrant**, a **Vehicle Age × Business Channel (P vs. NB) heatmap**, and **Driver Age band diagnostics**.
3. **Management Action Matrix**: Automatically classifies every portfolio cell into **Review**, **Monitor**, **Maintain**, or **Grow** using loss ratio, exposure materiality, and statistical credibility—with sortable columns, drilldown drawer, and one-click CSV export.
4. **Underwriting Rate & Claims Simulator**: Adjust rate changes (`%`), claim frequency (`%`), claim severity (`%`), exposure mix (`%`), and expense ratio (`%`) per policy type to preview projected Loss Ratio, Combined Ratio, annualized underwriting profit delta, and action shifts in real time.
5. **Live DuckDB SQL Pipeline & CSV Ingestion**: Runs `01_schema_and_raw_load.sql` → `02_data_quality_audit.sql` → `03_staging_cleaning.sql` → `05_analytics_views.sql`, reporting exact anomaly counts and supporting custom UTF-8 CSV uploads with validation.

---

## Screenshots

### Executive Overview
![Executive Overview Dashboard](docs/screenshots/overview.png)

### Risk & Claims Drivers (Frequency–Severity Quadrant & Heatmap)
![Risk and Claims Drivers](docs/screenshots/risk_drivers.png)

### Management Action Matrix
![Management Action Matrix](docs/screenshots/management_actions.png)

### Underwriting Rate-Adequacy Simulator
![Rate Simulator](docs/screenshots/rate_simulator.png)

### DuckDB Data Quality & SQL Pipeline Audit
![Data Pipeline and Quality Audit](docs/screenshots/data_pipeline.png)

---

## Technology Stack

- **Backend**: Python 3.9+, FastAPI, Pydantic v2, Pydantic Settings, Uvicorn
- **Analytical Warehouse**: DuckDB (embedded columnar OLAP SQL engine) + ANSI/DuckDB SQL pipeline
- **Frontend**: React 18, TypeScript, Vite, Tailwind CSS, Recharts, Lucide Icons
- **Testing & CI**: Pytest, FastAPI TestClient, Vitest, React Testing Library, GitHub Actions
- **Containerization**: Docker, Docker Compose, Nginx reverse proxy

---

## Architecture Overview

```text
┌──────────────────────────────────────────────────────────────────────┐
│                   React 18 + TypeScript + Tailwind                   │
│  Overview │ Risk Matrix │ Action Matrix │ Rate Simulator │ SQL Audit │
└───────────────────────────────┬──────────────────────────────────────┘
                                │ REST / JSON (/api/v1)
┌───────────────────────────────▼──────────────────────────────────────┐
│                         FastAPI Backend                              │
│  Pydantic Validation │ Actuarial & Credibility Engine │ Simulator    │
└───────────────────────────────┬──────────────────────────────────────┘
                                │ DuckDB Python Driver
┌───────────────────────────────▼──────────────────────────────────────┐
│                    DuckDB Analytical Warehouse                       │
│  raw.motor_insurance_portfolio (VARCHAR ingestion + anomalies)       │
│        └─▶ 02_data_quality_audit.sql                                 │
│  staging.motor_insurance_portfolio (typed, deduplicated, NA->NULL)   │
│        └─▶ 05_analytics_views.sql                                    │
│  analytics.vw_portfolio_yearly_summary / vw_policy_type / vw_matrix  │
└──────────────────────────────────────────────────────────────────────┘
```

### Repository Structure

```text
actuarialens-insurance-analytics/
├── .github/workflows/ci.yml        # Automated backend + frontend CI pipeline
├── backend/
│   ├── app/
│   │   ├── api/routes/             # /portfolio/* and /simulator/* REST endpoints
│   │   ├── data/generator.py       # Deterministic 2022-2024 actuarial dataset generator
│   │   ├── db/warehouse.py         # Thread-safe DuckDB SQL pipeline runner
│   │   ├── schemas/portfolio.py    # Pydantic v2 request/response contracts
│   │   ├── services/               # Credibility, action rules, and repricing simulator
│   │   ├── config.py               # Environment configuration
│   │   └── main.py                 # FastAPI application entrypoint
│   ├── tests/                      # Pytest unit & integration suite
│   ├── Dockerfile
│   ├── pyproject.toml
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── api/client.ts           # Typed API client
│   │   ├── components/             # Dashboard pages & reusable UI primitives
│   │   ├── types/portfolio.ts      # TypeScript domain contracts
│   │   ├── utils/format.ts         # GBP currency, percentage, and frequency formatters
│   │   └── __tests__/              # Vitest component & utility tests
│   ├── Dockerfile
│   ├── nginx.conf
│   └── package.json
├── sql/                            # Portable DuckDB/ANSI SQL pipeline scripts (01-05)
├── docs/screenshots/               # Live rendered UI screenshots
├── .env.example
├── docker-compose.yml
└── LICENSE
```

---

## Installation & Local Setup

### Prerequisites
- Python 3.9+
- Node.js 20+ and npm

### 1. Clone & Configure Environment

```bash
git clone https://github.com/iamDevRajput/actuarialens-insurance-analytics.git
cd actuarialens-insurance-analytics
cp .env.example .env
```

### 2. Start the Backend API

```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -r backend/requirements.txt

uvicorn app.main:app --app-dir backend --reload --port 8000
```

Interactive OpenAPI documentation is available at `http://localhost:8000/docs`.

### 3. Start the Frontend Workbench

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173` in your browser.

### Optional: Run with Docker Compose

```bash
docker compose up --build
```

The production Nginx + FastAPI stack will be available at `http://localhost:8080`.

---

## Environment Variables (`.env.example`)

| Variable | Default | Description |
|---|---|---|
| `APP_NAME` | `ActuariaLens Insurance Portfolio Analytics` | Service display name |
| `APP_ENV` | `development` | Runtime environment |
| `API_V1_PREFIX` | `/api/v1` | REST API route prefix |
| `PORTFOLIO_ROW_COUNT` | `60000` | Number of deterministic policies generated on bootstrap |
| `DUCKDB_PATH` | `./data/actuarialens.duckdb` | Embedded DuckDB file location |
| `CORS_ORIGINS` | `http://localhost:5173,...` | Allowed frontend origins |
| `VITE_API_BASE_URL` | `http://localhost:8000/api/v1` | Backend API URL for frontend builds |

---

## API Documentation

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/v1/health` | Service readiness, active dataset source, and staging row count |
| `GET` | `/api/v1/portfolio/overview` | Headline KPIs, 2022–2024 trends, policy/vehicle/business breakdowns |
| `GET` | `/api/v1/portfolio/risk-matrix` | Frequency vs. severity scatter, vehicle × business heatmap, driver bands |
| `GET` | `/api/v1/portfolio/segments` | Filterable segment table with credibility scores and management actions |
| `GET` | `/api/v1/portfolio/export` | Download filtered segment analytics as CSV |
| `GET` | `/api/v1/portfolio/data-quality` | Raw-to-staging reconciliation and automated SQL check results |
| `POST` | `/api/v1/portfolio/upload` | Validate and ingest a custom CSV through the DuckDB pipeline |
| `POST` | `/api/v1/portfolio/reset` | Restore the deterministic 2022–2024 benchmark dataset |
| `POST` | `/api/v1/simulator/reprice` | Simulate rate, frequency, severity, and exposure interventions |

---

## Running Tests

```bash
# Backend unit & API integration tests
.venv/bin/pytest backend/tests

# Frontend typecheck, Vitest suite, and production build
cd frontend && npm run typecheck && npm test && npm run build
```

---

## Future Improvements

- Generalized Linear Model (GLM) Poisson-Gamma technical pricing engine for pure-premium ratemaking
- Loss development triangles (IBNR / chain-ladder reserving view)
- Geographic circulation-area choropleth risk visualization
- Scenario comparison snapshots (save & compare multiple repricing strategies side-by-side)

---

## Author & Attribution

**Dev Rajput**  
GitHub: [@iamDevRajput](https://github.com/iamDevRajput)

Based on the original insurance portfolio analytics problem domain by Anthony Utulu ([Utulu1/Insurance-Portfolio-Analytics](https://github.com/Utulu1/Insurance-Portfolio-Analytics)), rebuilt and expanded into a full-stack DuckDB + FastAPI + React/TypeScript analytical application.

Licensed under the [MIT License](LICENSE).
