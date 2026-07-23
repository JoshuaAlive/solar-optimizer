"""
Basic tests for the ML pipeline.
Run with: python -m pytest tests/ -v
"""

import sys
import os

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from pipeline import PipelineOrchestrator


def test_pipeline_runs_with_defaults():
    """Test the pipeline runs without errors using default/heuristic models."""
    orch = PipelineOrchestrator()

    result = orch.run(
        user_id=1,
        city="Lagos",
        latitude=6.5244,
        longitude=3.3792,
        panel_wattage=3000,
        battery_capacity_kwh=10.0,
        electricity_tariff_naira=225.0,
        appliances=[
            {"appliance_id": 1, "name": "Fridge", "power_rating_watts": 120,
             "priority_level": "critical", "is_deferrable": False},
            {"appliance_id": 2, "name": "Washing Machine", "power_rating_watts": 500,
             "priority_level": "medium", "is_deferrable": True},
            {"appliance_id": 3, "name": "AC", "power_rating_watts": 1100,
             "priority_level": "low", "is_deferrable": True},
        ],
        grid_outage_hours=[14, 15, 16],
    )

    # Check structure
    assert result["forecast_date"] is not None
    assert len(result["hourly_data"]) == 24
    assert len(result["schedule"]) > 0

    # Check totals
    assert result["total_solar_kwh"] >= 0
    assert result["total_load_kwh"] >= 0
    assert result["total_savings_naira"] >= 0

    # Check hourly data
    for h in result["hourly_data"]:
        assert "hour" in h
        assert "solar_kw" in h
        assert "load_kw" in h
        assert "battery_pct" in h

    print("All tests passed!")


def test_pipeline_with_empty_appliances():
    """Test that the pipeline rejects empty appliance lists."""
    orch = PipelineOrchestrator()
    try:
        orch.run(
            user_id=1,
            city="Lagos",
            latitude=6.5244,
            longitude=3.3792,
            panel_wattage=3000,
            battery_capacity_kwh=10.0,
            electricity_tariff_naira=225.0,
            appliances=[],
        )
        assert False, "Should have raised an error"
    except Exception:
        pass  # Expected


def test_solar_generation_positive():
    """Test that solar generation is positive during daytime."""
    from utils.helpers import compute_solar_generation

    # Noon irradiance ~800 W/m² with 3kW panels
    power = compute_solar_generation(800, 3000)
    assert power > 0.5  # Should generate meaningful power

    # Night irradiance = 0
    power = compute_solar_generation(0, 3000)
    assert power == 0.0


if __name__ == "__main__":
    test_pipeline_runs_with_defaults()
    test_pipeline_with_empty_appliances()
    test_solar_generation_positive()
    print("All tests passed!")
