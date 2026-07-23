"""
Random Forest model for household load forecasting.

Provides:
1. A heuristic fallback using time-based rules
2. A proper scikit-learn RandomForestRegressor for when training data is available
"""

import numpy as np
import os
import joblib

from config import RF_MODEL_PATH
from data.household_model import HouseholdLoadModel


class RandomForestLoadForecaster:
    """
    Household load forecaster.

    Uses a trained RandomForestRegressor if available,
    otherwise falls back to the rule-based HouseholdLoadModel.
    """

    def __init__(self, appliances: list[dict] | None = None):
        self.model = None
        self.appliances = appliances
        self._household_model = HouseholdLoadModel(appliances)
        self._load_model()

    def _load_model(self):
        """Try to load a trained Random Forest model."""
        if os.path.exists(RF_MODEL_PATH):
            try:
                self.model = joblib.load(RF_MODEL_PATH)
            except Exception:
                self.model = None

    def predict(self, day_of_week: int, month: int) -> list[dict]:
        """
        Predict 24-hour household load profile.

        Args:
            day_of_week: 0=Monday, 6=Sunday
            month: 1=January, 12=December

        Returns:
            List of 24 hourly dicts with keys: hour, load_kw, active_appliance_ids
        """
        if self.model is not None:
            return self._predict_with_rf(day_of_week, month)
        else:
            return self._predict_heuristic(day_of_week, month)

    def _predict_heuristic(self, day_of_week: int, month: int) -> list[dict]:
        """Use rule-based household model for load prediction."""
        return self._household_model.get_24h_profile(day_of_week, month)

    def _predict_with_rf(self, day_of_week: int, month: int) -> list[dict]:
        """Use trained Random Forest model (trained with 11 features)."""
        hourly = []
        is_weekend = 1 if day_of_week >= 5 else 0
        is_ac_season = 1 if month in [1, 2, 3, 10, 11, 12] else 0
        is_ramadan = 1 if month in [3, 4] else 0
        temp_base = 28.0 + 5.0 * np.sin(np.pi * (month - 1) / 6)

        for hour in range(24):
            temp = temp_base + 4.0 * np.sin(np.pi * (hour - 5) / 18)
            features = np.array([[
                hour,
                day_of_week,
                month,
                is_weekend,
                is_ac_season,
                is_ramadan,
                round(temp, 1),
                np.sin(2 * np.pi * hour / 24),
                np.cos(2 * np.pi * hour / 24),
                np.sin(2 * np.pi * (month - 1) / 12),
                np.cos(2 * np.pi * (month - 1) / 12),
            ]])
            load_kw = float(self.model.predict(features)[0])
            hourly.append({
                "hour": hour,
                "load_kw": round(max(load_kw, 0.0), 4),
                "active_appliance_ids": [],
            })
        return hourly

    def build_model(self):
        """Define and return a RandomForestRegressor for training."""
        try:
            from sklearn.ensemble import RandomForestRegressor
            return RandomForestRegressor(
                n_estimators=200,
                max_depth=20,
                min_samples_leaf=2,
                random_state=42,
                n_jobs=-1,
            )
        except ImportError:
            return None

    def get_training_features(self) -> list[str]:
        """Return feature names for the RF model."""
        return ["hour", "day_of_week", "month", "is_weekend", "is_ac_season", "temperature_c"]
