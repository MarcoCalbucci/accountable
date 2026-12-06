"""Settings, read from environment variables."""

import os
from datetime import date
from functools import lru_cache
from pathlib import Path
from zoneinfo import ZoneInfo

from pydantic import Field, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_ignore_empty=True)

    db_path: Path = Field(Path("data/accountable.db"), validation_alias="ACCOUNTABLE_DB")
    fixed_today: date | None = Field(None, validation_alias="ACCOUNTABLE_TODAY")
    time_zone: str | None = Field(None, validation_alias="TZ")

    @field_validator("time_zone")
    @classmethod
    def known_time_zone(cls, value: str | None) -> str | None:
        if value is not None:
            try:
                ZoneInfo(value)
            except (KeyError, ValueError, OSError) as error:
                raise ValueError(f"TZ must be a time zone such as Europe/Rome, not {value!r}") from error
        return value


@lru_cache
def _settings_for(_environment: tuple[str | None, ...]) -> Settings:
    return Settings()


def get_settings() -> Settings:
    """Read once, and again only if the environment changes, as it does in tests."""
    return _settings_for(tuple(os.environ.get(name) for name in ("ACCOUNTABLE_DB", "ACCOUNTABLE_TODAY", "TZ")))
