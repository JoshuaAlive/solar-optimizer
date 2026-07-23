"""
Training script for all three ML models (LSTM, Random Forest, DQN).

Usage:
    python models/train_models.py --all           # Train all models
    python models/train_models.py --lstm --epochs 50
    python models/train_models.py --rf
    python models/train_models.py --dqn --timesteps 100000

Run from the ml-service/ directory.
"""

import numpy as np
import os
import joblib
import sys

# Ensure the ml-service root is on the path
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))


def ensure_saved_dir():
    os.makedirs("models/saved", exist_ok=True)


# ─── LSTM ───────────────────────────────────────────────────────────────

def prepare_lstm_training_data(
    latitude: float = 6.5244,
    longitude: float = 3.3792,
    years: int = 3,
):
    """
    Fetch historical NASA data and prepare sliding-window sequences
    for LSTM training.

    Returns X (num_samples, 168, 1) and y (num_samples, 24).
    """
    from data.nasa_fetcher import NASAPowerFetcher
    from data.synthetic_dataset import generate_lstm_sequences

    fetcher = NASAPowerFetcher()
    print(f"Fetching {years} years of NASA data for ({latitude}, {longitude})...")
    data = fetcher.fetch_hourly_weather(
        latitude, longitude,
        days_back=365 * years,
        days_forward=0,
    )
    irradiance = np.array(data["parameters"]["ALLSKY_SFC_SW_DWN"])
    print(f"Got {len(irradiance)} hourly readings.")

    X, y = generate_lstm_sequences(irradiance, window_size=168, forecast_horizon=24)
    print(f"Created {len(X)} training sequences (168h → 24h).")
    return X, y


def train_lstm(latitude=6.5244, longitude=3.3792, epochs=100):
    """Train and save the LSTM solar forecasting model."""
    print("\n═══════════════════════════════════════════")
    print("  TRAINING LSTM — Solar Forecasting")
    print("═══════════════════════════════════════════")

    X, y = prepare_lstm_training_data(latitude, longitude, years=3)

    from models.lstm_model import LSTMSolarForecaster
    forecaster = LSTMSolarForecaster()
    model = forecaster.build_model(input_shape=(168, 1))
    if model is None:
        print("❌ TensorFlow not installed. Skipping LSTM training.")
        print("   Install: pip install tensorflow")
        return

    print(f"Training LSTM on {len(X)} samples for {epochs} epochs...")
    history = model.fit(
        X, y,
        epochs=epochs,
        batch_size=32,
        validation_split=0.2,
        verbose=1,
    )
    final_loss = history.history["val_mae"][-1] if history.history.get("val_mae") else "N/A"
    print(f"✅ LSTM training complete. Final validation MAE: {final_loss}")

    ensure_saved_dir()
    model.save("models/saved/lstm_solar.keras")
    print(f"✅ LSTM model saved to models/saved/lstm_solar.keras")


# ─── RANDOM FOREST ──────────────────────────────────────────────────────

def train_random_forest():
    """Train and save the Random Forest load forecasting model."""
    print("\n═══════════════════════════════════════════")
    print("  TRAINING RANDOM FOREST — Load Forecasting")
    print("═══════════════════════════════════════════")

    from sklearn.ensemble import RandomForestRegressor
    from sklearn.model_selection import train_test_split
    from sklearn.metrics import r2_score, mean_absolute_error
    from data.synthetic_dataset import generate_rf_dataset

    print("Generating synthetic training data (365 days)...")
    X, y, feature_names = generate_rf_dataset(num_days=365, seed=42)
    print(f"Generated {len(X)} samples with {len(feature_names)} features.")

    # Split into train/test
    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.2, random_state=42
    )

    print(f"Training Random Forest on {len(X_train)} samples...")
    rf = RandomForestRegressor(
        n_estimators=200,
        max_depth=25,
        min_samples_leaf=2,
        random_state=42,
        n_jobs=-1,
        verbose=1,
    )
    rf.fit(X_train, y_train)

    # Evaluate
    y_pred = rf.predict(X_test)
    r2 = r2_score(y_test, y_pred)
    mae = mean_absolute_error(y_test, y_pred)
    print(f"✅ Random Forest training complete.")
    print(f"   R² score:  {r2:.4f}")
    print(f"   MAE:       {mae:.4f} kW")

    # Feature importance
    importance = sorted(
        zip(feature_names, rf.feature_importances_),
        key=lambda x: x[1],
        reverse=True,
    )
    print("\n   Top 5 features:")
    for name, imp in importance[:5]:
        print(f"     {name}: {imp:.3f}")

    ensure_saved_dir()
    joblib.dump(rf, "models/saved/rf_load.pkl")
    print("✅ RF model saved to models/saved/rf_load.pkl")


# ─── DQN ────────────────────────────────────────────────────────────────

def train_dqn(timesteps=500_000):
    """Train and save the DQN scheduling agent using the Gym environment."""
    print("\n═══════════════════════════════════════════")
    print("  TRAINING DQN — Appliance Scheduler")
    print("═══════════════════════════════════════════")

    try:
        from stable_baselines3 import DQN
        from stable_baselines3.common.env_checker import check_env
        from stable_baselines3.common.callbacks import EvalCallback
        from models.dqn_agent import SolarSchedulingEnv
    except ImportError as e:
        print(f"❌ Required package not installed: {e}")
        print("   Install: pip install stable-baselines3 gymnasium")
        return

    # Create environment with default appliances
    from data.household_model import DEFAULT_APPLIANCES

    env = SolarSchedulingEnv(
        appliances=DEFAULT_APPLIANCES,
        battery_capacity_kwh=10.0,
        tariff_naira=225.0,
    )

    # Check the environment is valid
    try:
        check_env(env, warn=True)
    except Exception as e:
        print(f"⚠️  Environment check issue: {e}")

    # To train, we need to set some forecast profiles on the env.
    # We'll use synthetic data for the training environment.
    print("Generating synthetic training scenarios...")
    rng = np.random.default_rng(42)

    # We wrap the env to randomize scenarios per episode
    class RandomizedSolarEnv(gym.Wrapper):
        """Wrapper that randomizes the forecast profiles each reset."""

        def reset(self, **kwargs):
            # Generate a random solar profile
            peak_hour = rng.integers(11, 14)
            solar = np.zeros(24)
            for h in range(24):
                solar[h] = max(0, np.sin(np.pi * (h - 6) / 12.5)) * rng.uniform(0.6, 1.0) * rng.uniform(2.0, 5.0)
            # Set the profiles
            self.env.set_forecast(
                [{"solar_kw": solar[h], "hour": h} for h in range(24)],
                [{"load_kw": max(0.1, np.random.normal(0.8, 0.3) + (0.5 if h in range(18, 23) else 0)), "hour": h} for h in range(24)],
                grid_outage_hours=list(rng.choice(range(24), size=rng.integers(0, 4), replace=False)),
            )
            return self.env.reset(**kwargs)

    import gymnasium as gym
    random_env = RandomizedSolarEnv(env)

    # DQN model
    model = DQN(
        "MlpPolicy",
        random_env,
        learning_rate=0.0003,
        buffer_size=100_000,
        learning_starts=1_000,
        batch_size=64,
        tau=0.05,
        gamma=0.99,
        train_freq=4,
        target_update_interval=100,
        verbose=1,
    )

    # Train
    print(f"Training DQN for {timesteps:,} timesteps...")
    model.learn(total_timesteps=timesteps, progress_bar=True)

    ensure_saved_dir()
    model.save("models/saved/dqn_scheduler.zip")
    print("✅ DQN model saved to models/saved/dqn_scheduler.zip")


# ─── MAIN ───────────────────────────────────────────────────────────────

if __name__ == "__main__":
    import argparse

    parser = argparse.ArgumentParser(description="Train ML models for the Solar Optimizer")
    parser.add_argument("--lstm", action="store_true", help="Train LSTM model")
    parser.add_argument("--rf", action="store_true", help="Train Random Forest model")
    parser.add_argument("--dqn", action="store_true", help="Train DQN agent")
    parser.add_argument("--all", action="store_true", help="Train all models")
    parser.add_argument("--epochs", type=int, default=100, help="LSTM training epochs")
    parser.add_argument("--timesteps", type=int, default=500_000, help="DQN timesteps")

    args = parser.parse_args()

    if args.all or args.lstm:
        train_lstm(epochs=args.epochs)
    if args.all or args.rf:
        train_random_forest()
    if args.all or args.dqn:
        train_dqn(timesteps=args.timesteps)

    if not (args.all or args.lstm or args.rf or args.dqn):
        print("No model selected. Use --all, --lstm, --rf, or --dqn")
        parser.print_help()
