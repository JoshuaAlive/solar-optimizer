"""
Configuration and constants for the ML service.
All tunable parameters are centralized here.
"""

# Server
HOST = "0.0.0.0"
PORT = 8000

# NASA POWER API
NASA_POWER_BASE_URL = "https://power.larc.nasa.gov/api/temporal/hourly/point"
NASA_PARAMETERS = [
    "ALLSKY_SFC_SW_DWN",  # Solar irradiance (W/m²) — includes cloud effects
    "T2M",                 # Temperature at 2m (°C)
    "CLOUD_AMT",           # Cloud cover (%)
    "RH2M",                # Relative humidity at 2m (%)
    "PRECTOTCORR",         # Precipitation (mm)
]
NASA_START_YEAR = 2023
NASA_END_YEAR = 2024

# Default location (Lagos, Nigeria)
DEFAULT_LATITUDE = 6.5244
DEFAULT_LONGITUDE = 3.3792

# Solar system defaults
DEFAULT_PANEL_WATTAGE = 3000       # W
DEFAULT_BATTERY_CAPACITY_KWH = 10.0  # kWh
DEFAULT_TARIFF_NAIRA = 225.0       # ₦/kWh

# Battery protection
BATTERY_MIN_SAFE_PCT = 20.0   # Never go below this during outage
BATTERY_CRITICAL_PCT = 10.0   # Absolute minimum
BATTERY_MAX_PCT = 100.0       # Full charge
BATTERY_EFFICIENCY = 0.90     # Round-trip efficiency

# Solar panel efficiency
PANEL_EFFICIENCY = 0.18       # Typical residential panel efficiency
SYSTEM_LOSSES = 0.14          # Wiring, inverter, temperature losses (14%)
TOTAL_SYSTEM_EFFICIENCY = PANEL_EFFICIENCY * (1 - SYSTEM_LOSSES)

# LSTM model paths
LSTM_MODEL_PATH = "models/saved/lstm_solar.keras"
RF_MODEL_PATH = "models/saved/rf_load.pkl"
DQN_MODEL_PATH = "models/saved/dqn_scheduler.zip"

# Training defaults
LSTM_EPOCHS = 100
RF_N_ESTIMATORS = 200
DQN_TIMESTEPS = 500_000
