# Farmcall

![Python](https://img.shields.io/badge/Python-3.12-3776AB?style=flat-square&logo=python&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-0.162.0-009688?style=flat-square&logo=fastapi&logoColor=white)
![React](https://img.shields.io/badge/React-18.2-61DAFB?style=flat-square&logo=react&logoColor=black)
![Vite](https://img.shields.io/badge/Vite-5.1-646CFF?style=flat-square&logo=vite&logoColor=white)
![SQLAlchemy](https://img.shields.io/badge/SQLAlchemy-2.0-D71F00?style=flat-square)
![MySQL](https://img.shields.io/badge/MySQL-PyMySQL-4479A1?style=flat-square&logo=mysql&logoColor=white)
![License](https://img.shields.io/badge/License-Not%20Specified-lightgrey?style=flat-square)

**Farmcall is a voice-based weather and broadcast alert system that helps farming communities receive important information in an easy-to-understand way, protecting their livelihoods, crops, and lives.**

---

## Table of Contents

- [Overview & Problem Statement](#overview--problem-statement)
- [Demo & Visual Preview](#demo--visual-preview)
- [Features](#features)
- [System Architecture](#system-architecture)
- [Tech Stack](#tech-stack)
- [Quick Start & Installation](#quick-start--installation)
- [Usage & Configuration](#usage--configuration)
- [Project Structure](#project-structure)
- [Contributing](#contributing)
- [Roadmap](#roadmap)
- [License](#license)

---

## Overview & Problem Statement

Rural farming communities often miss time-critical weather warnings and local emergency announcements due to literacy barriers, complex technical terminology, or missed text alerts.

Farmcall bridges this communication gap by turning real-time meteorological forecasts and village-level emergency notices into warm, natural, spoken phone calls in the farmer's preferred regional language (`English`, `Telugu`, `Tamil`, `Hindi`, `Kannada`, and `Malayalam`). When a voice call fails, Farmcall automatically falls back to sending a concise two-line SMS alert so vital guidance still reaches the farmer.

---

## Demo & Visual Preview

> **Note:** Replace the placeholders below with screenshots or screen recordings from your deployment.

| Preview | Description |
| :--- | :--- |
| `![Dashboard Overview](./docs/screenshots/dashboard.png)` | Unified monitoring dashboard showing registered farmers, weather alerts, and broadcast call metrics. |
| `![Weather & Broadcast Alerts](./docs/screenshots/alerts.png)` | Interactive tabs for Test Calls, Village-Based Calling, Call All Farmers, and Call History. |
| `![Call Automation Scheduler](./docs/screenshots/automation.png)` | IST scheduler for configuring daily (time) and weekly (date + time) automated calls. |
| `![Live Call Demo GIF](./docs/screenshots/demo.gif)` | End-to-end walkthrough: farmer registration, alert generation, voice synthesis, and Twilio delivery. |

---

## Features

### A. Emergency Broadcast Alerts
- Deliver urgent voice announcements directly to farmers' mobile phones.
- Designed to support critical village-level situations, including:
  - Elephant and wildlife movement warnings.
  - Electricity power-cut notifications.
  - Gram Panchayat / Gram Sachivalayam public announcements.
  - Other urgent community safety and agricultural notices.
- Translates administrator messages into farmer-friendly spoken scripts before synthesizing speech and initiating calls.

### B. Weather Alerts
- **Daily Weather Alerts:** Evaluates 72-hour hourly forecast data (`rainIntensity`, `temperature`, `dewPoint`, `weatherCode`) via Tomorrow.io to trigger urgent daily rain and crop-protection advisories.
- **Weekly Weather Forecasts:** Generates multi-day outlook summaries (`temperatureMin`, `temperatureMax`, `rainAccumulationSum`, `precipitationProbabilityMax`) to help farmers plan spraying, harvesting, and drainage work.
- Converts raw forecasts into conversational regional-language voice scripts instead of technical charts.

### C. Automated Voice Notifications
- Persisted IST (`Asia/Kolkata`) scheduling stored in the `automate_schedules` database table.
- **Daily Automation:** Time-based trigger (`HH:MM` IST) that runs `handle_rain_all_farmers_alert` automatically each day.
- **Weekly Automation:** Date and time trigger (`YYYY-MM-DD` + `HH:MM` IST) that runs `handle_weekly_all_farmers_alert` starting on the selected date and repeating weekly.

### D. Flexible Calling System
Both Weather Alerts and Emergency Broadcast workflows support three targeting modes:
- **Test Call:** Stateless single-recipient call using input farmer details and address (resolved via LocationIQ for weather tests) without requiring database records.
- **Village-Based Calling:** Queries registered farmers matching a specified `village_or_street` (case-insensitive match) and delivers localized calls.
- **Call Everyone:** Iterates across all farmers stored in `farmer_data`, using saved coordinates (for weather) and each farmer's preferred language.

### E. Call History & Dashboard
- Dedicated call tracking tables (`weather_call_history` and `broadcast_call_history`) capture initiated calls (`CallSid`), status updates, call duration (`CallDuration`), emergency messages, and generated spoken transcripts.
- Twilio webhook endpoints (`/weather-alerts/webhook/call-status` and `/broadcast-alerts/webhook/call-status`) update delivery status and automatically send a two-line SMS fallback when a call status transitions to `failed`.
- React admin dashboard summarizes total farmers, call completion rates, average duration, recent call logs, and expandable transcripts.

---

## System Architecture

```mermaid
flowchart TD
    Admin["Administrator (React + Vite UI)"] -->|JWT Auth| API["FastAPI Backend"]

    subgraph Triggers ["Trigger & Scheduling Layer"]
        ManualWeather["Weather Alerts Router<br/>(/weather-alerts)"]
        ManualBroadcast["Broadcast Alerts Router<br/>(/broadcast-alerts)"]
        Scheduler["Automate Scheduler<br/>(/automate/daily & /weekly)"]
    end

    API --> ManualWeather
    API --> ManualBroadcast
    API --> Scheduler
    Scheduler -->|Scheduled IST Run| ManualWeather

    subgraph DataLayer ["MySQL Database (SQLAlchemy)"]
        FarmersDB[("farmer_data")]
        ScheduleDB[("automate_schedules")]
        WeatherHist[("weather_call_history")]
        BroadcastHist[("broadcast_call_history")]
    end

    Scheduler <-->|Persist / Read Schedules| ScheduleDB
    ManualWeather -->|Farmer & Village Selection| FarmersDB
    ManualBroadcast -->|Farmer & Village Selection| FarmersDB

    subgraph Pipeline ["AI & Telephony Pipeline"]
        Geo["LocationIQ Geocoding<br/>(Address -> Lat/Lon)"]
        WeatherAPI["Tomorrow.io Weather API<br/>(Hourly & Daily Forecasts)"]
        Agronomy["Agronomic Rule Engine<br/>(Daily & Weekly Decision)"]
        LLM["Groq LLM (openai/gpt-oss-20b)<br/>Multilingual Spoken Script"]
        TTS["Murf AI TTS<br/>(MP3 Audio URL)"]
        TwilioCall["Twilio Voice Call<br/>(Play Audio)"]
        TwilioSMS["Twilio SMS Fallback<br/>(2-Line Summary)"]
    end

    ManualWeather --> Geo --> WeatherAPI --> Agronomy --> LLM
    ManualBroadcast -->|Emergency Message| LLM
    LLM --> TTS --> TwilioCall

    TwilioCall -->|Status Callback Webhook| ManualWeather
    TwilioCall -->|Status Callback Webhook| ManualBroadcast
    ManualWeather -->|Update Status & Duration| WeatherHist
    ManualBroadcast -->|Update Status & Duration| BroadcastHist
    ManualWeather -->|On Call Failed| TwilioSMS
    ManualBroadcast -->|On Call Failed| TwilioSMS

    WeatherHist -->|GET /call-history| Admin
    BroadcastHist -->|GET /call-history| Admin
```

---

## Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Backend** | Python 3.12, FastAPI (`0.162.0`), Uvicorn (`0.54.0`), Pydantic (`2.13.5`), `pydantic-settings` |
| **Database & ORM** | MySQL, SQLAlchemy (`2.0.42`), PyMySQL (`1.1.2`), `cryptography` |
| **Authentication & Email** | PyJWT (`2.13.0`), `pwdlib[argon2]` (`0.3.1`), `fastapi-mail` (`1.6.8`) |
| **External Integrations** | `httpx` (`0.28.1`), `langchain-core` & `langchain-groq`, Tomorrow.io, LocationIQ, Murf AI, Twilio (`9.11.0`) |
| **Frontend** | React (`18.2.0`), Vite (`5.1.0`), React Router DOM (`6.22.0`), custom CSS |

---

## Quick Start & Installation

### Prerequisites

- **Python** `3.12+`
- **Node.js** `18+` (tested with Node `v22.x`) and `npm`
- **MySQL** Server running locally or remotely
- API credentials for **LocationIQ**, **Tomorrow.io**, **Groq**, **Murf AI**, and **Twilio** (plus SMTP credentials if testing registration emails)

- **Docker** (optional, for containerized backend deployment using `backend/Dockerfile`)

### 1. Clone the Repository

```bash
git clone <your-repository-url>
cd Farmcall2.0
```

### 2. Database Configuration

Create an empty MySQL database (for example, `farmcall`):

```sql
CREATE DATABASE farmcall CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
```

Tables (`users_table`, `farmer_data`, `weather_call_history`, `broadcast_call_history`, and `automate_schedules`) are automatically created at application startup via `Base.metadata.create_all(bind=engine)` in `backend/src/main.py`.

If using **TiDB Cloud**, place the CA certificate at `backend/src/isrgrootx1.pem` (already included) — `backend/src/utils/db.py` automatically configures `ssl_ca`, `ssl_verify_cert`, and `ssl_verify_identity` when connecting to TiDB Cloud.

### 3. Backend Setup (FastAPI)

Create and activate a virtual environment inside `backend/`, install dependencies from `backend/src/requirements.txt`, configure `backend/src/.env`, and start Uvicorn from `backend/`.

**Windows (PowerShell):**

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r src/requirements.txt
uvicorn src.main:app --reload
```

**macOS / Linux:**

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r src/requirements.txt
uvicorn src.main:app --reload
```

> Always run `uvicorn src.main:app --reload` from the `backend/` directory so internal `src.*` imports resolve correctly.

- FastAPI server: `http://127.0.0.1:8000`
- Interactive Swagger docs: `http://127.0.0.1:8000/docs`

#### Option B: Run Backend with Docker

Build and run the backend container from the `backend/` directory (`.dockerignore` excludes `.env`, `.venv/`, caches, and logs while keeping `src/isrgrootx1.pem`):

```bash
cd backend
docker build -t my-farmcall .
docker run -d --name farmcall-backend --env-file src/.env -e PORT=8000 -p 8000:8000 my-farmcall
```

> `backend/src/utils/settings.py` automatically strips whitespace and outer quotes passed by `docker run --env-file`.

### 4. Frontend Setup (React + Vite)

In a new terminal window:

```bash
cd frontend
npm install
npm run dev
```

- Vite dev server: `http://localhost:5173`
- By default, frontend requests target the hosted backend at `https://farmcall2-o.onrender.com`. Set `VITE_API_BASE_URL` in `frontend/.env` to override it (for example, `http://127.0.0.1:8000` for local backend development).

---

## Usage & Configuration

### Environment Variables

> **Note:** No `.env.example` file is currently committed in the repository. Create `backend/src/.env` using the template below before starting the backend (never commit real secrets).

```env
# Database & JWT Authentication
DATABASE_URL=mysql+pymysql://<db_user>:<db_password>@localhost:3306/farmcall
SECRET_KEY=<your-jwt-secret-key>
ALGORITHM=HS256
EXP_TIME=60

# External AI, Weather, Geolocation & Telephony APIs
LOCATIONIQ_API_KEY=<your-locationiq-api-key>
TOMORROW_API_KEY=<your-tomorrow-io-api-key>
GROQ_API_KEY=<your-groq-api-key>
MURF_API_KEY=<your-murf-api-key>
TWILIO_ACCOUNT_SID=<your-twilio-account-sid>
TWILIO_AUTH_TOKEN=<your-twilio-auth-token>
TWILIO_PHONE_NUMBER=<your-twilio-e164-number>
TWILIO_STATUS_CALLBACK_URL=<https-public-url>/weather-alerts/webhook/call-status

# SMTP Registration Email (Required for /user/register)
MAIL_USERNAME=<smtp-username>
MAIL_PASSWORD=<smtp-password>
MAIL_FROM=<sender-email>
MAIL_PORT=587
MAIL_SERVER=smtp.gmail.com
MAIL_FROM_NAME=Farmcall
```

Optional frontend environment file (`frontend/.env`):

```env
VITE_API_BASE_URL=https://farmcall2-o.onrender.com
```

---

### API Endpoints

Protected endpoints require `Authorization: Bearer <jwt_token>`.

| Module | Method & Path | Auth | Purpose |
| :--- | :--- | :--- | :--- |
| **Health** | `GET /health/database` | No | Verify MySQL connectivity (`SELECT 1`). |
| **Users** | `POST /user/register` | No | Register an admin user and send confirmation email. |
| **Users** | `POST /user/login` | No | Authenticate user and return `token`. |
| **Farmers** | `POST /farmers/register_farmer` | Yes | Register a farmer and geocode address via LocationIQ. |
| **Farmers** | `GET /farmers/` | Yes | List all farmers registered by the authenticated user. |
| **Farmers** | `GET /farmers/{farmer_id}` | Yes | Retrieve a single farmer by ID. |
| **Farmers** | `PUT /farmers/{farmer_id}` | Yes | Update farmer details or coordinates. |
| **Farmers** | `DELETE /farmers/{farmer_id}` | Yes | Delete a farmer record. |
| **Weather Alerts** | `POST /weather-alerts/daily/test` | Yes | Trigger a stateless daily rain test call. |
| **Weather Alerts** | `POST /weather-alerts/daily/call-all` | Yes | Trigger daily rain alerts for all farmers in DB. |
| **Weather Alerts** | `POST /weather-alerts/daily/call-by-village` | Yes | Trigger daily rain alerts for farmers in a village. |
| **Weather Alerts** | `POST /weather-alerts/weekly/test` | Yes | Trigger a stateless weekly forecast test call. |
| **Weather Alerts** | `POST /weather-alerts/weekly/call-all` | Yes | Trigger weekly forecast alerts for all farmers in DB. |
| **Weather Alerts** | `POST /weather-alerts/weekly/call-by-village` | Yes | Trigger weekly forecast alerts for farmers in a village. |
| **Weather Alerts** | `GET /weather-alerts/call-history` | Yes | Retrieve weather call history joined with farmer names. |
| **Weather Alerts** | `POST /weather-alerts/webhook/call-status` | Twilio | Update call status/duration and send SMS on failure. |
| **Broadcast Alerts** | `POST /broadcast-alerts/test` | Yes | Trigger a stateless emergency broadcast test call. |
| **Broadcast Alerts** | `POST /broadcast-alerts/call-all` | Yes | Broadcast an emergency message to all farmers in DB. |
| **Broadcast Alerts** | `POST /broadcast-alerts/call-by-village` | Yes | Broadcast an emergency message to a specific village. |
| **Broadcast Alerts** | `GET /broadcast-alerts/call-history` | Yes | Retrieve broadcast call history joined with farmer names. |
| **Broadcast Alerts** | `POST /broadcast-alerts/webhook/call-status` | Twilio | Update broadcast status/duration and send SMS on failure. |
| **Automation** | `GET /automate/status` | Yes | Retrieve persisted daily and weekly schedule configs. |
| **Automation** | `POST /automate/daily` | Yes | Schedule automatic daily weather calls (`HH:MM` IST). |
| **Automation** | `POST /automate/weekly` | Yes | Schedule automatic weekly calls (`YYYY-MM-DD` + `HH:MM` IST). |

---

### Example Requests & Responses

#### 1. Register a Farmer (`POST /farmers/register_farmer`)

**Request:**

```json
{
  "farmer_name": "Ramesh Kumar",
  "gender": "Male",
  "phone_number": "9876543210",
  "language": "Telugu",
  "village_or_street": "Singarapuram",
  "mandal_or_city": "Palasa",
  "district": "Srikakulam",
  "state": "Andhra Pradesh",
  "pincode": "532221"
}
```

**Response (`201 Created`):**

```json
{
  "id": 1,
  "farmer_name": "Ramesh Kumar",
  "gender": "Male",
  "phone_number": "9876543210",
  "language": "Telugu",
  "village_or_street": "Singarapuram",
  "mandal_or_city": "Palasa",
  "district": "Srikakulam",
  "state": "Andhra Pradesh",
  "pincode": "532221",
  "latitude": 18.7725,
  "longitude": 84.4101,
  "user_id": 1,
  "created_at": "2026-12-14T10:00:00Z"
}
```

#### 2. Trigger a Broadcast Alert by Village (`POST /broadcast-alerts/call-by-village`)

**Request:**

```json
{
  "village_name": "Singarapuram",
  "emergency_message": "Wild elephants have been spotted near Singarapuram fields. Stay indoors after dusk and avoid forest borders."
}
```

#### 3. Schedule Automated Daily & Weekly Calls

**Daily (`POST /automate/daily`):**

```json
{
  "call_time": "07:00"
}
```

**Weekly (`POST /automate/weekly`):**

```json
{
  "schedule_date": "2026-12-21",
  "call_time": "08:30"
}
```

**Response (`200 OK`):**

```json
{
  "status": "scheduled",
  "mode": "weekly",
  "call_time": "08:30",
  "schedule_date": "2026-12-21",
  "day_of_week": "Monday",
  "next_run_at": "2026-12-21T08:30:00+05:30",
  "is_active": true,
  "timezone": "Asia/Kolkata"
}
```

---

## Project Structure

```text
Farmcall2.0/
├── .gitignore                                # Git ignore rules for secrets, DBs, caches, and build artifacts
├── AGENTS.md                                 # Development conventions & repository guidelines
├── README.md                                 # Project documentation
├── backend/
│   ├── Dockerfile                            # Python 3.12-slim backend container image
│   ├── .dockerignore                         # Excludes .venv, .env, caches, and logs from Docker context
│   └── src/
│       ├── main.py                           # FastAPI app initialization, CORS, table creation, router mounting
│       ├── requirements.txt                  # Python dependencies manifest
│       ├── isrgrootx1.pem                    # ISRG Root X1 CA certificate for TiDB Cloud TLS
│       ├── utils/
│       │   ├── db.py                         # SQLAlchemy engine, SessionLocal, Base, get_db()
│       │   ├── mail.py                       # FastMail SMTP setup & confirmation email sender
│       │   └── settings.py                   # Pydantic BaseSettings reading backend/src/.env
│       ├── integrations/
│       │   ├── geolocation/location.py       # LocationIQ forward geocoding (address -> lat/lon)
│       │   ├── weather_provider/weather.py   # Tomorrow.io 72h hourly & daily forecast client
│       │   ├── llm_transcription_summary/llm.py # Groq LLM spoken script generator & TTS sanitizer
│       │   ├── speech/tts.py                 # Murf AI text-to-speech synthesis
│       │   ├── telephony/call.py             # Twilio outbound voice call & status callback trigger
│       │   └── messaging/message.py          # Twilio SMS fallback sender
│       └── modules/
│           ├── auth/authentication.py        # JWT Bearer token verification dependency
│           ├── health_check/health.py        # GET /health/database endpoint
│           ├── users/                        # User registration, login, password hashing, JWT issuance
│           ├── register_farmers/             # Farmer CRUD routes, DTOs, ORM model (farmer_data)
│           ├── weather_alerts/               # Daily & weekly weather alert flows, business rules, call history
│           ├── broadcast_alerts/             # Emergency broadcast flows, Twilio webhooks, call history
│           └── automate/                     # Daily & weekly IST schedule persistence and async task runner
└── frontend/
    ├── package.json                          # React + Vite scripts & dependencies
    ├── vite.config.js                        # Vite configuration
    └── src/
        ├── App.jsx                           # Public & protected routes
        ├── index.css                         # Global CSS variables & shared tokens
        ├── utils/api.js                      # Centralized fetch helper & error extraction
        ├── context/AuthContext.jsx           # JWT auth context & persistence
        ├── layout/                           # DashboardLayout, DashboardNavbar, Sidebar
        ├── components/                       # AlertTabs, CallHistoryPanel, Carousel, Navbar, ProtectedRoute
        └── pages/                            # Home, About, Contact, Login, Signup, Dashboard, Farmers, WeatherAlerts, Broadcast, Automation
```

---

## Contributing

Contributions, bug reports, and documentation improvements are welcome.

1. **Report Bugs or Suggest Improvements:** Open an issue describing the expected behavior, observed behavior, and steps to reproduce (do not include `.env` secrets or personal phone numbers/PII in issues).
2. **Branching:** Fork the repository and create a focused branch from `main`:
   - Features: `git checkout -b feature/<short-description>`
   - Bug fixes: `git checkout -b fix/<short-description>`
3. **Code Quality:**
   - Run backend commands from `backend/` (`uvicorn src.main:app --reload`) and use `src.`-prefixed imports.
   - Verify frontend builds cleanly via `npm run build` inside `frontend/`.
   - Update `backend/src/requirements.txt` if introducing new Python packages.
4. **Pull Requests:** Keep PRs scoped to a single change, include clear testing notes, and verify no sensitive files (`backend/src/.env`, `*.sql`, `*.db`, `*.log`) are staged.

---

## Roadmap

Realistic upcoming improvements not yet implemented in the current codebase:

- **Expanded Regional Language Support:** Add more Indian regional languages and localized voice profiles beyond the currently supported 6 languages.
- **Emergency Alert Category Presets:** Quick-select templates in the Broadcast UI for wildlife intrusion, power outages, and Panchayat circulars.
- **Improved Delivery Tracking & Retries:** Persist Twilio SMS fallback delivery status (`sms_status`) and configurable retry policies for `busy` or `no-answer` calls.
- **Advanced Analytics & Reporting:** Date-range filtering, village-level delivery heatmaps, and CSV/PDF report exports from the Dashboard.
- **Additional Weather Data Sources:** Redundant weather provider fallback alongside Tomorrow.io for improved reliability.
- **Full-Stack Containerization & Environment Templates:** Add a committed `backend/src/.env.example`, a `frontend/Dockerfile`, and a root `docker-compose.yml` for one-command multi-service deployment.

---

## License

No `LICENSE` file is currently included in this repository. All rights reserved by the project author unless a license file is added later.
