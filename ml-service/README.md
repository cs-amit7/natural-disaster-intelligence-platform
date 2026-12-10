# NDIP ML Service

FastAPI microservice providing hazard prediction endpoints, model metadata, and probability-to-risk-level mapping for the Natural Disaster Intelligence Platform.

## Setup (Windows PowerShell)

1. Create and activate the virtual environment inside `ml-service/`:

```powershell
cd ml-service
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
```

2. Create `.env` from `.env.example` and set a strong `ML_SERVICE_KEY`:

```powershell
Copy-Item .env.example .env
```

## Running the Service

```powershell
cd ml-service
.\.venv\Scripts\python.exe -m uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
```

- Public liveness check: `GET http://localhost:8000/health`
- Protected endpoints require the `X-ML-Key` header matching `ML_SERVICE_KEY`.

## Running Tests and Lint (Windows)

```powershell
cd ml-service
.\.venv\Scripts\python.exe -m ruff check .
.\.venv\Scripts\python.exe -m pytest
```
