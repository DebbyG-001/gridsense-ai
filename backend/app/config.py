"""Application configuration, read from environment variables (.env supported).

Nothing secret is stored in code. AWS credentials are NEVER read from here:
boto3 finds them itself (aws configure / IAM role / environment variables).
"""
import os
from pathlib import Path

from dotenv import load_dotenv

BACKEND_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BACKEND_DIR / ".env")


def _bool(name: str, default: str) -> bool:
    return os.getenv(name, default).strip().lower() in {"1", "true", "yes", "on"}


class Settings:
    def __init__(self) -> None:
        self.app_env = os.getenv("APP_ENV", "local")
        self.frontend_origins = [
            o.strip()
            for o in os.getenv(
                "FRONTEND_ORIGIN", "http://localhost:5173,http://127.0.0.1:5173"
            ).split(",")
            if o.strip()
        ]
        self.db_path = os.getenv("GRIDSENSE_DB_PATH", str(BACKEND_DIR / "gridsense.db"))
        self.seed_on_startup = _bool("SEED_ON_STARTUP", "true")
        self.autostart_simulator = _bool("AUTOSTART_SIMULATOR", "true")
        self.sim_interval_seconds = float(os.getenv("SIM_INTERVAL_SECONDS", "2"))
        self.model_dir = BACKEND_DIR / "app" / "ml" / "artifacts"

        # Optional shared secret for device ingestion (X-API-Key header). Empty = open (demo).
        self.ingest_api_key = os.getenv("INGEST_API_KEY", "")

        # Google Gemini API (get a key at https://aistudio.google.com/apikey). Never commit it.
        self.gemini_api_key = os.getenv("GEMINI_API_KEY", "").strip()
        self.gemini_model = os.getenv("GEMINI_MODEL", "gemini-flash-latest").strip()

        # ---- AWS (all optional; the app works fully offline) ----
        self.aws_enabled = _bool("AWS_ENABLED", "false")
        self.aws_region = os.getenv("AWS_REGION", "us-east-1")
        self.ddb_readings_table = os.getenv("DDB_READINGS_TABLE", "gridsense-readings")
        self.ddb_devices_table = os.getenv("DDB_DEVICES_TABLE", "gridsense-devices")
        self.ddb_alerts_table = os.getenv("DDB_ALERTS_TABLE", "gridsense-alerts")
        self.s3_bucket = os.getenv("S3_BUCKET", "")
        self.sns_topic_arn = os.getenv("SNS_TOPIC_ARN", "")


settings = Settings()
