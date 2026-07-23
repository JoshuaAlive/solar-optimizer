"""
FastAPI entry point for the Solar Optimizer ML engine.
Runs on port 8000 and provides a single /run-pipeline endpoint.
"""

from fastapi import FastAPI, HTTPException
from pydantic import BaseModel
from typing import Optional

from pipeline import PipelineOrchestrator

app = FastAPI(
    title="Solar Optimizer ML Engine",
    description="Machine Learning pipeline for household solar energy optimization",
    version="1.0.0",
)

# Global orchestrator instance (reused across requests)
orchestrator = PipelineOrchestrator()


# --- Request / Response Models ---

class ApplianceRequest(BaseModel):
    appliance_id: int
    name: str
    power_rating_watts: int
    priority_level: str
    is_deferrable: bool


class PipelineRequest(BaseModel):
    user_id: int
    city: str
    latitude: float
    longitude: float
    panel_wattage: int
    battery_capacity_kwh: float
    electricity_tariff_naira: Optional[float] = None
    appliances: list[ApplianceRequest]
    grid_outage_hours: Optional[list[int]] = None


class ScheduleEntry(BaseModel):
    appliance_id: int
    hour: int
    power_source: str
    is_ai_decision: bool


class HourlyData(BaseModel):
    hour: int
    solar_kw: float
    load_kw: float
    irradiance_w_m2: float
    battery_pct: float
    grid_kw: float
    solar_used_kw: float
    battery_used_kw: float


class PipelineResponse(BaseModel):
    user_id: int
    city: str
    forecast_date: str
    total_solar_kwh: float
    total_load_kwh: float
    total_grid_kwh: float
    total_savings_naira: float
    tariff_naira_per_kwh: float
    hourly_data: list[HourlyData]
    schedule: list[ScheduleEntry]


# --- Endpoints ---

@app.get("/")
def root():
    return {
        "service": "Solar Optimizer ML Engine",
        "version": "1.0.0",
        "status": "running",
        "endpoints": {
            "run_pipeline": "POST /run-pipeline",
            "health": "GET /health",
        },
    }


@app.get("/health")
def health():
    return {"status": "healthy"}


@app.post("/run-pipeline")
def run_pipeline(request: PipelineRequest):
    """
    Run the full ML pipeline:
    1. Fetch NASA weather data for the given location
    2. Forecast solar generation (LSTM/heuristic)
    3. Forecast household load (RF/heuristic)
    4. Optimize appliance schedule (DQN/greedy)

    Returns 24-hour forecasts and the optimized schedule.
    """
    try:
        # Validate inputs
        if request.panel_wattage <= 0:
            raise HTTPException(status_code=400, detail="panel_wattage must be positive")
        if request.battery_capacity_kwh <= 0:
            raise HTTPException(status_code=400, detail="battery_capacity_kwh must be positive")
        if not request.appliances:
            raise HTTPException(status_code=400, detail="At least one appliance is required")

        # Run pipeline
        result = orchestrator.run(
            user_id=request.user_id,
            city=request.city,
            latitude=request.latitude,
            longitude=request.longitude,
            panel_wattage=request.panel_wattage,
            battery_capacity_kwh=request.battery_capacity_kwh,
            electricity_tariff_naira=request.electricity_tariff_naira,
            appliances=[a.model_dump() for a in request.appliances],
            grid_outage_hours=request.grid_outage_hours,
        )

        return result

    except HTTPException:
        raise
    except Exception as e:
        import traceback
        print("\n" + "="*60, flush=True)
        traceback.print_exc()
        print("="*60 + "\n", flush=True)
        raise HTTPException(status_code=500, detail=f"Pipeline error: {str(e)}")


if __name__ == "__main__":
    import uvicorn
    from config import HOST, PORT

    uvicorn.run("main:app", host=HOST, port=PORT, reload=True)
