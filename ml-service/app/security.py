import hmac

from fastapi import Header, Request

from app.config import load_settings
from app.errors import MLServiceError


def require_ml_key(
    request: Request,
    x_ml_key: str | None = Header(default=None, alias="X-ML-Key"),
) -> None:
    """Validate the shared X-ML-Key header using constant-time comparison."""
    settings = getattr(request.app.state, "settings", None)
    if settings is None:
        settings = load_settings()
        request.app.state.settings = settings

    expected_key: str = settings.ml_service_key
    if not x_ml_key or not hmac.compare_digest(
        x_ml_key.encode("utf-8"),
        expected_key.encode("utf-8"),
    ):
        raise MLServiceError(
            status_code=401,
            code="UNAUTHENTICATED",
            message="Invalid or missing X-ML-Key header",
        )
