from fastapi import FastAPI

app = FastAPI(title="NDIP ML Service", version="0.1.0")


@app.get("/health")
def health() -> dict[str, str]:
    """Return service liveness status."""
    return {"status": "ok"}
