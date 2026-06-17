# Bank of Baroda (BOB) Identity Trust, Protection & Safety Engine

A real-time behavioral identity trust engine built for digital banking. The system continuously scores every user session on a `0–100` scale using behavioral, device, network, and transaction signals. High-risk sessions trigger adaptive response actions (seamless access, step-up authentication, soft-blocking, or hard session termination) dynamically.

## 🚀 Features

- **Continuous Behavioral Scoring**: Tracks keystroke intervals and touch/tap cadences locally using Z-score statistics.
- **Zero Third-Party Costs**: Runs completely locally on open-source libraries (`scikit-learn`, `sqlite3`, `FastAPI`). No cloud ML API fees.
- **Attack Simulation Dashboard**: Built-in test console simulating SIM Swap / New Device connection, Automated KYC Bot Onboarding, and Insider Misuse.
- **Real-Time WebSockets**: Live score updates, telemetry gauges, and events streamed instantly to the frontend.
- **Interactive Telemetry**: Live interactive SVG charts tracking user behavior over time.

---

## 📂 Project Structure

```text
identity-trust/
├── backend/
│   ├── main.py              # FastAPI WebSockets and API endpoints
│   ├── risk_engine.py       # Z-score statistical engine & adaptive response rules
│   ├── scenarios.py         # Cyberattack simulator logic
│   ├── models.py            # SQLite schema initialization
│   ├── ws_manager.py        # Websocket routing manager
│   └── db.sqlite            # Local SQL database (auto-created)
├── frontend/
│   ├── src/
│   │   ├── App.jsx          # User event listener + layout assembly
│   │   ├── Dashboard.jsx    # Real-time SVG dials, telemetry widgets, logs
│   │   ├── SignalPanel.jsx  # Individual signal cards mapping baseline deviations
│   │   ├── ScenarioBar.jsx  # Interactive attack triggers & session control
│   │   ├── useSocket.js     # Custom WebSockets hook
│   │   ├── main.jsx         # App mounting point
│   │   └── index.css        # Tailwind and customized aesthetic styles
│   ├── index.html           # HTML5 structure with custom Google Fonts
│   ├── package.json         # Node packaging & dependencies
│   └── tailwind.config.js   # Tailwind custom theme setup
└── README.md                # System documentation
```

---

## 🛠️ Installation & Running Locally

### 1. Run the Backend (Python FastAPI)

Create a virtual environment, install requirements, and start the development server:

```bash
# From workspace root
python3 -m venv venv
source venv/bin/activate
pip install -r backend/requirements.txt
uvicorn backend.main:app --reload --port 8000
```

*The backend API documentation will be available at [http://localhost:8000/docs](http://localhost:8000/docs).*

### 2. Run the Frontend (Vite + React)

Install dependencies and start the Vite dev server:

```bash
# Open a new terminal
cd frontend
npm install
npm run dev
```

*Open your browser and navigate to [http://localhost:5173](http://localhost:5173).*

---

## 🛡️  Scenarios

1. **Baseline State**: Open the dashboard to see a clean user session with a **Trust Score of 100 (Green / ALLOW)**. Start typing random letters anywhere on the window (not in inputs) to see the keystroke telemetry register normal speeds.
2. **SIM Swap / New Device**: Click the simulation button. The score drops to **22 (Red / STEP-UP / HARD_BLOCK)** as the system flags a foreign IP and unrecognized device hash.
3. **KYC Bot Onboarding**: Reset the session, then trigger Onboarding Fraud. Within seconds, the score drops to **18** as rapid machine-like navigation and rapid form fill speeds (<3s) are identified.
4. **Insider Misuse**: Trigger the Insider Misuse scenario. The engine registers off-hours admin console queries and marks the session as high-risk, triggering a soft block.
