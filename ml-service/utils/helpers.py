"""
Shared utility functions for metrics, calculations, and data helpers.
"""

import numpy as np
from datetime import datetime


def compute_solar_generation(solar_irradiance_w_m2, panel_wattage):
    """
    Convert solar irradiance (W/m²) to expected power output (kW)
    using panel wattage and system efficiency.

    Assumes 1 kW of panels occupies ~6.67 m² (typical 300W panel is ~2 m²).
    """
    from config import TOTAL_SYSTEM_EFFICIENCY

    # Typical: 1 kWp needs ~6.67 m², so panel_wattage / 1000 * 6.67 = area_m2
    panel_area_m2 = (panel_wattage / 1000.0) * 6.67
    power_kw = (solar_irradiance_w_m2 * panel_area_m2 * TOTAL_SYSTEM_EFFICIENCY) / 1000.0
    return max(0.0, round(power_kw, 4))


def compute_battery_delta(generation_kw, load_kw, battery_pct, battery_capacity_kwh, hour):
    """
    Compute the change in battery state given generation, load, and current battery level.
    Returns (new_battery_pct, grid_draw_kw, solar_used_kw, battery_used_kw).
    """
    from config import BATTERY_EFFICIENCY

    net = generation_kw - load_kw  # positive = excess, negative = deficit

    if net >= 0:
        # Excess solar: charge battery
        charge_kwh = net * BATTERY_EFFICIENCY
        max_charge_kwh = (100.0 - battery_pct) / 100.0 * battery_capacity_kwh
        actual_charge = min(charge_kwh, max_charge_kwh)
        new_pct = battery_pct + (actual_charge / battery_capacity_kwh * 100.0)
        grid_draw = 0.0
        solar_used = load_kw
        battery_used = 0.0
    else:
        deficit = abs(net)
        # First use battery to cover deficit
        available_battery_kwh = (battery_pct / 100.0) * battery_capacity_kwh
        battery_supply = min(deficit, available_battery_kwh)
        remaining = deficit - battery_supply
        new_pct = battery_pct - (battery_supply / battery_capacity_kwh * 100.0)
        grid_draw = remaining
        solar_used = generation_kw
        battery_used = battery_supply

    return round(new_pct, 1), round(grid_draw, 4), round(solar_used, 4), round(battery_used, 4)


def calculate_savings(grid_kwh, tariff_naira):
    """Calculate cost savings from avoiding grid electricity."""
    return round(grid_kwh * tariff_naira, 2)


def get_day_features(timestamp=None):
    """Generate time-based features for load forecasting."""
    if timestamp is None:
        timestamp = datetime.now()

    return {
        "hour": timestamp.hour,
        "day_of_week": timestamp.weekday(),
        "month": timestamp.month,
        "is_weekend": 1 if timestamp.weekday() >= 5 else 0,
        "is_holiday": 0,  # Simplified - could expand with Nigerian holidays
    }


def normalize(value, min_val, max_val):
    """Min-max normalize a value to [0, 1]."""
    if max_val == min_val:
        return 0.0
    return (value - min_val) / (max_val - min_val)


def denormalize(normalized, min_val, max_val):
    """Reverse min-max normalization."""
    return normalized * (max_val - min_val) + min_val
