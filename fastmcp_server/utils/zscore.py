import numpy as np


def compute_zscore(prices: list[float], window: int = 20) -> dict:
    """Compute Z-score for the latest price relative to a rolling window."""
    if len(prices) < window:
        window = len(prices)

    arr = np.array(prices[-window:])
    mean = float(np.mean(arr))
    std = float(np.std(arr))

    if std == 0:
        return {"zscore": 0.0, "mean": mean, "std": std, "is_anomaly": False}

    latest = prices[-1]
    zscore = (latest - mean) / std

    return {
        "zscore": round(zscore, 4),
        "mean": round(mean, 4),
        "std": round(std, 4),
        "is_anomaly": abs(zscore) > 2.0,
    }
