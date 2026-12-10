import pytest

from app.risk_levels import map_probability_to_level


@pytest.mark.parametrize(
    ("probability", "expected_level"),
    [
        (0.0, "Low"),
        (0.29, "Low"),
        (0.30, "Medium"),
        (0.59, "Medium"),
        (0.60, "High"),
        (1.0, "High"),
    ],
)
def test_risk_level_boundaries_tc_h06(probability: float, expected_level: str) -> None:
    assert map_probability_to_level(probability) == expected_level


def test_risk_level_custom_thresholds() -> None:
    assert map_probability_to_level(0.39, low_threshold=0.40, high_threshold=0.75) == "Low"
    assert map_probability_to_level(0.40, low_threshold=0.40, high_threshold=0.75) == "Medium"
    assert map_probability_to_level(0.75, low_threshold=0.40, high_threshold=0.75) == "High"


@pytest.mark.parametrize("bad_prob", [-0.01, 1.01, float("nan"), float("inf")])
def test_risk_level_rejects_invalid_probability(bad_prob: float) -> None:
    with pytest.raises(ValueError):
        map_probability_to_level(bad_prob)
