"""
Pipeline orchestrator: ties all 4 steps together.
Called by the FastAPI /run-pipeline endpoint.
"""

from datetime import datetime
from typing import Any

from config import DEFAULT_TARIFF_NAIRA
from data.nasa_fetcher import NASAPowerFetcher
from data.household_model import HouseholdLoadModel
from models.lstm_model import LSTMSolarForecaster
from models.rf_model import RandomForestLoadForecaster
from models.dqn_agent import DQNScheduler


class PipelineOrchestrator:
    """
    Runs the complete ML pipeline:
    Step 1: Fetch NASA weather data
    Step 2: Forecast solar generation (LSTM/heuristic)
    Step 3: Forecast household load (RF/heuristic)
    Step 4: Schedule appliances (DQN/greedy)
    """

    def __init__(self):
        self.nasa_fetcher = NASAPowerFetcher()
        self.solar_forecaster = LSTMSolarForecaster()
        self.load_forecaster_ref = None  # Rebuilt per-request with user's appliances
        self.scheduler_ref = None

    def run(
        self,
        user_id: int,
        city: str,
        latitude: float,
        longitude: float,
        panel_wattage: int,
        battery_capacity_kwh: float,
        electricity_tariff_naira: float | None,
        appliances: list[dict],
        grid_outage_hours: list[int] | None = None,
    ) -> dict[str, Any]:
        """
        Execute the full 4-step pipeline.

        Args:
            user_id: User identifier (passed through)
            city: City name (for context)
            latitude: Location latitude
            longitude: Location longitude
            panel_wattage: Total solar panel capacity in Watts
            battery_capacity_kwh: Battery bank capacity in kWh
            electricity_tariff_naira: Grid tariff in ₦/kWh
            appliances: List of appliance dicts from the user's config
            grid_outage_hours: Optional list of hours with grid outage

        Returns:
            Complete pipeline result with forecasts, schedule, and savings.
        """
        tariff = electricity_tariff_naira or DEFAULT_TARIFF_NAIRA
        today = datetime.utcnow()
        day_of_week = today.weekday()
        month = today.month

        # --- Step 1: Generate solar irradiance forecast ---
        # Use the synthetic clear-sky curve which always produces a full-day profile.
        # NASA data is tried first; falls back to synthetic if unavailable or nighttime.
        irradiance = self.nasa_fetcher.get_solar_irradiance_profile(latitude, longitude)
        # If all values are near zero (nighttime / bad data), force the synthetic curve
        if max(irradiance) < 10:
            irradiance = self.nasa_fetcher._synthetic_clear_sky_curve()

        # --- Step 2: Forecast solar generation ---
        solar_forecast = self.solar_forecaster.predict(
            irradiance, panel_wattage, battery_capacity_kwh
        )

        # --- Step 3: Forecast household load ---
        load_forecaster = RandomForestLoadForecaster(appliances)
        load_forecast = load_forecaster.predict(day_of_week, month)

        # --- Step 4: Schedule appliances ---
        scheduler = DQNScheduler(appliances)
        schedule_result = scheduler.schedule(
            solar_forecast,
            load_forecast,
            panel_wattage,
            battery_capacity_kwh,
            tariff,
            grid_outage_hours,
        )

        # --- Build response ---
        response = self._build_response(
            user_id=user_id,
            city=city,
            date=today.strftime("%Y-%m-%d"),
            solar_forecast=solar_forecast,
            load_forecast=load_forecast,
            schedule_result=schedule_result,
            tariff_used=tariff,
        )

        return response

    def _build_response(
        self,
        user_id: int,
        city: str,
        date: str,
        solar_forecast: list[dict],
        load_forecast: list[dict],
        schedule_result: dict,
        tariff_used: float,
    ) -> dict[str, Any]:
        """Assemble the final pipeline response."""
        hourly_data = []
        for hour in range(24):
            solar = solar_forecast[hour] if hour < len(solar_forecast) else {"solar_kw": 0}
            load = load_forecast[hour] if hour < len(load_forecast) else {"load_kw": 0}
            state = schedule_result["hourly_state"][hour] if hour < len(schedule_result["hourly_state"]) else {}

            hourly_data.append({
                "hour": hour,
                "solar_kw": solar.get("solar_kw", 0),
                "load_kw": load.get("load_kw", 0),
                "irradiance_w_m2": solar.get("irradiance_w_m2", 0),
                "battery_pct": state.get("battery_pct", 80),
                "grid_kw": state.get("grid_kw", 0),
                "solar_used_kw": state.get("solar_used_kw", 0),
                "battery_used_kw": state.get("battery_used_kw", 0),
            })

        totals = schedule_result["totals"]

        # Convert schedule entries to match backend format
        schedule_entries = []
        for entry in schedule_result["schedule"]:
            schedule_entries.append({
                "appliance_id": entry["appliance_id"],
                "hour": entry["hour"],
                "power_source": entry["power_source"],
                "is_ai_decision": entry["is_ai_decision"],
            })

        return {
            "user_id": user_id,
            "city": city,
            "forecast_date": date,
            "total_solar_kwh": totals["total_solar_kwh"],
            "total_load_kwh": totals["total_load_kwh"],
            "total_grid_kwh": totals["total_grid_kwh"],
            "total_savings_naira": totals["total_savings_naira"],
            "tariff_naira_per_kwh": tariff_used,
            "hourly_data": hourly_data,
            "schedule": schedule_entries,
        }
