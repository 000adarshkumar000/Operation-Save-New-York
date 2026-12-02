# Operation: Save New York

A centralized MERN emergency response and disaster management platform built for **Dev or Die (Web Development Track)**.

Emergency incidents across New York City are reported by citizens or field staff, automatically scored into colour-coded triage levels (`RED`, `ORANGE`, `YELLOW`, `GREEN`), matched to specialized response teams, dispatched without double-booking, and tracked through live resolution.

---

## Features

### Stage 1 — Core Emergency Command Platform
- **Role-Based Access Control (JWT + bcrypt)**
  - **Reporter**: Submits validated incident reports and tracks only their own submissions.
  - **Coordinator**: Views the full priority board, confirms or overrides triage levels, acknowledges RED alarms, dispatches free teams, filters/searches incidents, and inspects analytics.
  - **Responder**: Views only incidents assigned to their response team and updates live progress (`In Progress`, `Resolved`).
- **Deterministic Triage Engine (`server/services/triageEngine.js`)**
  - Scores incidents from type, `peopleAffected`, spread risk (`canSpread`), severity, vulnerable populations (`pregnant`, `child`, `elderly`, `trapped`), and waiting time.
  - Automatically escalates unresolved incidents by one triage level when waiting time exceeds `TRIAGE_ESCALATION_MINUTES`.
  - Coordinators can override suggested triage levels at any time with audit logging.
- **Team Matcher & Double-Booking Prevention (`server/services/teamMatcher.js`)**
  - Suggests appropriate units across all 8 team types (`Ambulance/EMS`, `Fire brigade`, `Paramedic unit`, `Search and rescue`, `Hazmat`, `Police/traffic control`, `Disaster response team`, `Utility crew`).
  - Atomic check-and-set dispatch prevents two coordinators from assigning the same `busy` unit simultaneously.
  - Marking an incident `Resolved` automatically releases all assigned teams back to `free`.
- **Coordinator Priority Board & Audible RED Alarms**
  - Sorted by triage priority (`RED > ORANGE > YELLOW > GREEN`) then longest waiting time.
  - Unacknowledged `RED` incidents flash visually, trigger a Web Audio API alarm chime, and re-alert every 45 seconds until acknowledged.
  - Accessible badges combine distinct colours, icons, and text labels.

### Stage 2 — Real-Time, Mapping, Duplicate Guard & Analytics
- **Socket.io Real-Time Feed**: Authenticated WebSocket rooms push new incidents, status changes, team dispatches, and instant `RED` emergency alerts to coordinators and assigned responders.
- **Interactive NYC Map (React Leaflet + OpenStreetMap)**: Plots colour-coded incident markers across the five boroughs with live click-to-inspect popups.
- **Duplicate Report Detection (`server/services/duplicateDetector.js`)**: Checks recent active incidents of the same type using Haversine GPS distance and street-address similarity to warn reporters before submitting duplicate calls.
- **Analytics & Predictive Hotspots (Chart.js)**: Visualizes triage breakdown, category volumes, average dispatch/resolution times, hourly trends, borough hotspots, and recency-weighted predictive hotspot risk rankings.

---

## Architecture Diagram

```mermaid
flowchart TD
  Client["React + Vite + Tailwind UI\n(Leaflet Map, Chart.js, Web Audio)"]
  AuthMW["JWT & RBAC Middleware\n(helmet, cors, rate-limit, validator)"]
  API["Express Controllers\n(Auth, Incidents, Teams, Analytics)"]
  Triage["Triage Engine\n(Pure Scoring + Wait Escalation)"]
  Matcher["Team Matcher\n(8 NYC Specialties)"]
  Dup["Duplicate Detector\n(Haversine + Address Similarity)"]
  Socket["Socket.io Event Hub\n(Role & Team Rooms)"]
  DB[("MongoDB / Mongoose\n(User, Team, Incident)")]

  Client -- "REST /api/*" --> AuthMW
  Client <-- "WebSocket /socket.io" --> Socket
  AuthMW --> API
  API --> Triage
  API --> Matcher
  API --> Dup
  API --> Socket
  API --> DB
```

---

## Folder Structure

```text
.
├── server/
│   ├── config/         # Environment & MongoDB connection (with in-memory dev fallback)
│   ├── controllers/    # Auth, Incident, Team, and Analytics route handlers
│   ├── middleware/     # JWT/RBAC guard, express-validator handler, central error handler
│   ├── models/         # Mongoose schemas: User, Team, Incident
│   ├── routes/         # Express route definitions + validation chains
│   ├── seed/           # Seed script with demo users, 10 teams, and sample NYC incidents
│   ├── services/       # triageEngine, teamMatcher, duplicateDetector, socketService
│   ├── tests/          # Unit tests + Stage 1 & Stage 2 integration tests
│   └── utils/          # Constants, AppError, asyncHandler
└── client/
    └── src/
        ├── components/ # SidebarLayout, ProtectedRoute, SummaryCards, Triage/Status badges
        ├── context/    # AuthContext, ToastContext, SocketContext
        ├── hooks/      # useRedAlertMonitor (audible RED re-alert timer)
        ├── pages/      # Login, Reporter, Report Form, Coordinator Board, Detail, Teams, Responder, Map, Analytics
        ├── services/   # Axios API client
        └── utils/      # Constants, formatting helpers, Web Audio API alert synthesizer
```

---

## Setup Instructions

### Prerequisites
- Node.js 20+ and npm
- MongoDB (local or Atlas), **or** use the built-in `USE_IN_MEMORY_DB=true` dev mode for zero-setup hackathon demos.

### 1. Configure Environment Variables
Copy the example environment files:

```bash
cp server/.env.example server/.env
cp client/.env.example client/.env
```

Key variables in `server/.env`:
| Variable | Description | Default |
|---|---|---|
| `PORT` | Express API & Socket.io port | `5000` |
| `MONGODB_URI` | MongoDB connection URI | `mongodb://127.0.0.1:27017/operation_save_ny` |
| `USE_IN_MEMORY_DB` | Start local `mongodb-memory-server` & auto-seed on boot | `true` |
| `JWT_SECRET` | Secret key used to sign JWT tokens | *(set a strong secret)* |
| `JWT_EXPIRES_IN` | Token lifetime | `12h` |
| `CLIENT_URL` | Allowed CORS frontend origin(s) | `http://localhost:5173` |
| `TRIAGE_ESCALATION_MINUTES` | Minutes before unresolved incident escalates 1 level | `10` |
| `RED_REALERT_SECONDS` | Re-alert cadence for unacknowledged RED calls | `45` |

### 2. Install Dependencies

```bash
cd server && npm install
cd ../client && npm install
```

### 3. Seed Database (for persistent MongoDB)
If `USE_IN_MEMORY_DB=false` and you are connected to MongoDB:

```bash
cd server && npm run seed
```
*(When `USE_IN_MEMORY_DB=true`, `server.js` automatically seeds the in-memory database on startup.)*

### 4. Run Tests

```bash
cd server && npm test
```

### 5. Run the Application

In terminal 1 (Backend):
```bash
cd server && npm run dev
```

In terminal 2 (Frontend):
```bash
cd client && npm run dev
```

Open **http://localhost:5173** in your browser.

---

## Demo Accounts

All seeded demo accounts use password: **`Password123!`**

| Role | Email | Notes |
|---|---|---|
| **Coordinator** | `coordinator@ny.gov` | Full priority board, dispatch, triage override, map, analytics |
| **Reporter** | `reporter@ny.gov` | Report incidents & track own submissions |
| **Responder (Fire)** | `responder.fire@ny.gov` | Assigned to `Engine 14 - Midtown Fire` |
| **Responder (EMS)** | `responder.ems@ny.gov` | Assigned to `EMS Unit 101 - Bellevue` |
| **Responder (Rescue)** | `responder.rescue@ny.gov` | Assigned to `USAR Task Force 1` |

---

## Demo Walkthrough

1. **Sign in as Reporter (`reporter@ny.gov`)**:
   - Open **Report Emergency** and click **Fill Demo: Pregnancy (GREEN)**, then submit.
   - Verify it scores **GREEN** and suggests **Ambulance/EMS** (1 unit).
   - Open **Report Emergency** again, click **Fill Demo: Building Fire (RED)**, and submit.
   - Verify it scores **RED** and suggests **Fire brigade**, **Ambulance/EMS**, **Paramedic unit**, **Police/traffic control**, and **Search and rescue**.
2. **Sign in as Coordinator (`coordinator@ny.gov`)**:
   - Observe the flashing **RED Alert** banner and audible emergency alarm on the Priority Board.
   - Open the building-fire incident, inspect suggested teams, and dispatch free units (`Engine 14 - Midtown Fire`, `EMS Unit 101 - Bellevue`).
   - Verify dispatched teams switch to **busy** and cannot be double-booked onto another incident.
   - Explore **NYC Live Map** (colour-coded Leaflet markers) and **Analytics** (Chart.js metrics & predictive hotspots).
3. **Sign in as Responder (`responder.fire@ny.gov`)**:
   - View the assigned building fire on **Team Assignments**.
   - Click **Mark In Progress**, then **Mark Resolved**.
   - Check **Unit Status** / Coordinator **Response Teams** to confirm `Engine 14 - Midtown Fire` and `EMS Unit 101 - Bellevue` automatically return to **free**.
