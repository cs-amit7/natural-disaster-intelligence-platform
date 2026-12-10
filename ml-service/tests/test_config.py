import pytest

from app.config import Settings, load_settings


def test_load_settings_fails_without_ml_service_key(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.delenv("ML_SERVICE_KEY", raising=False)

    with pytest.raises(RuntimeError, match="ML_SERVICE_KEY"):
        load_settings(_env_file=None)


def test_load_settings_fails_on_blank_ml_service_key(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("ML_SERVICE_KEY", "   ")

    with pytest.raises(RuntimeError, match="ML_SERVICE_KEY"):
        load_settings(_env_file=None)


def test_load_settings_defaults(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("ML_SERVICE_KEY", "super-secret-key")
    monkeypatch.delenv("MODEL_DIR", raising=False)
    monkeypatch.delenv("LOG_LEVEL", raising=False)

    settings = load_settings(_env_file=None)

    assert isinstance(settings, Settings)
    assert settings.ml_service_key == "super-secret-key"
    assert str(settings.model_dir) == "models"
    assert settings.log_level == "info"
    assert settings.risk_low_threshold == 0.30
    assert settings.risk_high_threshold == 0.60
