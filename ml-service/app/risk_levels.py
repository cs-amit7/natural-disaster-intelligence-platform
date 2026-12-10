import math

from app.schemas import RiskLevel


def map_probability_to_level(
    probability: float,
    low_threshold: float = 0.30,
    high_threshold: float = 0.60,
) -> RiskLevel:
    """Map a predicted probability in [0, 1] to Low, Medium, or High risk."""
    if isinstance(probability, bool) or not isinstance(probability, int | float):
        raise ValueError("probability must be a numeric value")

    prob = float(probability)
    if not math.isfinite(prob) or prob < 0.0 or prob > 1.0:
        raise ValueError("probability must be finite and within [0.0, 1.0]")

    if not (0.0 < low_threshold < high_threshold < 1.0):
        raise ValueError("thresholds must satisfy 0 < low_threshold < high_threshold < 1")

    if prob < low_threshold:
        return "Low"
    if prob < high_threshold:
        return "Medium"
    return "High"
