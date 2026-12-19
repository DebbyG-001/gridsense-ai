"""Optional AWS integration (DynamoDB mirror, SNS notifications, S3 artifacts).

Design: SQLite stays the primary local store so the demo never depends on the
network. When AWS_ENABLED=true, every reading / device state / alert is ALSO
written to DynamoDB, critical alerts are published to SNS, and the ML model
and history exports can be pushed to S3. Every call is best-effort: an AWS
error is logged and never breaks ingestion.

Credentials are never stored in this project. boto3 reads them from
`aws configure`, environment variables, or an IAM role.
"""
import csv
import io
import logging
import time
from concurrent.futures import ThreadPoolExecutor
from decimal import Decimal
from pathlib import Path
from typing import Any

from app.config import settings

log = logging.getLogger("gridsense.aws")
_pool = ThreadPoolExecutor(max_workers=2, thread_name_prefix="aws")
_clients: dict[str, Any] = {}
TTL_DAYS = 7


def enabled() -> bool:
    return settings.aws_enabled


def _client(service: str):
    import boto3

    if service not in _clients:
        _clients[service] = boto3.client(service, region_name=settings.aws_region)
    return _clients[service]


def _resource():
    import boto3

    if "ddb" not in _clients:
        _clients["ddb"] = boto3.resource("dynamodb", region_name=settings.aws_region)
    return _clients["ddb"]


def _ddb(obj: Any) -> Any:
    """DynamoDB needs Decimal instead of float and rejects None/empty values."""
    if isinstance(obj, float):
        return Decimal(str(round(obj, 4)))
    if isinstance(obj, dict):
        return {k: _ddb(v) for k, v in obj.items() if v is not None}
    if isinstance(obj, (list, tuple)):
        return [_ddb(v) for v in obj]
    if isinstance(obj, bool):
        return obj
    return obj


def _safe(fn, *a, **kw):
    try:
        return fn(*a, **kw)
    except Exception:
        log.exception("AWS call failed (ignored): %s", getattr(fn, "__name__", fn))
        return None


# ------------------------------------------------------------------ DynamoDB
def _put(table: str, item: dict) -> None:
    _resource().Table(table).put_item(Item=_ddb(item))


def mirror_reading(record: dict) -> None:
    if not enabled():
        return
    item = {k: record[k] for k in (
        "device_id", "ts", "voltage", "current", "temperature", "power_kw", "energy_kwh",
        "operating_status", "simulated", "is_anomaly", "anomaly_score", "reason",
        "risk_score", "risk_level")}
    item["expires_at"] = int(time.time()) + TTL_DAYS * 86400
    _pool.submit(_safe, _put, settings.ddb_readings_table, item)


def mirror_device(device: dict) -> None:
    if not enabled():
        return
    _pool.submit(_safe, _put, settings.ddb_devices_table, dict(device))


def mirror_alert(alert: dict) -> None:
    if not enabled():
        return
    item = dict(alert)
    item["alert_id"] = str(item.pop("id"))
    _pool.submit(_safe, _put, settings.ddb_alerts_table, item)


# ----------------------------------------------------------------------- SNS
def publish_alert(alert: dict) -> None:
    if not enabled() or not settings.sns_topic_arn:
        return
    subject = f"[GridSense {alert['severity'].upper()}] {alert['device_id']}"[:100]
    body = (
        f"{alert['title']}\n\nDevice: {alert['device_id']}\nRisk score: {alert['risk_score']}\n"
        f"Detected: {alert['detected_at']}\n\n{alert['message']}\n\n"
        f"Recommended action: {alert['recommended_action']}\n\n"
        "NOTE: demonstration system - simulated data, not a certified safety alarm."
    )
    _pool.submit(_safe, lambda: _client("sns").publish(
        TopicArn=settings.sns_topic_arn, Subject=subject, Message=body))


# ------------------------------------------------------------------------ S3
def upload_model(path: Path) -> dict:
    if not settings.s3_bucket:
        raise RuntimeError("S3_BUCKET is not set")
    key = f"models/{path.name}"
    _client("s3").upload_file(str(path), settings.s3_bucket, key)
    return {"bucket": settings.s3_bucket, "key": key}


def upload_history_csv(rows: list[dict], name: str = "history") -> dict:
    """Export readings to S3 as CSV (long-term historical data)."""
    if not settings.s3_bucket:
        raise RuntimeError("S3_BUCKET is not set")
    buf = io.StringIO()
    if rows:
        w = csv.DictWriter(buf, fieldnames=list(rows[0].keys()))
        w.writeheader()
        w.writerows(rows)
    key = f"history/{name}-{int(time.time())}.csv"
    _client("s3").put_object(Bucket=settings.s3_bucket, Key=key, Body=buf.getvalue().encode())
    return {"bucket": settings.s3_bucket, "key": key, "rows": len(rows)}


def status() -> dict:
    return {
        "enabled": enabled(),
        "region": settings.aws_region,
        "dynamodb_tables": [settings.ddb_readings_table, settings.ddb_devices_table, settings.ddb_alerts_table]
        if enabled() else [],
        "s3_bucket": settings.s3_bucket or None,
        "sns_configured": bool(settings.sns_topic_arn),
    }
