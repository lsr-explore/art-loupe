"""Runtime settings for the learning assistant."""

from typing import Literal

from pydantic import SecretStr
from pydantic_settings import BaseSettings, SettingsConfigDict

from artloupe.config import keys


class LearningSettings(BaseSettings):
    model_config = SettingsConfigDict(extra="ignore", hide_input_in_errors=True)

    artloupe_retrieval_backend: Literal["files", "pgvector"] = "files"
    artloupe_learning_corpus: str | None = None
    artloupe_learning_database_url: SecretStr | None = None


def get_learning_settings() -> LearningSettings:
    """Read local settings from the Python workspace, with process overrides."""
    env_files = keys.ENV_FILES if keys.get_settings().app_env == "local" else None
    return LearningSettings(_env_file=env_files)
