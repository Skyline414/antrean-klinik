import os
from dataclasses import dataclass


@dataclass
class Settings:
    app_name: str = os.getenv("APP_NAME", "Sistem Pendaftaran Antrean Klinik API")
    secret_key: str = os.getenv("SECRET_KEY", "klinik-antrean-dev-secret-key-change-in-prod")
    access_token_expire_minutes: int = int(os.getenv("ACCESS_TOKEN_EXPIRE_MINUTES", "1440"))
    avg_service_minutes: int = int(os.getenv("AVG_SERVICE_MINUTES", "10"))
    db_backend: str = os.getenv("DB_BACKEND", "sqlite").lower()
    sqlite_path: str = os.getenv("SQLITE_PATH", "./klinik_antrean.db")
    mysql_host: str = os.getenv("MYSQL_HOST", "localhost")
    mysql_port: int = int(os.getenv("MYSQL_PORT", "3306"))
    mysql_user: str = os.getenv("MYSQL_USER", "root")
    mysql_password: str = os.getenv("MYSQL_PASSWORD", "")
    mysql_database: str = os.getenv("MYSQL_DATABASE", "klinik_antrean")


settings = Settings()
