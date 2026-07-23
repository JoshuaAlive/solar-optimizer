import httpx, json

# Test the ML engine's /run-pipeline endpoint directly
resp = httpx.post(
    "http://localhost:8000/run-pipeline",
    json={
        "user_id": 1,
        "city": "Lagos",
        "latitude": 6.5244,
        "longitude": 3.3792,
        "panel_wattage": 3000,
        "battery_capacity_kwh": 10,
        "electricity_tariff_naira": 225,
        "appliances": [
            {"appliance_id": 1, "name": "Fridge", "power_rating_watts": 120,
             "priority_level": "critical", "is_deferrable": False},
        ],
    },
    timeout=30,
)
print(f"Status: {resp.status_code}")
if resp.status_code == 200:
    data = resp.json()
    print(f"OK - Solar: {data['total_solar_kwh']} kWh")
else:
    print(f"Error: {resp.text}")
