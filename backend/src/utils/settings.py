from pathlib import Path
from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

ENV_PATH = Path(__file__).resolve().parent.parent / ".env"


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=ENV_PATH,
        extra="ignore",
    )

    DATABASE_URL: str
    SECRET_KEY: str
    ALGORITHM: str
    EXP_TIME: int
    LOCATIONIQ_API_KEY: str
    TOMORROW_API_KEY: str = ""
    GROQ_API_KEY: str = ""
    MURF_API_KEY: str = ""
    TWILIO_ACCOUNT_SID: str = ""
    TWILIO_AUTH_TOKEN: str = ""
    TWILIO_PHONE_NUMBER: str = ""
    TWILIO_STATUS_CALLBACK_URL: str = ""
    MAIL_USERNAME: str = ""
    MAIL_PASSWORD: str = ""
    MAIL_FROM: str = ""
    MAIL_PORT: int = 587
    MAIL_SERVER: str = "smtp.gmail.com"
    MAIL_FROM_NAME: str = ""
    RESEND_API_KEY: str = ""

    @field_validator("*", mode="before")
    @classmethod
    def _clean_env_values(cls, value):
        """Strip whitespace and matching outer quotes (e.g. from docker --env-file)."""
        if isinstance(value, str):
            cleaned = value.strip()
            if len(cleaned) >= 2 and cleaned[0] == cleaned[-1] and cleaned[0] in ('"', "'"):
                return cleaned[1:-1].strip()
            return cleaned
        return value


settings = Settings()
