"""
Deep Q-Network (DQN) agent for intelligent appliance scheduling.

Provides:
1. A heuristic greedy scheduler that prioritizes solar > battery > grid
2. A Gymnasium environment (SolarSchedulingEnv) for reinforcement learning
3. Stable-Baselines3 DQN integration for the trained agent
"""

import numpy as np
import os
from typing import Any, Optional

from config import (
    DQN_MODEL_PATH,
    BATTERY_MIN_SAFE_PCT,
    BATTERY_CRITICAL_PCT,
    BATTERY_MAX_PCT,
    BATTERY_EFFICIENCY,
)
from utils.helpers import compute_battery_delta, calculate_savings

try:
    import gymnasium as gym
    from gymnasium import spaces
    GYM_AVAILABLE = True
except ImportError:
    GYM_AVAILABLE = False


# =========================================================================
#  Gymnasium Environment for Appliance Scheduling
# =========================================================================

class SolarSchedulingEnv(gym.Env):
    """
    Custom Gymnasium environment that simulates one day (24 hours)
    of a household's energy life.

    The RL agent observes the current state (solar, load, battery, tariff, outage)
    and decides which deferrable appliances to run.

    Observation Space (Box):
        [solar_kw_norm, load_kw_norm, battery_pct_norm, tariff_norm,
         is_outage, hour_sin, hour_cos,
         app_0_state, app_1_state, ...]   for each deferrable appliance

    Action Space (Discrete):
        Integer encoded as bits — each bit controls one deferrable appliance.
    """

    def __init__(
        self,
        appliances: Optional[list[dict]] = None,
        battery_capacity_kwh: float = 10.0,
        tariff_naira: float = 225.0,
        ):
        super().__init__()

        self.appliances = appliances or []
        self.battery_capacity_kwh = battery_capacity_kwh
        self.tariff_naira = tariff_naira

        # Split appliances into base (non-deferrable) and deferrable
        self.base_appliances = [a for a in self.appliances if not a.get("is_deferrable", True)]
        self.deferrable_appliances = [a for a in self.appliances if a.get("is_deferrable", False)]
        self.num_deferrable = len(self.deferrable_appliances)

        # For state tracking
        self.base_load_base = sum(a.get("power_rating_watts", 0) for a in self.base_appliances) / 1000.0

        # Max values for normalization in observation space
        self.max_solar_kw = 5.0   # ~5kW max from a typical 3kWp system
        self.max_load_kw = 10.0   # ~10kW max total load

        # --- Define spaces ---
        # Observation: [solar(0-1), load(0-1), battery(0-1), tariff(0-1),
        #               is_outage(0-1), hour_sin(-1-1), hour_cos(-1-1),
        #               app_0(0-1), app_1(0-1), ...]
        obs_dim = 7 + self.num_deferrable
        self.observation_space = spaces.Box(
            low=0.0, high=1.0, shape=(obs_dim,), dtype=np.float32
        )

        # DQN requires Discrete action space.
        # Integer action → binary appliance states via bit encoding.
        self.num_actions = 2 ** self.num_deferrable
        self.action_space = spaces.Discrete(self.num_actions)

        # Internal state
        self.hour = 0
        self.battery_pct = 80.0
        self.deferrable_states = np.zeros(self.num_deferrable, dtype=np.int8)
        self.solar_profile = np.zeros(24)
        self.load_profile = np.zeros(24)
        self.outage_profile = np.zeros(24, dtype=np.int8)
        self.total_reward = 0.0

    def set_forecast(
        self,
        solar_hourly: list[dict],
        load_hourly: list[dict],
        grid_outage_hours: Optional[list[int]] = None,
    ):
        """Set the day's forecast profiles before starting an episode."""
        self.solar_profile = np.array([
            s.get("solar_kw", 0) for s in solar_hourly[:24]
        ])
        self.load_profile = np.array([
            l.get("load_kw", 0) for l in load_hourly[:24]
        ])
        outages = set(grid_outage_hours or [])
        self.outage_profile = np.array([1 if h in outages else 0 for h in range(24)])

    def _get_obs(self):
        """Build the observation vector for the current state."""
        solar_kw = self.solar_profile[self.hour]
        load_kw = self.load_profile[self.hour]
        is_outage = self.outage_profile[self.hour]

        hour_sin = np.sin(2 * np.pi * self.hour / 24)
        hour_cos = np.cos(2 * np.pi * self.hour / 24)

        obs = np.array([
            solar_kw / self.max_solar_kw,
            load_kw / self.max_load_kw,
            self.battery_pct / 100.0,
            self.tariff_naira / 1000.0,
            float(is_outage),
            hour_sin,
            hour_cos,
        ], dtype=np.float32)

        # Append deferrable appliance states
        obs = np.concatenate([obs, self.deferrable_states.astype(np.float32)])
        return obs

    def reset(self, *, seed=None, options=None):
        """Reset the environment to start a new episode (new day)."""
        super().reset(seed=seed)
        self.hour = 0
        self.battery_pct = 80.0
        self.deferrable_states = np.zeros(self.num_deferrable, dtype=np.int8)
        self.total_reward = 0.0
        return self._get_obs(), {}

    def step(self, action):
        """
        Apply the agent's action for the current hour.

        Action: discrete int → decoded to binary for each deferrable appliance
                (bit `i` = 1 means run appliance `i`, 0 means skip)

        Returns: (observation, reward, terminated, truncated, info)
        """
        action = int(action)
        self.deferrable_states = np.array(
            [(action >> i) & 1 for i in range(self.num_deferrable)],
            dtype=np.int8,
        )

        solar_kw = self.solar_profile[self.hour]
        base_load = self.load_profile[self.hour]
        is_outage = self.outage_profile[self.hour]

        # Compute which deferrable appliances are being turned on this hour
        deferrable_load = 0.0
        for i, app in enumerate(self.deferrable_appliances):
            if self.deferrable_states[i] == 1:
                power_kw = app.get("power_rating_watts", 0) / 1000.0
                deferrable_load += power_kw

        total_load = base_load + deferrable_load

        # --- Energy balance ---
        # 1. Solar first
        solar_used = min(solar_kw, total_load)
        remaining_load = total_load - solar_used

        # 2. Battery second
        available_battery_kwh = (self.battery_pct / 100.0) * self.battery_capacity_kwh
        battery_supply = min(remaining_load, available_battery_kwh)
        remaining_load -= battery_supply

        # 3. Grid last
        grid_used = remaining_load

        # Update battery (charge if excess, discharge if deficit)
        if solar_kw > total_load:
            # Excess solar: charge battery
            excess = solar_kw - total_load
            charge_kwh = excess * BATTERY_EFFICIENCY
            max_charge = (BATTERY_MAX_PCT - self.battery_pct) / 100.0 * self.battery_capacity_kwh
            actual_charge = min(charge_kwh, max_charge)
            self.battery_pct += (actual_charge / self.battery_capacity_kwh) * 100.0
        else:
            # Discharge battery
            self.battery_pct -= (battery_supply / self.battery_capacity_kwh) * 100.0

        self.battery_pct = np.clip(self.battery_pct, 0.0, 100.0)

        # --- Compute reward ---
        reward = 0.0
        reward += 5.0 * solar_used       # +5 per solar kWh consumed
        reward += 1.0 * battery_supply   # +1 per battery kWh consumed
        reward -= 3.0 * grid_used        # -3 per grid kWh consumed

        # Penalty for low battery during outage
        if is_outage and self.battery_pct < BATTERY_MIN_SAFE_PCT:
            reward -= 10.0

        # Severe penalty for hitting 0% battery
        if self.battery_pct <= 0.0:
            reward -= 15.0

        self.total_reward += reward

        # Capture observation BEFORE advancing hour
        obs = self._get_obs()

        # Advance to next hour
        self.hour += 1
        terminated = self.hour >= 24
        truncated = False

        info = {
            "hour": self.hour - 1,
            "solar_kw": solar_kw,
            "base_load_kw": base_load,
            "deferrable_load_kw": deferrable_load,
            "battery_pct": self.battery_pct,
            "grid_kw": grid_used,
            "solar_used_kw": solar_used,
            "battery_used_kw": battery_supply,
            "reward": reward,
            "is_outage": is_outage,
        }

        return obs, reward, terminated, truncated, info

    def render(self):
        """Print the current state for debugging."""
        print(f"Hour {self.hour:2d} | "
              f"Solar: {self.solar_profile[self.hour]:.2f} kW | "
              f"Battery: {self.battery_pct:5.1f}% | "
              f"Deferrable: {self.deferrable_states}")


# =========================================================================
#  DQN Scheduler — agent that uses either greedy or trained DQN
# =========================================================================

class DQNScheduler:
    """
    Appliance scheduling agent.

    If a trained DQN model exists, it runs the Gym environment loop
    with Stable-Baselines3. Otherwise, falls back to greedy priority-based scheduler.
    """

    def __init__(self, appliances: list[dict]):
        self.model = None
        self.appliances = appliances
        self._load_model()

    def _load_model(self):
        """Try to load a trained DQN model."""
        if os.path.exists(DQN_MODEL_PATH):
            try:
                from stable_baselines3 import DQN
                self.model = DQN.load(DQN_MODEL_PATH)
            except Exception:
                self.model = None

    def schedule(
        self,
        solar_hourly: list[dict],
        load_hourly: list[dict],
        panel_wattage: int,
        battery_capacity_kwh: float,
        tariff_naira: float,
        grid_outage_hours: list[int] | None = None,
    ) -> dict[str, Any]:
        """
        Generate an optimized 24-hour appliance schedule.

        Uses trained DQN if available, otherwise greedy heuristic.
        """
        if self.model is not None and GYM_AVAILABLE:
            return self._schedule_with_dqn(
                solar_hourly, load_hourly, battery_capacity_kwh, tariff_naira, grid_outage_hours
            )
        else:
            return self._schedule_greedy(
                solar_hourly, load_hourly, battery_capacity_kwh, tariff_naira, grid_outage_hours
            )

    def _schedule_with_dqn(
        self,
        solar_hourly: list[dict],
        load_hourly: list[dict],
        battery_capacity_kwh: float,
        tariff_naira: float,
        grid_outage_hours: list[int] | None = None,
    ) -> dict[str, Any]:
        """
        Use the trained DQN model to run the environment and produce a schedule.

        We run the env for one episode (24 hours), letting the trained model
        decide actions at each step. We record the decisions.
        """
        env = SolarSchedulingEnv(
            appliances=self.appliances,
            battery_capacity_kwh=battery_capacity_kwh,
            tariff_naira=tariff_naira,
        )
        env.set_forecast(solar_hourly, load_hourly, grid_outage_hours)

        obs, _ = env.reset()
        schedule = []
        hourly_state = []
        total_grid_kwh = 0.0
        total_solar_used_kwh = 0.0
        total_battery_used_kwh = 0.0

        for _ in range(24):
            action, _ = self.model.predict(obs, deterministic=True)
            obs, reward, terminated, truncated, info = env.step(action)

            # Record schedule entries for deferrable appliances that were turned on
            deferrable_apps = [a for a in self.appliances if a.get("is_deferrable", False)]
            action_bits = [(action >> i) & 1 for i in range(len(deferrable_apps))]
            for i, app in enumerate(deferrable_apps):
                if action_bits[i] == 1:
                    schedule.append({
                        "appliance_id": app.get("appliance_id", i + 1),
                        "hour": info["hour"],
                        "power_source": "solar" if info["grid_kw"] == 0 else "battery",
                        "is_ai_decision": True,
                    })

            total_grid_kwh += info["grid_kw"]
            total_solar_used_kwh += info["solar_used_kw"]
            total_battery_used_kwh += info["battery_used_kw"]

            hourly_state.append({
                "hour": info["hour"],
                "solar_kw": info["solar_kw"],
                "load_kw": info["base_load_kw"] + info["deferrable_load_kw"],
                "battery_pct": round(info["battery_pct"], 1),
                "grid_kw": round(info["grid_kw"], 4),
                "solar_used_kw": round(info["solar_used_kw"], 4),
                "battery_used_kw": round(info["battery_used_kw"], 4),
            })

        total_load = sum(h["load_kw"] for h in hourly_state)
        total_solar = sum(h["solar_kw"] for h in hourly_state)
        savings = calculate_savings(total_grid_kwh, tariff_naira)

        return {
            "schedule": schedule,
            "hourly_state": hourly_state,
            "totals": {
                "total_solar_kwh": round(total_solar, 2),
                "total_load_kwh": round(total_load, 2),
                "total_grid_kwh": round(total_grid_kwh, 2),
                "total_savings_naira": savings,
            },
        }

    def _schedule_greedy(
        self,
        solar_hourly: list[dict],
        load_hourly: list[dict],
        battery_capacity_kwh: float,
        tariff_naira: float,
        grid_outage_hours: list[int] | None = None,
    ) -> dict[str, Any]:
        """
        Greedy priority-based scheduler.

        Algorithm:
        1. Sort appliances by priority (critical > essential > deferrable > non-essential)
        2. For each hour:
           a. Use solar power first (free, highest priority)
           b. If solar is insufficient, use battery
           c. If battery is low and no grid outage, use grid
           d. If battery is low and there IS a grid outage, shed deferrable loads
        3. Track battery state across hours
        """
        outages = set(grid_outage_hours or [])
        # Support both priority label systems:
        #   Frontend: critical, high, medium, low
        #   Project doc: critical, essential, semi-essential, deferrable, non-essential
        priority_order = {
            "critical": 0,
            "essential": 1,
            "high": 1,
            "semi-essential": 2,
            "medium": 2,
            "deferrable": 3,
            "low": 3,
            "non-essential": 4,
        }

        # Sort appliances: lower priority order = higher priority
        sorted_appliances = sorted(
            enumerate(self.appliances),
            key=lambda x: priority_order.get(
                x[1].get("priority_level", "non-essential").lower(), 5
            ),
        )

        battery_pct = 80.0  # Start day at 80% battery
        schedule = []
        hourly_state = []
        total_grid_kwh = 0.0
        total_solar_used_kwh = 0.0
        total_battery_used_kwh = 0.0

        for hour in range(24):
            solar_kw = solar_hourly[hour]["solar_kw"] if hour < len(solar_hourly) else 0.0
            base_load_kw = load_hourly[hour]["load_kw"] if hour < len(load_hourly) else 0.0
            is_outage = hour in outages

            # Start with base load (non-deferrable appliances)
            remaining_solar = solar_kw
            hour_solar_used = 0.0
            hour_grid = 0.0
            hour_battery = 0.0

            # Step 1: Cover base load with solar
            if base_load_kw <= remaining_solar:
                hour_solar_used = base_load_kw
                remaining_solar -= base_load_kw
            else:
                hour_solar_used = remaining_solar
                remaining_solar = 0.0
                deficit = base_load_kw - hour_solar_used

                # Step 2: Use battery for remaining base load
                available_battery = (battery_pct / 100.0) * battery_capacity_kwh
                if deficit <= available_battery:
                    battery_draw = deficit
                    battery_pct -= (battery_draw / battery_capacity_kwh) * 100.0
                    hour_battery += battery_draw
                else:
                    battery_draw = available_battery
                    battery_pct = 0.0
                    hour_battery += battery_draw
                    remaining_deficit = deficit - battery_draw

                    # Step 3: Use grid if available (not in outage)
                    if not is_outage:
                        hour_grid = remaining_deficit
                        total_grid_kwh += hour_grid
                    else:
                        hour_grid = remaining_deficit

            # For each deferrable appliance, try to run it on excess solar
            for idx, app in sorted_appliances:
                app_power_kw = app.get("power_rating_watts", 0) / 1000.0
                is_deferrable = app.get("is_deferrable", True)

                if not is_deferrable:
                    continue  # Already counted in base load

                # Try to run this appliance if we have spare solar
                if app_power_kw <= remaining_solar:
                    remaining_solar -= app_power_kw
                    hour_solar_used += app_power_kw
                    schedule.append({
                        "appliance_id": app.get("appliance_id", idx + 1),
                        "hour": hour,
                        "power_source": "solar",
                        "is_ai_decision": True,
                    })
                elif not is_outage and battery_pct > BATTERY_MIN_SAFE_PCT:
                    # Run on battery if safe
                    draw = min(app_power_kw, (battery_pct - BATTERY_MIN_SAFE_PCT) / 100.0 * battery_capacity_kwh)
                    if draw > 0:
                        battery_pct -= (draw / battery_capacity_kwh) * 100.0
                        hour_battery += draw
                        schedule.append({
                            "appliance_id": app.get("appliance_id", idx + 1),
                            "hour": hour,
                            "power_source": "battery",
                            "is_ai_decision": True,
                        })

            # Charge battery from excess solar
            if remaining_solar > 0 and battery_pct < 100.0:
                charge_kwh = remaining_solar * BATTERY_EFFICIENCY
                max_charge = (100.0 - battery_pct) / 100.0 * battery_capacity_kwh
                actual_charge = min(charge_kwh, max_charge)
                battery_pct += (actual_charge / battery_capacity_kwh) * 100.0

            battery_pct = max(0.0, min(100.0, battery_pct))
            total_solar_used_kwh += hour_solar_used
            total_battery_used_kwh += hour_battery

            hourly_state.append({
                "hour": hour,
                "solar_kw": solar_kw,
                "load_kw": base_load_kw + hour_battery + hour_grid,
                "battery_pct": round(battery_pct, 1),
                "grid_kw": round(hour_grid, 4),
                "solar_used_kw": round(hour_solar_used, 4),
                "battery_used_kw": round(hour_battery, 4),
            })

        total_load = sum(h["load_kw"] for h in hourly_state)
        total_solar = sum(h["solar_kw"] for h in hourly_state)
        savings = calculate_savings(total_grid_kwh, tariff_naira)

        return {
            "schedule": schedule,
            "hourly_state": hourly_state,
            "totals": {
                "total_solar_kwh": round(total_solar, 2),
                "total_load_kwh": round(total_load, 2),
                "total_grid_kwh": round(total_grid_kwh, 2),
                "total_savings_naira": savings,
            },
        }
