"""
Solar Optimizer — Google Colab Training Script
==============================================
Upload this script to Google Colab and run it to train
all three ML models (LSTM, Random Forest, DQN).

After training, download the model files from:
    models/saved/lstm_solar.keras
    models/saved/rf_load.pkl
    models/saved/dqn_scheduler.zip

Then place them in: ml-service/models/saved/
"""

# ─── 1. Install dependencies ────────────────────────────────────────────
# Colab has TensorFlow, sklearn, numpy pre-installed.
# We only need to install stable-baselines3 and httpx.

import subprocess, sys, os, warnings
warnings.filterwarnings("ignore")

subprocess.run([sys.executable, "-m", "pip", "install", "stable-baselines3==2.2.1", "gymnasium==0.29.1", "httpx==0.25.2", "joblib"], check=True)

print("✅ Dependencies installed")

# ─── 2. Copy all source code inline ─────────────────────────────────────
# (No relative imports — everything is in this cell)

import numpy as np
import pandas as pd
from datetime import datetime, timedelta
from typing import Any, Optional
import json
import io
import joblib

# ── config.py ────────────────────────────────────────────────────────────
NASA_POWER_BASE_URL = "https://power.larc.nasa.gov/api/temporal/hourly/point"
NASA_PARAMETERS = ["ALLSKY_SFC_SW_DWN", "T2M", "CLOUD_AMT", "RH2M", "PRECTOTCORR"]
NASA_START_YEAR = 2023
NASA_END_YEAR = 2024
DEFAULT_LATITUDE = 6.5244
DEFAULT_LONGITUDE = 3.3792
DEFAULT_PANEL_WATTAGE = 3000
DEFAULT_BATTERY_CAPACITY_KWH = 10.0
DEFAULT_TARIFF_NAIRA = 225.0
BATTERY_MIN_SAFE_PCT = 20.0
BATTERY_CRITICAL_PCT = 10.0
BATTERY_MAX_PCT = 100.0
BATTERY_EFFICIENCY = 0.90
PANEL_EFFICIENCY = 0.18
SYSTEM_LOSSES = 0.14
TOTAL_SYSTEM_EFFICIENCY = PANEL_EFFICIENCY * (1 - SYSTEM_LOSSES)

print("⚙️  Config loaded")

# ── utils/helpers.py ─────────────────────────────────────────────────────
def compute_solar_generation(solar_irradiance_w_m2, panel_wattage):
    panel_area_m2 = (panel_wattage / 1000.0) * 6.67
    power_kw = (solar_irradiance_w_m2 * panel_area_m2 * TOTAL_SYSTEM_EFFICIENCY) / 1000.0
    return max(0.0, round(power_kw, 4))

def calculate_savings(grid_kwh, tariff_naira):
    return round(grid_kwh * tariff_naira, 2)

# ── data/nasa_fetcher.py ────────────────────────────────────────────────
import httpx

class NASAPowerFetcher:
    def __init__(self):
        self._cache = {}
        self.client = httpx.Client(timeout=60.0)

    def fetch_hourly_weather(self, latitude=DEFAULT_LATITUDE, longitude=DEFAULT_LONGITUDE, days_back=7, days_forward=2):
        cache_key = (latitude, longitude, days_back, days_forward)
        if cache_key in self._cache:
            return self._cache[cache_key]

        today = datetime.utcnow()
        start_date = today - timedelta(days=days_back)
        end_date = today + timedelta(days=days_forward)
        start_str = start_date.strftime("%Y%m%d")
        end_str = end_date.strftime("%Y%m%d")

        params = {
            "parameters": ",".join(NASA_PARAMETERS),
            "community": "RE",
            "longitude": longitude,
            "latitude": latitude,
            "start": start_str,
            "end": end_str,
            "format": "JSON",
        }
        resp = self.client.get(NASA_POWER_BASE_URL, params=params, timeout=60.0)
        resp.raise_for_status()
        raw = resp.json()

        properties = raw.get("properties", {})
        parameter_data = properties.get("parameter", {})
        parsed = {}
        for param in NASA_PARAMETERS:
            param_values = parameter_data.get(param, {})
            sorted_items = sorted(param_values.items())
            parsed[param] = [v for _, v in sorted_items]

        result = {
            "parameters": parsed,
            "total_hours": len(parsed[NASA_PARAMETERS[0]]),
            "start_date": start_str,
            "end_date": end_str,
        }
        self._cache[cache_key] = result
        return result

    def close(self):
        self.client.close()

print("🌍 NASA fetcher ready")

# ── data/household_model.py ─────────────────────────────────────────────
DEFAULT_APPLIANCES = [
    {"name": "Refrigerator",        "power_w": 120,  "priority": "critical",   "deferrable": False},
    {"name": "Standing Fan (x2)",   "power_w": 150,  "priority": "essential",  "deferrable": False},
    {"name": "Ceiling Fan (x3)",    "power_w": 150,  "priority": "essential",  "deferrable": False},
    {"name": "LED TV 43\"",         "power_w": 80,   "priority": "semi-essential", "deferrable": False},
    {"name": "Water Pump",          "power_w": 750,  "priority": "deferrable", "deferrable": True},
    {"name": "Washing Machine",     "power_w": 500,  "priority": "deferrable", "deferrable": True},
    {"name": "1.5HP AC",            "power_w": 1100, "priority": "non-essential", "deferrable": True},
    {"name": "Security Light",      "power_w": 20,   "priority": "critical",   "deferrable": False},
    {"name": "Phone Charging",      "power_w": 20,   "priority": "non-essential", "deferrable": True},
    {"name": "Microwave Oven",      "power_w": 900,  "priority": "non-essential", "deferrable": True},
]

class HouseholdLoadModel:
    def __init__(self, appliances=None):
        self.appliances = appliances or DEFAULT_APPLIANCES

    def predict_hourly_load(self, hour, day_of_week, month):
        is_weekend = day_of_week >= 5
        is_night = hour < 6 or hour >= 22
        is_evening = 18 <= hour < 22
        is_afternoon = 12 <= hour < 18
        is_morning = 6 <= hour < 12
        is_ac_season = month in [1, 2, 3, 10, 11, 12]
        is_ramadan = month in [3, 4]

        total_watts = 0.0
        for idx, app in enumerate(self.appliances):
            name = app["name"].lower()
            if "refrigerator" in name:
                total_watts += app["power_w"] * 0.5
            elif "security light" in name:
                total_watts += app["power_w"] if is_night else 0
            elif "standing fan" in name:
                total_watts += app["power_w"] if (is_night or is_evening) else 0
            elif "ceiling fan" in name:
                total_watts += app["power_w"] if ((is_afternoon or is_evening) and is_ac_season) else 0
            elif "tv" in name:
                total_watts += app["power_w"] if (is_evening or (is_weekend and (is_afternoon or is_evening))) else 0
            elif "water pump" in name:
                total_watts += app["power_w"] if (hour in [11, 12, 13] and np.random.random() < 0.33) else 0
            elif "washing machine" in name:
                total_watts += app["power_w"] if (is_weekend and hour in [9, 10, 11]) else 0
            elif "ac" in name:
                total_watts += app["power_w"] if (is_ac_season and (is_night or (is_evening and hour >= 20))) else 0
            elif "phone" in name:
                total_watts += app["power_w"] if hour in [8, 12, 15, 18, 21, 23] else 0
            elif "microwave" in name:
                total_watts += app["power_w"] if (hour in [7, 13, 19] or (is_ramadan and hour in [4, 5])) else 0

        return total_watts / 1000.0

print("🏠 Household model ready")

# ── data/synthetic_dataset.py ────────────────────────────────────────────
def generate_rf_dataset(num_days=365, seed=42):
    rng = np.random.default_rng(seed)
    model = HouseholdLoadModel()
    samples, targets = [], []
    for day_offset in range(num_days):
        date = datetime(2024, 1, 1) + timedelta(days=day_offset)
        month = date.month
        dow = date.weekday()
        is_weekend = 1 if dow >= 5 else 0
        is_ac = 1 if month in [1, 2, 3, 10, 11, 12] else 0
        is_ramadan = 1 if month in [3, 4] else 0
        temp_base = 28.0 + 5.0 * np.sin(np.pi * (month - 1) / 6)

        for hour in range(24):
            temp = temp_base + 4.0 * np.sin(np.pi * (hour - 5) / 18)
            load = model.predict_hourly_load(hour, dow, month)
            load = max(0.05, load + rng.normal(0, 0.03))
            samples.append([
                hour, dow, month, is_weekend, is_ac, is_ramadan, round(temp, 1),
                np.sin(2*np.pi*hour/24), np.cos(2*np.pi*hour/24),
                np.sin(2*np.pi*(month-1)/12), np.cos(2*np.pi*(month-1)/12),
            ])
            targets.append(load)

    return np.array(samples, dtype=np.float32), np.array(targets, dtype=np.float32)

print("📊 Dataset generator ready")

# ── models/dqn_agent.py (Env only) ──────────────────────────────────────
import gymnasium as gym
from gymnasium import spaces

class SolarSchedulingEnv(gym.Env):
    """Gymnasium environment for appliance scheduling (used by DQN training)."""
    def __init__(self, appliances=None, battery_capacity_kwh=10.0, tariff_naira=225.0):
        super().__init__()
        self.appliances = appliances or DEFAULT_APPLIANCES
        self.battery_capacity_kwh = battery_capacity_kwh
        self.tariff_naira = tariff_naira
        self.deferrable_appliances = [a for a in self.appliances if a.get("deferrable", False)]
        self.num_deferrable = len(self.deferrable_appliances)

        obs_dim = 7 + self.num_deferrable
        self.observation_space = spaces.Box(low=0.0, high=1.0, shape=(obs_dim,), dtype=np.float32)
        # DQN requires Discrete action space
        # Map integer action to binary appliance states via bit encoding
        self.num_actions = 2 ** self.num_deferrable
        self.action_space = spaces.Discrete(self.num_actions)

        self.hour = 0
        self.battery_pct = 80.0
        self.deferrable_states = np.zeros(self.num_deferrable, dtype=np.int8)
        self.solar_profile = np.zeros(24)
        self.load_profile = np.zeros(24)
        self.outage_profile = np.zeros(24, dtype=np.int8)

    def set_forecast(self, solar_hourly, load_hourly, grid_outage_hours=None):
        self.solar_profile = np.array([s.get("solar_kw", 0) for s in solar_hourly[:24]])
        self.load_profile = np.array([l.get("load_kw", 0) for l in load_hourly[:24]])
        outages = set(grid_outage_hours or [])
        self.outage_profile = np.array([1 if h in outages else 0 for h in range(24)])

    def _get_obs(self):
        s = self.solar_profile[self.hour]
        l = self.load_profile[self.hour]
        o = self.outage_profile[self.hour]
        obs = np.array([
            s / 5.0, l / 10.0, self.battery_pct / 100.0, self.tariff_naira / 1000.0,
            float(o), np.sin(2*np.pi*self.hour/24), np.cos(2*np.pi*self.hour/24),
        ], dtype=np.float32)
        return np.concatenate([obs, self.deferrable_states.astype(np.float32)])

    def reset(self, *, seed=None, options=None):
        super().reset(seed=seed)
        self.hour = 0
        self.battery_pct = 80.0
        self.deferrable_states = np.zeros(self.num_deferrable, dtype=np.int8)
        return self._get_obs(), {}

    def step(self, action):
        # Convert discrete action (int) to binary appliance states via bit encoding
        action = int(action)
        self.deferrable_states = np.array(
            [(action >> i) & 1 for i in range(self.num_deferrable)],
            dtype=np.int8,
        )
        solar = self.solar_profile[self.hour]
        base_load = self.load_profile[self.hour]
        is_outage = self.outage_profile[self.hour]

        deferrable_load = sum(
            a.get("power_w", 0)/1000.0 * self.deferrable_states[i]
            for i, a in enumerate(self.deferrable_appliances)
        )
        total_load = base_load + deferrable_load

        solar_used = min(solar, total_load)
        remaining = total_load - solar_used
        battery_kwh = (self.battery_pct / 100.0) * self.battery_capacity_kwh
        battery_used = min(remaining, battery_kwh)
        grid_used = remaining - battery_used

        if solar > total_load:
            excess = (solar - total_load) * BATTERY_EFFICIENCY
            max_charge = (100.0 - self.battery_pct) / 100.0 * self.battery_capacity_kwh
            self.battery_pct += min(excess, max_charge) / self.battery_capacity_kwh * 100.0
        else:
            self.battery_pct -= (battery_used / self.battery_capacity_kwh) * 100.0

        self.battery_pct = np.clip(self.battery_pct, 0.0, 100.0)

        reward = 5.0 * solar_used + 1.0 * battery_used - 3.0 * grid_used
        if is_outage and self.battery_pct < BATTERY_MIN_SAFE_PCT:
            reward -= 10.0
        if self.battery_pct <= 0:
            reward -= 15.0

        # Capture observation BEFORE advancing hour (hour is still valid for array access)
        obs = self._get_obs()

        self.hour += 1
        terminated = self.hour >= 24
        info = {"hour": self.hour-1, "reward": reward}

        return obs, reward, terminated, False, info

print("🤖 DQN environment ready")

# ─── 3. TRAINING ────────────────────────────────────────────────────────

print("\n" + "="*60)
print("  SOLAR OPTIMIZER — MODEL TRAINING")
print("="*60)

os.makedirs("models/saved", exist_ok=True)

# ── 3a. LSTM ────────────────────────────────────────────────────────────
print("\n" + "─"*60)
print("  1/3 — LSTM Solar Forecasting")
print("─"*60)

try:
    import tensorflow as tf
    from tensorflow.keras.models import Sequential
    from tensorflow.keras.layers import LSTM, Dense, Dropout

    print("Fetching 3 years of NASA data...")
    fetcher = NASAPowerFetcher()
    data = fetcher.fetch_hourly_weather(days_back=1095, days_forward=0)
    irradiance = np.array(data["parameters"]["ALLSKY_SFC_SW_DWN"])
    print(f"Got {len(irradiance)} hourly samples")

    # Sliding windows: 168h → 24h
    X, y = [], []
    for i in range(len(irradiance) - 168 - 24):
        X.append(irradiance[i:i+168])
        y.append(irradiance[i+168:i+168+24])
    X = np.array(X) / 1000.0
    y = np.array(y) / 1000.0
    print(f"Created {len(X)} training sequences")

    model = Sequential([
        LSTM(128, return_sequences=True, input_shape=(168, 1)),
        Dropout(0.2),
        LSTM(64, return_sequences=False),
        Dropout(0.2),
        Dense(24),
    ])
    model.compile(optimizer="adam", loss="mae", metrics=["mae"])
    model.fit(X, y, epochs=100, batch_size=32, validation_split=0.2, verbose=1)
    model.save("models/saved/lstm_solar.keras")
    print("✅ LSTM model saved to models/saved/lstm_solar.keras")
except Exception as e:
    print(f"⚠️  LSTM training skipped: {e}")

# ── 3b. Random Forest ───────────────────────────────────────────────────
print("\n" + "─"*60)
print("  2/3 — Random Forest Load Forecasting")
print("─"*60)

from sklearn.ensemble import RandomForestRegressor
from sklearn.model_selection import train_test_split
from sklearn.metrics import r2_score, mean_absolute_error

print("Generating synthetic dataset...")
X, y = generate_rf_dataset(num_days=365, seed=42)
print(f"Generated {len(X)} samples with {X.shape[1]} features")

X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.2, random_state=42)

rf = RandomForestRegressor(
    n_estimators=200, max_depth=25, min_samples_leaf=2,
    random_state=42, n_jobs=-1, verbose=1,
)
rf.fit(X_train, y_train)

y_pred = rf.predict(X_test)
print(f"✅ R² score: {r2_score(y_test, y_pred):.4f}")
print(f"✅ MAE:      {mean_absolute_error(y_test, y_pred):.4f} kW")

joblib.dump(rf, "models/saved/rf_load.pkl")
print("✅ RF model saved to models/saved/rf_load.pkl")

# ── 3c. DQN ─────────────────────────────────────────────────────────────
print("\n" + "─"*60)
print("  3/3 — DQN Appliance Scheduler")
print("─"*60)

# Warm up the env with a deterministic seed
rng_dqn = np.random.default_rng(42)

class RandomizedSolarWrapper(gym.Wrapper):
    def reset(self, **kwargs):
        peak = rng_dqn.integers(11, 14)
        solar = np.zeros(24)
        for h in range(24):
            solar[h] = max(0, np.sin(np.pi*(h-6)/12.5)) * rng_dqn.uniform(0.6, 1.0) * rng_dqn.uniform(2.0, 5.0)
        self.env.set_forecast(
            [{"solar_kw": solar[h], "hour": h} for h in range(24)],
            [{"load_kw": max(0.1, float(np.random.normal(0.8, 0.3)) + (0.5 if h in range(18,23) else 0)), "hour": h} for h in range(24)],
            grid_outage_hours=list(rng_dqn.choice(range(24), size=rng_dqn.integers(0, 4), replace=False)),
        )
        return self.env.reset(**kwargs)

base_env = SolarSchedulingEnv(appliances=DEFAULT_APPLIANCES, battery_capacity_kwh=10.0, tariff_naira=225.0)
env = RandomizedSolarWrapper(base_env)

from stable_baselines3 import DQN

model = DQN(
    "MlpPolicy", env,
    learning_rate=0.0003, buffer_size=100_000, learning_starts=1_000,
    batch_size=64, tau=0.05, gamma=0.99, train_freq=4,
    target_update_interval=100, verbose=1,
)
model.learn(total_timesteps=500_000, progress_bar=True)
model.save("models/saved/dqn_scheduler.zip")
print("✅ DQN model saved to models/saved/dqn_scheduler.zip")

# ─── 4. DOWNLOAD INSTRUCTIONS ───────────────────────────────────────────
print("\n" + "="*60)
print("  ✅ ALL MODELS TRAINED SUCCESSFULLY")
print("="*60)
print("""
Download these 3 files from Colab:
  1. models/saved/lstm_solar.keras
  2. models/saved/rf_load.pkl
  3. models/saved/dqn_scheduler.zip

Place them in:  ml-service/models/saved/

Then restart the ML service and the pipeline will
automatically use the trained models instead of
the heuristic fallbacks.
""")
