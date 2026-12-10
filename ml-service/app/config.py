from pathlib import Path

from pydantic import Field, ValidationError, field_validator, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

_SERVICE_ROOT = Path(__file__).resolve().parent.parent
_VALID_LOG_LEVELS = {"critical", "error", "warning", "info", "debug"}


class Settings(BaseSettings):
    """Application settings loaded from environment variables."""

    model_config = SettingsConfigDict(
        env_file=_SERVICE_ROOT / ".env",
        env_file_encoding="utf-8",
        extra="ignore",
        populate_by_name=True,
    )

    ml_service_key: str = Field(..., alias="ML_SERVICE_KEY")
    model_dir: Path = Field(default=Path("models"), alias="MODEL_DIR")
    log_level: str = Field(default="info", alias="LOG_LEVEL")
    risk_low_threshold: float = Field(default=0.30, alias="RISK_LOW_THRESHOLD")
    risk_high_threshold: float = Field(default=0.60, alias="RISK_HIGH_THRESHOLD")

    @field_validator("ml_service_key")
    @classmethod
    def validate_ml_service_key(cls, value: str) -> str:
        stripped = value.strip()
        if not stripped:
            raise ValueError("ML_SERVICE_KEY is required and must not be empty")
        return stripped

    @field_validator("log_level")
    @classmethod
    def validate_log_level(cls, value: str) -> str:
        normalized = value.strip().lower()
        if normalized not in _VALID_LOG_LEVELS:
            allowed = ", ".join(sorted(_VALID_LOG_LEVELS))
            raise ValueError(f"LOG_LEVEL must be one of: {allowed}")
        return normalized

    @model_validator(mode="after")
    def validate_thresholds(self) -> "Settings":
        if not (0.0 < self.risk_low_threshold < self.risk_high_threshold < 1.0):
            raise ValueError(
                "Thresholds must satisfy 0 < RISK_LOW_THRESHOLD < RISK_HIGH_THRESHOLD < 1"
            )
        return self


def load_settings(**overrides: object) -> Settings:
    """Load and validate ML service settings, failing fast on missing configuration."""
    try:
        return Settings(**overrides)
    except ValidationError as exc:
        missing_fields = [
            ".".join(str(part) for part in err.get("loc", ())) for err in exc.errors()
        ]
        detail = ", ".join(missing_fields) if missing_fields else str(exc)
        raise RuntimeError(
            f"ML service configuration error ({detail}): "
            "ensure ML_SERVICE_KEY is set to a non-empty value."
        ) from exc
