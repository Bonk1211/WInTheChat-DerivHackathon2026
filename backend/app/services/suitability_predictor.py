"""Suitability tier prediction service using the trained XGBoost model.

Loads the pickle model (trading_suitability_model_v2.pkl) and predicts
a user's suitability tier (Conservative, Balanced, Aggressive) from
their onboarding profile data.
"""

import os
import logging
import numpy as np
import pandas as pd
import joblib
from pathlib import Path

logger = logging.getLogger(__name__)

# --- Model loading (singleton) ---

_model_data = None

MODEL_PATH = Path(__file__).parent.parent / "ml_models" / "trading_suitability_model_v2.pkl"


def _load_model():
    """Load the model + label encoder from the pickle file (lazy singleton)."""
    global _model_data
    if _model_data is not None:
        return _model_data

    if not MODEL_PATH.exists():
        raise FileNotFoundError(f"Model file not found at {MODEL_PATH}")

    # The pickle was saved with a FunctionTransformer referencing __main__.log_transform.
    # We must inject that function into __main__ before joblib deserializes the model.
    import __main__
    def log_transform(x):
        return np.log1p(x)
    __main__.log_transform = log_transform

    logger.info("Loading suitability model from %s", MODEL_PATH)
    _model_data = joblib.load(MODEL_PATH)
    logger.info("Model loaded successfully. Keys: %s", list(_model_data.keys()))
    return _model_data


# --- Value mappings: onboarding form → training data format ---

OBJECTIVE_MAP = {
    "growth": "Long-term Growth",
    "income": "Income",
    "speculation": "Speculation",
    "hedging": "Hedging",
    # Frontend may also send these already-mapped values
    "long-term growth": "Long-term Growth",
    "balanced growth": "Balanced Growth",
    "capital preservation": "Capital Preservation",
}

RISK_MAP = {
    "low": "Low",
    "medium": "Medium",
    "high": "High",
}

HORIZON_MAP = {
    "Short (<1yr)": "<1 year",
    "short (<1yr)": "<1 year",
    "Medium (1-5yr)": "3-5 years",
    "medium (1-5yr)": "3-5 years",
    "Long (>5yr)": "5+ years",
    "long (>5yr)": "5+ years",
    # Also accept training-data values directly
    "<1 year": "<1 year",
    "1-3 years": "1-3 years",
    "3-5 years": "3-5 years",
    "5+ years": "5+ years",
}

EXPERIENCE_MIDPOINTS = {
    "0-1": 1,
    "1-3": 2,
    "3-5": 4,
    "5-10": 7,
    "10+": 15,
}

FREQUENCY_MIDPOINTS = {
    "0-5": 3,
    "6-20": 13,
    "21-50": 35,
    "50+": 57,
}

INCOME_MAP = {
    "< $25k": "<25k",
    "$25k-$50k": "25k-50k",
    "$50k-$100k": "50k-100k",
    "$100k-$200k": "100k-250k",
    "> $200k": "250k+",
    # Also accept training-data values directly
    "<25k": "<25k",
    "25k-50k": "25k-50k",
    "50k-100k": "50k-100k",
    "100k-250k": "100k-250k",
    "250k+": "250k+",
}

FUNDS_MAP = {
    "employment": "Salary",
    "savings": "Savings",
    "inheritance": "Inheritance",
    "investments": "Investments",
    "business income": "Business Income",
    "business": "Business Income",
    "other": "Other",
    # Accept training-data values directly
    "salary": "Salary",
}

EMPLOYMENT_MAP = {
    "employed": "Employed",
    "self-employed": "Self-Employed",
    "retired": "Retired",
    "student": "Student",
    "unemployed": "Unemployed",
    # Accept capitalized versions too
    "Employed": "Employed",
    "Self-Employed": "Self-Employed",
    "Retired": "Retired",
    "Student": "Student",
    "Unemployed": "Unemployed",
}

# The model's expected column order (16 features: 14 raw + 2 engineered)
MODEL_COLUMNS = [
    "annual_income_range",
    "liquid_net_worth_usd",
    "total_net_worth_usd",
    "employment_status",
    "investment_experience_years",
    "products_traded",
    "trading_frequency_per_month",
    "investment_objective",
    "risk_tolerance",
    "investment_horizon",
    "max_acceptable_loss_pct",
    "source_of_funds",
    "country",
    "state",
    "net_worth_ratio",
    "trading_intensity",
]


def _safe_float(val, default=0.0):
    """Convert a value to float safely."""
    try:
        return float(val)
    except (ValueError, TypeError):
        return default


def transform_onboarding_to_model_input(profile: dict) -> pd.DataFrame:
    """Transform onboarding profile data into the format expected by the model.

    Args:
        profile: Dict with onboarding form fields.

    Returns:
        Single-row DataFrame with all 16 features in the correct format.
    """
    # Parse numeric values
    liquid_nw = _safe_float(profile.get("liquid_net_worth_usd", 0))
    total_nw = _safe_float(profile.get("total_net_worth_usd", 0))
    max_loss = _safe_float(profile.get("max_acceptable_loss_pct", 10))

    # Map experience & frequency from ranges to midpoint integers
    exp_raw = str(profile.get("investment_experience_years", "0-1"))
    experience = EXPERIENCE_MIDPOINTS.get(exp_raw, _safe_float(exp_raw, 1))

    freq_raw = str(profile.get("trading_frequency_per_month", "0-5"))
    frequency = FREQUENCY_MIDPOINTS.get(freq_raw, _safe_float(freq_raw, 3))

    # Map categorical values
    objective = OBJECTIVE_MAP.get(
        str(profile.get("investment_objective", "")).lower(),
        "Long-term Growth"  # fallback
    )

    risk = RISK_MAP.get(
        str(profile.get("risk_tolerance", "")).lower(),
        "Medium"
    )

    horizon = HORIZON_MAP.get(
        str(profile.get("investment_horizon", "")),
        "3-5 years"
    )

    employment = EMPLOYMENT_MAP.get(
        str(profile.get("employment_status", "")),
        "Employed"
    )

    income = INCOME_MAP.get(
        str(profile.get("annual_income_range", "")),
        "50k-100k"
    )

    # Products traded: array → pipe-delimited string
    products = profile.get("products_traded", [])
    if isinstance(products, list):
        products_str = "|".join(sorted(products)) if products else "Stocks"
    else:
        products_str = str(products)

    # Source of funds
    funds_raw = str(profile.get("source_of_funds", "Salary")).lower()
    source_of_funds = FUNDS_MAP.get(funds_raw, "Salary")

    # Country & state
    country = "United States"  # Training data only has US
    state = str(profile.get("state_residence", "CA")).upper()
    if len(state) != 2:
        state = "CA"  # fallback to CA if not a 2-letter code

    # Feature engineering
    net_worth_ratio = liquid_nw / (total_nw + 1.0)
    trading_intensity = frequency * max_loss

    # Build the row
    row = {
        "annual_income_range": income,
        "liquid_net_worth_usd": liquid_nw,
        "total_net_worth_usd": total_nw,
        "employment_status": employment,
        "investment_experience_years": experience,
        "products_traded": products_str,
        "trading_frequency_per_month": frequency,
        "investment_objective": objective,
        "risk_tolerance": risk,
        "investment_horizon": horizon,
        "max_acceptable_loss_pct": max_loss,
        "source_of_funds": source_of_funds,
        "country": country,
        "state": state,
        "net_worth_ratio": net_worth_ratio,
        "trading_intensity": trading_intensity,
    }

    return pd.DataFrame([row], columns=MODEL_COLUMNS)


def predict_suitability(profile: dict) -> dict:
    """Predict a user's trading suitability tier from their onboarding profile.

    Args:
        profile: Dict with onboarding form fields.

    Returns:
        Dict with 'suitability_tier' (str) and 'confidence' (dict of tier → probability).
    """
    data = _load_model()
    model = data["model"]
    le = data["label_encoder"]

    # Transform the input
    input_df = transform_onboarding_to_model_input(profile)
    logger.info("Model input:\n%s", input_df.to_dict(orient="records")[0])

    # Predict
    prediction_encoded = model.predict(input_df)[0]
    tier = le.inverse_transform([prediction_encoded])[0]

    # Get confidence scores
    probabilities = model.predict_proba(input_df)[0]
    confidence = {
        label: round(float(prob), 4)
        for label, prob in zip(le.classes_, probabilities)
    }

    logger.info("Predicted tier: %s | Confidence: %s", tier, confidence)

    return {
        "suitability_tier": tier,
        "confidence": confidence,
    }
