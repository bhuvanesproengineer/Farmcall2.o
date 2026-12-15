from pathlib import Path
from typing import Any, Dict

from sqlalchemy import create_engine
from sqlalchemy.engine import make_url
from sqlalchemy.orm import declarative_base, sessionmaker

from src.utils.settings import settings

CA_CERT_PATH = Path(__file__).resolve().parent.parent / "isrgrootx1.pem"


def _clean_database_url(database_url: str) -> str:
    """Strip whitespace and surrounding quotes from a database URL string."""
    cleaned = (database_url or "").strip()
    if len(cleaned) >= 2 and cleaned[0] == cleaned[-1] and cleaned[0] in ('"', "'"):
        cleaned = cleaned[1:-1].strip()
    return cleaned


def _build_connect_args(database_url: str) -> Dict[str, Any]:
    """Configure SSL CA verification when connecting to TiDB Cloud or SSL-enabled MySQL."""
    parsed_url = make_url(_clean_database_url(database_url))
    host = (parsed_url.host or "").lower()
    query_keys = set(parsed_url.query.keys())
    needs_tidb_ssl = "tidbcloud.com" in host or bool(
        {"ssl_ca", "ssl_verify_cert", "ssl_verify_identity"} & query_keys
    )
    if needs_tidb_ssl and CA_CERT_PATH.is_file():
        return {
            "ssl_ca": str(CA_CERT_PATH),
            "ssl_verify_cert": True,
            "ssl_verify_identity": True,
        }
    return {}


_DATABASE_URL = _clean_database_url(settings.DATABASE_URL)

Base = declarative_base()
engine = create_engine(
    _DATABASE_URL,
    connect_args=_build_connect_args(_DATABASE_URL),
    pool_pre_ping=True,
    pool_recycle=300,
)
SessionLocal = sessionmaker(
    bind=engine,
    autocommit=False,
    autoflush=False,
)


def get_db():
    """Provide a database session and clean up after the request."""
    db = SessionLocal()
    try:
        yield db
    except Exception:
        db.rollback()
        raise
    finally:
        db.close()
