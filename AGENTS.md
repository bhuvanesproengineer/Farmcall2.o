# Farmcall 2.0 — Agent Guidelines

## Tech Stack

- **Language:** Python 3.12
- **API Framework & Server:** FastAPI, Uvicorn
- **Database & ORM:** SQLAlchemy 2.0 (`create_engine`, `sessionmaker`, `declarative_base`)
- **Validation & Config:** Pydantic (`BaseModel`), `pydantic-settings` (`BaseSettings`, `SettingsConfigDict`)
- **Auth & Security:** PyJWT (`jwt`) for JWT tokens, `pwdlib` (`PasswordHash.recommended()`) for password hashing
- **Email:** `fastapi-mail` (`FastMail`, `MessageSchema`, `ConnectionConfig`)
- **Planned / Configured Integrations (via `backend/src/.env` & `integrations/`):** Tomorrow.io (weather), OpenRouter (LLM), Murf (speech), LocationIQ (geolocation), Twilio (telephony/messaging)
- **Frontend:** React 18, Vite 5, React Router v6, JavaScript/JSX, custom CSS design system (`frontend/`)

## Commands Used

Always run backend commands from the `backend/` directory so Python resolves `src.*` imports properly:

```powershell
# Start the FastAPI development server (from backend/)
uvicorn src.main:app --reload

# Verify application imports without starting the server (from backend/)
python -c "import src.main"
```

> **Note:** Do not run `uvicorn main:app` from `backend/src/`, as all internal modules use `src.`-prefixed imports. Also note that `backend/src/requirements.txt` is currently empty.

## Project Structure

```text
Farmcall2.0/
├── AGENTS.md
├── frontend/                              # React 18 + Vite 5 frontend application
└── backend/
    └── src/
        ├── .env                           # Environment variables (DB, JWT, external APIs)
        ├── .gitignore
        ├── main.py                        # FastAPI app initialization, DB table creation, router mounting
        ├── requirements.txt               # Dependency manifest (currently empty)
        ├── utils/
        │   ├── settings.py                # Pydantic BaseSettings loading backend/src/.env
        │   ├── db.py                      # SQLAlchemy engine, SessionLocal, Base, get_db()
        │   └── mail.py                    # FastMail SMTP configuration & async send_email()
        ├── modules/
        │   ├── auth/
        │   │   └── authentication.py      # is_authenticated FastAPI dependency (JWT verification)
        │   ├── health_check/
        │   │   └── health.py              # GET /health/database endpoint
        │   ├── users/
        │   │   ├── __init__.py
        │   │   ├── router.py              # /user/register, /user/login routes (user_router)
        │   │   ├── controllers.py         # Registration, email trigger, password verify, JWT issuance
        │   │   ├── dtos.py                # Pydantic schemas (UserSchema, UserResponseSchema, LoginSchema)
        │   │   └── models.py              # SQLAlchemy UserModel (users_table)
        │   ├── register_farmers/
        │   │   ├── router.py              # /farmers/register_farmer route (controllers/dtos/models empty)
        │   │   ├── controllers.py
        │   │   ├── dtos.py
        │   │   └── models.py
        │   ├── broadcast_alerts/          # Scaffolded subdirectories (all_farmer_alerts, test_alerts, village_alerts)
        │   └── weather_alerts/            # Scaffolded subdirectories (all_farmer_alerts, services, test_alerts, village_alerts)
        └── integrations/                  # Scaffolded directories (geolocation, llm_transcription_summary, messaging, speech, telephony, weather_provider)
```

## Key Patterns

- **Absolute `src.` Imports:** All internal imports must use the `src.` prefix (e.g., `from src.utils.db import get_db`, `from src.modules.users.models import UserModel`). Never use unprefixed imports like `from utils...`.
- **Environment Resolution (`backend/src/utils/settings.py`):** `Settings` uses `ENV_PATH = Path(__file__).resolve().parent.parent / ".env"` with `extra="ignore"` so `.env` resolves reliably regardless of the current working directory. Add new config fields directly to `Settings`.
- **Database Session & Schema Lifecycle (`backend/src/utils/db.py`, `backend/src/main.py`):**
  - ORM models inherit from `Base` (`declarative_base()`).
  - `Base.metadata.create_all(bind=engine)` runs at startup in `main.py`.
  - Route handlers acquire a session via `db: Session = Depends(get_db)`, which automatically rolls back on exceptions and closes in `finally`.
- **Feature Module Layout (`backend/src/modules/<feature>/`):**
  - `router.py`: Defines `<feature>_router = APIRouter(...)`, parses DTOs, injects `db` / auth dependencies, and delegates to `controllers`. Mount routers in `backend/src/main.py` via `app.include_router(...)`.
  - `dtos.py`: Pydantic `BaseModel` request/response schemas.
  - `models.py`: SQLAlchemy ORM models.
  - `controllers.py`: Business logic and database queries.
- **Route Authentication (`backend/src/modules/auth/authentication.py`):** Protect endpoints by injecting `user: UserModel = Depends(is_authenticated)`. It reads the `Authorization` bearer token, decodes the JWT using `settings.SECRET_KEY` and `settings.ALGORITHM`, checks expiration and user existence, and returns the `UserModel`.
## Guardrails & Workflow

- **Sensitive Files:** Never read, print, log, or commit `backend/src/.env`, database dumps (`*.sql`, `*.db`), or log files (`*.log`). Never log `settings`, JWT tokens, passwords, or farmer PII (names, phone numbers, coordinates).
- **Scoped Edits:** Keep changes strictly scoped to the requested task; do not refactor working modules (`auth`, `users`, `utils`) unless explicitly asked.
- **Dependencies:** Whenever adding a new third-party package, append it to `backend/src/requirements.txt`.
- **DB & Execution Style:** Endpoints and SQLAlchemy sessions use synchronous `def` with `Session` on MySQL, with explicit `String(length)` definitions on string columns.

---

## Frontend Architecture & Guidelines

### 1. Frontend Tech Stack
- **UI Library:** React `^18.2.0` (`react`, `react-dom`) with ES modules (`"type": "module"`)
- **Language:** JavaScript + JSX (`.jsx` / `.js`; `@types/react` and `@types/react-dom` are in `devDependencies` for editor support, no TypeScript setup)
- **Build Tool:** Vite `^5.1.0` (`@vitejs/plugin-react` `^4.2.1`)
- **Routing:** `react-router-dom` `^6.22.0` (`BrowserRouter`, `Routes`, `Route`, `Navigate`, `Outlet`, `NavLink`, `Link`)
- **Styling:** Plain CSS with global CSS variables in `frontend/src/index.css` and co-located component/page `.css` files (no Tailwind CSS)

### 2. Frontend Project Structure
```text
frontend/
├── index.html
├── package.json
├── vite.config.js
├── public/                                # Static assets (logo, landing/about images)
└── src/
    ├── main.jsx                           # App bootstrap (StrictMode + BrowserRouter)
    ├── App.jsx                            # Route definitions & PublicLayout
    ├── index.css                          # Global CSS variables, reset, shared button/card/input tokens
    ├── context/
    │   └── AuthContext.jsx                # AuthProvider & useAuth() hook
    ├── components/
    │   ├── Icons.jsx                      # Reusable inline SVG icon components
    │   ├── Carousel/                      # Carousel.jsx + Carousel.css
    │   ├── Navbar/                        # Public Navbar.jsx + Navbar.css
    │   └── ProtectedRoute/                # ProtectedRoute.jsx route guard
    ├── layout/
    │   ├── DashboardLayout.jsx            # Authenticated shell (DashboardNavbar + Sidebar + Outlet)
    │   ├── DashboardLayout.css
    │   ├── DashboardNavbar.jsx            # Top bar with user menu and logout
    │   └── Sidebar.jsx                    # Side navigation using NavLink
    └── pages/
        ├── Home.jsx                       # Public landing page
        ├── About/, Contact/, AiAdvisory/, AutomationBroadcast/, SmsFallback/
        ├── Login/, Signup/                # Public auth pages
        ├── Dashboard.jsx (+ .css)         # Call stats & overview
        ├── Farmers.jsx (+ .css)           # Farmer CRUD table & modals
        ├── TestCall.jsx (+ .css)          # Single test alert call form
        ├── Broadcast.jsx (+ .css)         # Broadcast alert form
        ├── Automation.jsx (+ .css)        # Daily call scheduler
        └── CallLogs.jsx (+ .css)          # Call log table with 30s auto-refresh
```
> **Note:** There are no separate `hooks/` or `services/` directories yet; API helpers and `fetch` calls currently reside inside `AuthContext.jsx` and individual page components.

### 3. Routing & Navigation
- Defined in `frontend/src/App.jsx` using `react-router-dom` v6.
- **Public Routes (`PublicLayout` with `<Navbar />` + `<Outlet />`):** `/`, `/about`, `/contact`, `/ai-advisory`, `/automation-broadcast`, `/sms-fallback`, `/login`, `/signup`.
- **Protected Dashboard Routes (`ProtectedRoute` -> `DashboardLayout`):** `/dashboard`, `/farmers`, `/test-call`, `/broadcast`, `/automation`, `/call-logs`.
- **Fallback:** `*` redirects to `/` via `<Navigate to="/" replace />`.
- **Navigation:** `Sidebar.jsx` renders `<NavLink>` items with active state styling; `Navbar.jsx` highlights routes via `location.pathname`.

### 4. API Integration
- Uses browser-native `fetch` with `Content-Type: application/json` and `Authorization: Bearer <token>` headers (no Axios or centralized API service layer yet).
- **Current Backend Mismatch Note:** Existing frontend pages target legacy paths (`/login`, `/register`, `/profile/`, `/farmers/`, `/farmcall/`, `/broadcast/alert`, `/automation/*`, `/calls/logs`, `/api/call-logs`) on port `3000` / Render. When integrating with the current FastAPI backend (`uvicorn` on port `8000`), align paths and payloads to `/user/login`, `/user/register`, `/farmers/*`, `/weather-alerts/*`, and `/broadcast-alerts/*`.

### 5. Authentication & Authorization
- Managed by `AuthProvider` and `useAuth()` in `frontend/src/context/AuthContext.jsx`.
- **Token & User Persistence:** Stores JWT in `localStorage` under `'farmcall_token'` and serialized user info under `'farmcall_user'`.
- **Flows:** `login(username, password)` saves `jwtToken` and fetches `/profile/`; `signup(name, username, password)` registers and auto-logs in; `logout()` clears state and `localStorage`.
- **Route Guard (`ProtectedRoute.jsx`):** Checks `isLoggedIn` (`Boolean(token)`) and redirects unauthenticated visitors to `/login` with `state={{ from: location }}`.

### 6. State Management
- Global auth state uses React Context (`AuthContext` / `useAuth()`).
- Page/UI state (loaded records, search filters, modal state, form inputs, loading/error banners, and the 30-second polling interval in `CallLogs.jsx`) uses local `useState` and `useEffect`. No external state library (Redux/Zustand) is used.

### 7. UI Components & Design System
- **Design Tokens (`frontend/src/index.css`):** CSS custom properties under `:root` (`--bg-page: #F8FAF7`, `--bg-surface: #FFFFFF`, `--primary-brand: #166534`, `--secondary-action: #16A34A`, `--warning-accent: #F59E0B`, `--error-accent: #DC2626`, `--font-sans: 'Inter', ...`, `--radius-sm/md/lg`, `--shadow-*`).
- **Reusable Classes & Components:** `.container`, `.section`, `.card`, `.btn-primary`, `.btn-secondary`, `.input-field`, SVG icons in `src/components/Icons.jsx`, `Navbar`, `Carousel`, `ProtectedRoute`, `DashboardLayout`, `DashboardNavbar`, and `Sidebar`.
- **Tables & Modals:** Data tables (`.farmers-table` in `Farmers.jsx`, `.logs-table` in `CallLogs.jsx`) and CRUD modals (`register`, `edit`, `delete` in `Farmers.jsx`) are implemented directly in their respective pages.

### 8. Form Handling & Validation
- Controlled components via `useState` with `<form noValidate>` and explicit JavaScript validation helpers (e.g., `validateForm()` in `Farmers.jsx` and `TestCall.jsx`, email/password checks in `Signup.jsx`, non-empty check in `Broadcast.jsx`).
- Phone inputs normalize digits and validate 10-digit Indian mobile numbers (`/^[6-9]\d{9}$/`); pincodes validate 6 digits (`/^\d{6}$/`).
- Field errors clear on input change; API errors read `data.message || data.error` (or raw response text in `AuthContext.jsx`).

### 9. Environment Configuration
- No `frontend/.env` file or `import.meta.env.VITE_*` variable is currently configured.
- API base URL is currently resolved per file by `getApiBase()` checking `window.location.hostname` (`'http://localhost:3000'` for `localhost` / `127.0.0.1`, `'https://farmcall-project-1.onrender.com'` otherwise). For Vite + FastAPI, centralize this using `import.meta.env.VITE_API_BASE_URL`.

### 10. Error Handling & Loading States
- **Loading States:** `loading`, `isSubmitting`, `isRefreshing`, and `isClearing` states render `.spinner` / `.btn-spinner` indicators and disable action/submit buttons while requests are in flight.
- **Error & Feedback States:** Inline `.auth-alert.alert-error` / `.alert-success` banners (`Login.jsx`, `Signup.jsx`), 4-second auto-dismissing toast banners (`Farmers.jsx`, `Automation.jsx`), status cards (`Broadcast.jsx`, `TestCall.jsx`), and retryable error panels (`CallLogs.jsx`).
- **Empty States:** Dedicated `.empty-table-state` (`Farmers.jsx`) and `.empty-logs-state` (`CallLogs.jsx`) views when no records or search matches exist.

### 11. Frontend Coding Conventions
- Functional React components with hooks (`useState`, `useEffect`, `useContext`, `useNavigate`, `useLocation`).
- PascalCase for component/page filenames and folders (`DashboardLayout.jsx`, `Login/Login.jsx`); camelCase for handlers and state (`handleSubmit`, `fetchFarmers`).
- Co-located component/page CSS imports (`import './ComponentName.css'`).
- Standard ES module JavaScript/JSX (no TypeScript syntax); never store secrets or hardcode sensitive backend keys in frontend code.

### 12. Frontend Commands & Workflow
Run all frontend commands from the `frontend/` directory:

```powershell
# Install npm dependencies
npm install

# Start Vite development server
npm run dev

# Build production bundle (outputs to frontend/dist/)
npm run build
# Preview production build locally
npm run preview
```
> **Note:** No lint script (such as ESLint) is currently configured in `frontend/package.json`.
