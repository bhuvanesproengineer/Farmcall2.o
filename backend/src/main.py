from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import inspect, text
from sqlalchemy.exc import SQLAlchemyError
from src.modules.users.router import user_router
from src.modules.health_check.health import health_router
from src.modules.register_farmers.router import register_farmer_router
from src.modules.weather_alerts.router import router as weather_alerts_router
from src.modules.broadcast_alerts.router import router as broadcast_alerts_router
from src.modules.automate.router import router as automate_router
from src.modules.automate.controller import shutdown_automate_tasks
from src.modules.contact.router import router as contact_router

from src.utils.db import engine,Base
app = FastAPI(title="Farmcall AI")
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "https://frontend-blush-ten-42.vercel.app",
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:3000",
        "http://127.0.0.1:3000",
        "https://farmcall2-o.onrender.com",
    ],
    allow_origin_regex=r"^https://([a-zA-Z0-9-]+\.)*vercel\.app$",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
Base.metadata.create_all(bind=engine)


def _ensure_call_history_columns(target_engine) -> None:
    """Add missing nullable columns on pre-existing call history tables."""
    inspector = inspect(target_engine)
    table_columns = {
        "weather_call_history": {
            "transcript": "TEXT NULL",
            "message_status": "VARCHAR(32) NULL DEFAULT 'not_sent'",
        },
        "broadcast_call_history": {
            "emergency_message": "TEXT NULL",
            "transcript": "TEXT NULL",
            "message_status": "VARCHAR(32) NULL DEFAULT 'not_sent'",
        },
    }
    for table_name, required_cols in table_columns.items():
        if not inspector.has_table(table_name):
            continue
        existing_cols = {col["name"] for col in inspector.get_columns(table_name)}
        with target_engine.begin() as conn:
            for col_name, col_ddl in required_cols.items():
                if col_name not in existing_cols:
                    conn.execute(
                        text(f"ALTER TABLE {table_name} ADD COLUMN {col_name} {col_ddl}")
                    )


_ensure_call_history_columns(engine)
app.include_router(user_router)
app.include_router(health_router)
app.include_router(register_farmer_router)
app.include_router(weather_alerts_router)
app.include_router(broadcast_alerts_router)
app.include_router(automate_router)
app.include_router(contact_router)
app.router.add_event_handler("shutdown", shutdown_automate_tasks)

   