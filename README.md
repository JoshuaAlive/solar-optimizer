# ☀️ Solar Optimizer

A machine learning-based household solar energy optimization system for Nigerian homes.

Predicts solar generation using NASA weather data, forecasts household energy consumption, and intelligently schedules appliances to maximize savings and protect battery health.

## 📸 Architecture

```
┌─────────────────┐     ┌──────────────────┐     ┌─────────────────────┐
│  React Frontend │────▶│  NestJS Backend   │────▶│  Python ML Engine   │
│  (Port 5173)    │     │  (Port 3000)      │     │  (Port 8000)        │
│                 │◀────│                   │◀────│                     │
│  TailwindCSS    │     │  SQLite + TypeORM │     │  FastAPI            │
│  Recharts       │     │  JWT Auth         │     │  LSTM Solar Forecast│
│  Dark Theme     │     │  Axios            │     │  Random Forest Load │
└─────────────────┘     └──────────────────┘     │  DQN Scheduler      │
                                                 └─────────────────────┘
```

## 🧠 ML Pipeline

1. **NASA Data Fetch** — Fetches real-time solar irradiance & weather
2. **LSTM Solar Forecast** — Predicts 24h solar generation (kW)
3. **Random Forest Load** — Predicts 24h household consumption (kW)
4. **DQN Scheduler** — Optimizes appliance schedule for max savings

Trained models auto-detect; heuristic fallbacks built-in.

## 🚀 Quick Start

### Prerequisites
- Node.js 20+
- Python 3.11+
- npm

### 1. ML Engine
```bash
cd ml-service
pip install -r requirements.txt
python main.py
```

### 2. Backend
```bash
cd backend
npm install
npm run start:dev
```

### 3. Frontend
```bash
cd frontend
npm install
npm run dev
```

Open **http://localhost:5173**

### 4. Configure
- Register an account
- Go to **Settings** → configure solar panel, battery, city, appliances
- Go to **Dashboard** → click **Run Pipeline Now**

## 🔧 Recent Updates

- Restored the missing `data/` directory (`nasa_fetcher.py`, `household_model.py`, `synthetic_dataset.py`) for the ML Engine.
- Patched `nasa_fetcher.py` with missing helper methods (`get_solar_irradiance_profile`, `_synthetic_clear_sky_curve`).
- Patched `household_model.py` with the missing `get_24h_profile` method.
- Fixed a `KeyError` payload bug between the NestJS backend and Python ML Engine to ensure smooth pipeline execution.

## 🎨 Features

- 🌤️ **Solar forecast** — 24h line chart with NASA data or synthetic curve
- 🔋 **Battery tracking** — Real-time battery state area chart
- 📊 **Appliance schedule** — Color-coded 24h grid (click to override)
- 💰 **Savings analytics** — Daily, monthly & yearly projections
- ⚡ **Manual override** — Change power source with cost impact preview
- 🔔 **Smart notifications**
- 🌙 **Dark theme** — Mobile responsive

## 🏠 Simulated Household (Default)

| Appliance | Power | Priority | Deferrable |
|---|---|---|---|
| Refrigerator | 120W | Critical | No |
| Water Pump | 750W | Medium | Yes |
| Washing Machine | 500W | Medium | Yes |
| 1.5HP AC | 1100W | Low | Yes |
| Microwave | 900W | Low | Yes |

## 🤖 Training Models (Google Colab)

Upload `ml-service/colab_train.py` to [Google Colab](https://colab.research.google.com) and run — trains all 3 models with NASA data + synthetic household data.

## 📁 Project Structure

```
solar-optimizer/
├── frontend/          # React + Vite + TailwindCSS
├── backend/           # NestJS + TypeORM + SQLite
└── ml-service/        # Python FastAPI + TensorFlow + sklearn
    ├── data/          # NASA fetcher, household model, datasets
    ├── models/        # LSTM, Random Forest, DQN agent
    └── models/saved/  # Trained model files (.keras, .pkl, .zip)
```

## 📄 License

MIT
