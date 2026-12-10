import math
from datetime import datetime
from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator

SUPPORTED_HAZARDS: tuple[str, ...] = ("flood", "heatwave", "landslide")

HazardName = Literal["flood", "heatwave", "landslide"]
RiskLevel = Literal["Low", "Medium", "High"]


class ErrorDetail(BaseModel):
    location: str
    field: str
    message: str


class ErrorBody(BaseModel):
    code: str
    message: str
    details: list[ErrorDetail | dict[str, Any]] = Field(default_factory=list)


class ErrorResponse(BaseModel):
    error: ErrorBody


class HealthResponse(BaseModel):
    status: Literal["ok"] = "ok"
    version: str


class PredictRequest(BaseModel):
    """Prediction request contract matching API_SPEC §10."""

    model_config = ConfigDict(extra="forbid")

    regionId: str = Field(..., min_length=1)
    asOf: datetime
    features: dict[str, float]

    @field_validator("regionId")
    @classmethod
    def validate_region_id(cls, value: str) -> str:
        stripped = value.strip()
        if not stripped:
            raise ValueError("regionId must not be empty")
        return stripped

    @field_validator("features", mode="before")
    @classmethod
    def validate_features(cls, value: object) -> dict[str, float]:
        if not isinstance(value, dict) or len(value) == 0:
            raise ValueError("features must be a non-empty mapping of feature names to numbers")

        cleaned: dict[str, float] = {}
        for key, raw in value.items():
            if not isinstance(key, str) or not key.strip():
                raise ValueError("feature names must be non-empty strings")
            if isinstance(raw, bool) or not isinstance(raw, int | float):
                raise ValueError(f"feature '{key}' must be a numeric value")
            num = float(raw)
            if not math.isfinite(num):
                raise ValueError(f"feature '{key}' must be finite")
            cleaned[key] = num
        return cleaned


class PredictResponse(BaseModel):
    """Prediction response contract matching API_SPEC §10."""

    hazard: HazardName
    probability: float = Field(..., ge=0.0, le=1.0)
    level: RiskLevel
    modelVersion: str
    featureContributions: dict[str, float]
    warnings: list[str] = Field(default_factory=list)


class ModelInfo(BaseModel):
    """Metadata summary for a loaded hazard model."""

    hazard: HazardName
    modelVersion: str
    trainedAt: str | None = None
    features: list[str] = Field(default_factory=list)
    metrics: dict[str, float] = Field(default_factory=dict)
    thresholds: dict[str, float] = Field(default_factory=dict)
