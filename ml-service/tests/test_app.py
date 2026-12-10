import logging

import pytest
from fastapi.testclient import TestClient

from app.config import load_settings
from app.main import SERVICE_VERSION, create_app

TEST_ML_KEY = "test-ml-service-secret-key"

VALID_PREDICT_BODY = {
    "regionId": "UP-GZB",
    "asOf": "2026-12-03T06:00:00Z",
    "features": {
        "rain_1d": 12.4,
        "rain_3d": 40.1,
        "rain_7d": 88.0,
        "humidity": 82,
        "river_discharge": 310.5,
        "month": 12,
    },
}


def build_test_client() -> TestClient:
    settings = load_settings(_env_file=None, ML_SERVICE_KEY=TEST_ML_KEY)
    return TestClient(create_app(settings=settings), raise_server_exceptions=False)


def assert_standard_error(body: dict[str, object], expected_code: str) -> None:
    assert set(body.keys()) == {"error"}
    err = body["error"]
    assert isinstance(err, dict)
    assert err["code"] == expected_code
    assert isinstance(err["message"], str) and err["message"]
    assert isinstance(err["details"], list)


def test_health_is_public() -> None:
    client = build_test_client()

    response = client.get("/health")

    assert response.status_code == 200
    assert response.json() == {"status": "ok", "version": SERVICE_VERSION}


@pytest.mark.parametrize(
    ("method", "path", "json_body"),
    [
        ("GET", "/models", None),
        ("POST", "/predict/flood", VALID_PREDICT_BODY),
        ("GET", "/models/flood/importance", None),
    ],
)
def test_protected_routes_reject_missing_or_wrong_key(
    method: str,
    path: str,
    json_body: dict[str, object] | None,
) -> None:
    client = build_test_client()

    missing_res = client.request(method, path, json=json_body)
    assert missing_res.status_code == 401
    assert_standard_error(missing_res.json(), "UNAUTHENTICATED")

    wrong_res = client.request(
        method,
        path,
        headers={"X-ML-Key": "wrong-key"},
        json=json_body,
    )
    assert wrong_res.status_code == 401
    assert_standard_error(wrong_res.json(), "UNAUTHENTICATED")


def test_models_returns_empty_list_with_valid_key() -> None:
    client = build_test_client()

    response = client.get("/models", headers={"X-ML-Key": TEST_ML_KEY})

    assert response.status_code == 200
    assert response.json() == []


@pytest.mark.parametrize("hazard", ["flood", "heatwave", "landslide"])
def test_predict_and_importance_return_503_when_no_model_loaded(hazard: str) -> None:
    client = build_test_client()
    headers = {"X-ML-Key": TEST_ML_KEY}

    predict_res = client.post(
        f"/predict/{hazard}",
        headers=headers,
        json=VALID_PREDICT_BODY,
    )
    assert predict_res.status_code == 503
    assert_standard_error(predict_res.json(), "MODEL_NOT_LOADED")

    importance_res = client.get(f"/models/{hazard}/importance", headers=headers)
    assert importance_res.status_code == 503
    assert_standard_error(importance_res.json(), "MODEL_NOT_LOADED")


def test_unknown_hazard_returns_404() -> None:
    client = build_test_client()
    headers = {"X-ML-Key": TEST_ML_KEY}

    predict_res = client.post(
        "/predict/tornado",
        headers=headers,
        json=VALID_PREDICT_BODY,
    )
    assert predict_res.status_code == 404
    assert_standard_error(predict_res.json(), "NOT_FOUND")

    importance_res = client.get("/models/tornado/importance", headers=headers)
    assert importance_res.status_code == 404
    assert_standard_error(importance_res.json(), "NOT_FOUND")


@pytest.mark.parametrize(
    "bad_body",
    [
        {},
        {"regionId": "UP-GZB", "asOf": "not-a-date", "features": {"rain_1d": 1.0}},
        {"regionId": "UP-GZB", "asOf": "2026-12-03T06:00:00Z", "features": {}},
        {
            "regionId": "UP-GZB",
            "asOf": "2026-12-03T06:00:00Z",
            "features": {"rain_1d": "heavy"},
        },
        {
            "regionId": "UP-GZB",
            "asOf": "2026-12-03T06:00:00Z",
            "features": {"rain_1d": True},
        },
    ],
)
def test_invalid_predict_body_returns_422_standard_error(
    bad_body: dict[str, object],
) -> None:
    client = build_test_client()

    response = client.post(
        "/predict/flood",
        headers={"X-ML-Key": TEST_ML_KEY},
        json=bad_body,
    )

    assert response.status_code == 422
    body = response.json()
    assert_standard_error(body, "VALIDATION_ERROR")
    assert len(body["error"]["details"]) >= 1


def test_app_fails_to_start_without_ml_service_key(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setenv("ML_SERVICE_KEY", "")
    app = create_app()

    with pytest.raises(RuntimeError, match="ML_SERVICE_KEY"):
        with TestClient(app):
            pass


def test_logs_never_expose_secret_key_and_errors_omit_stack_traces(
    caplog: pytest.LogCaptureFixture,
) -> None:
    settings = load_settings(_env_file=None, ML_SERVICE_KEY=TEST_ML_KEY)
    app = create_app(settings=settings)

    @app.get("/boom")
    def boom() -> None:
        raise RuntimeError("boom secret detail")

    client = TestClient(app, raise_server_exceptions=False)
    with caplog.at_level(logging.INFO, logger="ndip_ml"):
        auth_res = client.get("/models", headers={"X-ML-Key": TEST_ML_KEY})
        err_res = client.get("/boom", headers={"X-ML-Key": TEST_ML_KEY})

    assert auth_res.status_code == 200
    assert err_res.status_code == 500
    err_body = err_res.json()
    assert_standard_error(err_body, "INTERNAL")
    assert "boom secret detail" not in err_body["error"]["message"]
    assert "Traceback" not in str(err_body)
    assert TEST_ML_KEY not in caplog.text
    assert "X-ML-Key" not in caplog.text
