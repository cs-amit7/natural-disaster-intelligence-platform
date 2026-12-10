import logging
import time
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import Depends, FastAPI, Request, Response

from app.config import Settings, load_settings
from app.errors import MLServiceError, register_exception_handlers
from app.schemas import (
    SUPPORTED_HAZARDS,
    HealthResponse,
    ModelInfo,
    PredictRequest,
    PredictResponse,
)
from app.security import require_ml_key

SERVICE_VERSION = "0.1.0"
_LOG_LEVEL_MAP = {
    "critical": logging.CRITICAL,
    "error": logging.ERROR,
    "warning": logging.WARNING,
    "info": logging.INFO,
    "debug": logging.DEBUG,
}


def _configure_logging(log_level: str) -> logging.Logger:
    level = _LOG_LEVEL_MAP.get(log_level.lower(), logging.INFO)
    logger = logging.getLogger("ndip_ml")
    logger.setLevel(level)
    if not logger.handlers:
        handler = logging.StreamHandler()
        handler.setFormatter(logging.Formatter("%(asctime)s %(levelname)s %(name)s %(message)s"))
        logger.addHandler(handler)
    return logger


def _ensure_supported_hazard(hazard: str) -> None:
    if hazard not in SUPPORTED_HAZARDS:
        raise MLServiceError(
            status_code=404,
            code="NOT_FOUND",
            message=f"Unknown hazard '{hazard}'",
        )


def create_app(settings: Settings | None = None) -> FastAPI:
    """Create and configure the FastAPI application."""

    @asynccontextmanager
    async def lifespan(app_instance: FastAPI) -> AsyncIterator[None]:
        if getattr(app_instance.state, "settings", None) is None:
            loaded = load_settings()
            app_instance.state.settings = loaded
            app_instance.state.logger = _configure_logging(loaded.log_level)
        yield

    application = FastAPI(
        title="NDIP ML Service",
        version=SERVICE_VERSION,
        lifespan=lifespan,
    )

    if settings is not None:
        application.state.settings = settings
        application.state.logger = _configure_logging(settings.log_level)
    else:
        application.state.settings = None
        application.state.logger = _configure_logging("info")

    register_exception_handlers(application)

    @application.middleware("http")
    async def log_requests(request: Request, call_next) -> Response:  # type: ignore[no-untyped-def]
        start = time.perf_counter()
        response = await call_next(request)
        duration_ms = (time.perf_counter() - start) * 1000.0
        application.state.logger.info(
            "method=%s path=%s status=%s duration_ms=%.2f",
            request.method,
            request.url.path,
            response.status_code,
            duration_ms,
        )
        return response

    @application.get("/health", response_model=HealthResponse)
    def health() -> HealthResponse:
        """Public liveness endpoint."""
        return HealthResponse(status="ok", version=SERVICE_VERSION)

    @application.get(
        "/models",
        response_model=list[ModelInfo],
        dependencies=[Depends(require_ml_key)],
    )
    def list_models() -> list[ModelInfo]:
        """Return loaded model metadata (empty until models are trained)."""
        return []

    @application.post(
        "/predict/{hazard}",
        response_model=PredictResponse,
        dependencies=[Depends(require_ml_key)],
    )
    def predict(hazard: str, _payload: PredictRequest) -> PredictResponse:
        """Predict hazard probability (returns 503 until a trained model is loaded)."""
        _ensure_supported_hazard(hazard)
        raise MLServiceError(
            status_code=503,
            code="MODEL_NOT_LOADED",
            message=f"No trained model is currently loaded for hazard '{hazard}'",
        )

    @application.get(
        "/models/{hazard}/importance",
        dependencies=[Depends(require_ml_key)],
    )
    def model_importance(hazard: str) -> dict[str, object]:
        """Return model feature importance (returns 503 until a trained model is loaded)."""
        _ensure_supported_hazard(hazard)
        raise MLServiceError(
            status_code=503,
            code="MODEL_NOT_LOADED",
            message=f"No trained model is currently loaded for hazard '{hazard}'",
        )

    return application


app = create_app()
