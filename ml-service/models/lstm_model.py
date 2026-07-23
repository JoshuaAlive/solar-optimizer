"""
LSTM model for 24-hour solar generation forecasting.

This module provides:
1. A heuristic fallback that converts irradiance to power using panel math
2. A real LSTM model definition (TensorFlow/Keras) for when training data is available
"""

import numpy as np
import os
from typing import Optional

from config import LSTM_MODEL_PATH, PANEL_EFFICIENCY, SYSTEM_LOSSES
from utils.helpers import compute_solar_generation


class LSTMSolarForecaster:
    """
    Solar generation forecaster.

    If a trained model file exists, it loads and uses the TensorFlow LSTM.
    Otherwise, falls back to a physics-based calculation using NASA irradiance data.
    """

    def __init__(self):
        self.model = None
        self._load_model()

    def _load_model(self):
        """Try to load a trained LSTM model; silently fall back if unavailable."""
        if os.path.exists(LSTM_MODEL_PATH):
            try:
                from tensorflow.keras.models import load_model
                self.model = load_model(LSTM_MODEL_PATH)
            except Exception:
                self.model = None

    def predict(
        self,
        solar_irradiance_w_m2: list[float],
        panel_wattage: int,
        battery_capacity_kwh: float,
    ) -> list[dict]:
        """
        Predict hourly solar generation (kW) for the next 24 hours.

        Args:
            solar_irradiance_w_m2: 24-hour irradiance forecast (W/m²) from NASA
            panel_wattage: Total panel capacity in Watts
            battery_capacity_kwh: Battery capacity for state tracking

        Returns:
            List of 24 hourly dicts with keys: hour, solar_kw, irradiance_w_m2
        """
        if self.model is not None and len(solar_irradiance_w_m2) >= 168:
            return self._predict_with_lstm(solar_irradiance_w_m2, panel_wattage)
        else:
            return self._predict_heuristic(solar_irradiance_w_m2, panel_wattage)

    def _predict_heuristic(
        self, irradiance: list[float], panel_wattage: int
    ) -> list[dict]:
        """
        Heuristic: convert NASA irradiance (W/m²) to power (kW)
        using panel efficiency and area math.

        Solar generation (kW) = Irradiance (W/m²) × Panel Area (m²) × Efficiency
        """
        hourly = []
        for hour in range(24):
            irr = irradiance[hour] if hour < len(irradiance) else 0.0
            solar_kw = compute_solar_generation(irr, panel_wattage)
            hourly.append({
                "hour": hour,
                "solar_kw": round(solar_kw, 4),
                "irradiance_w_m2": round(irr, 2),
            })
        return hourly

    def _predict_with_lstm(
        self, irradiance: list[float], panel_wattage: int
    ) -> list[dict]:
        """Use trained LSTM model for prediction."""
        # Normalize, reshape, predict, then denormalize
        irr_array = np.array(irradiance[-168:])  # Last 168 hours (7 days)
        irr_norm = irr_array / 1000.0
        # Reshape to (1, 168, 1) for LSTM input
        X = irr_norm.reshape(1, 168, 1)
        pred_norm = self.model.predict(X, verbose=0)[0]  # 24 values
        pred = pred_norm * panel_wattage / 1000.0  # Scale to kW

        hourly = []
        for hour in range(24):
            hourly.append({
                "hour": hour,
                "solar_kw": round(float(pred[hour]), 4),
                "irradiance_w_m2": round(irradiance[hour] if hour < len(irradiance) else 0, 2),
            })
        return hourly

    def build_model(self, input_shape=(168, 5)):
        """
        Define and return the LSTM model architecture for training.
        Input: 7 days × 24 hours = 168 timesteps, 5 features.
        """
        try:
            from tensorflow.keras.models import Sequential
            from tensorflow.keras.layers import LSTM, Dense, Dropout

            model = Sequential([
                LSTM(128, return_sequences=True, input_shape=input_shape),
                Dropout(0.2),
                LSTM(64, return_sequences=False),
                Dropout(0.2),
                Dense(24),  # 24-hour forecast
            ])
            model.compile(optimizer="adam", loss="mae", metrics=["mae"])
            return model
        except ImportError:
            return None
