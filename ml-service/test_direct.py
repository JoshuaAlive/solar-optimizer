import sys, os, traceback

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from pipeline import PipelineOrchestrator

orch = PipelineOrchestrator()

try:
    result = orch.run(
        user_id=1, city="Lagos", latitude=6.5244, longitude=3.3792,
        panel_wattage=3000, battery_capacity_kwh=10.0,
        electricity_tariff_naira=225.0,
        appliances=[
            {"appliance_id": 1, "name": "Fridge", "power_rating_watts": 120,
             "priority_level": "critical", "is_deferrable": False},
        ],
    )
    print("OK - Solar:", result["total_solar_kwh"])
except Exception:
    traceback.print_exc()
