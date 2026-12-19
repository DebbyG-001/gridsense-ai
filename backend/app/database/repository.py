"""SQLite persistence layer.

All SQL lives here so the rest of the app never touches the database directly.
To move storage to DynamoDB later, re-implement these functions (the AWS mirror
in app/aws/sync.py already writes readings/devices/alerts to DynamoDB).
"""
import json
import sqlite3
from contextlib import contextmanager
from datetime import datetime, timezone
from typing import Any, Iterable, Optional

from app.config import settings

SCHEMA = """
CREATE TABLE IF NOT EXISTS devices (
    device_id TEXT PRIMARY KEY,
    name TEXT,
    location TEXT,
    created_at TEXT,
    last_seen TEXT,
    voltage REAL, current REAL, temperature REAL, power_kw REAL,
    operating_status TEXT DEFAULT 'running',
    risk_score REAL DEFAULT 0,
    risk_level TEXT DEFAULT 'LOW',
    health_status TEXT DEFAULT 'Healthy',
    is_anomaly INTEGER DEFAULT 0,
    anomaly_score REAL DEFAULT 0,
    simulated INTEGER DEFAULT 1,
    maintenance_override TEXT,
    last_inspection TEXT
);
CREATE TABLE IF NOT EXISTS readings (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    device_id TEXT NOT NULL,
    ts TEXT NOT NULL,
    voltage REAL, current REAL, temperature REAL, power_kw REAL, energy_kwh REAL,
    operating_status TEXT, simulated INTEGER,
    is_anomaly INTEGER DEFAULT 0,
    anomaly_score REAL DEFAULT 0,
    affected_sensors TEXT,
    reason TEXT,
    risk_score REAL DEFAULT 0,
    risk_level TEXT,
    risk_factors TEXT
);
CREATE INDEX IF NOT EXISTS idx_readings_dev_ts ON readings(device_id, ts);
CREATE INDEX IF NOT EXISTS idx_readings_anom ON readings(is_anomaly, ts);
CREATE TABLE IF NOT EXISTS alerts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    device_id TEXT NOT NULL,
    severity TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'active',
    title TEXT, message TEXT, recommended_action TEXT,
    risk_score REAL,
    detected_at TEXT NOT NULL,
    acknowledged_at TEXT, resolved_at TEXT, note TEXT,
    simulated INTEGER DEFAULT 1
);
CREATE INDEX IF NOT EXISTS idx_alerts_status ON alerts(status, detected_at);
CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT);
CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'administrator',
    created_at TEXT NOT NULL,
    last_login TEXT
);
"""

JSON_COLS = {"affected_sensors", "risk_factors"}


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


def iso(dt: datetime) -> str:
    """Canonical timestamp format: UTC, millisecond precision (sorts lexically)."""
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(timezone.utc).isoformat(timespec="milliseconds")


def parse_ts(s: str) -> datetime:
    return datetime.fromisoformat(s)


@contextmanager
def connection():
    conn = sqlite3.connect(settings.db_path, timeout=30)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA journal_mode=WAL")
    conn.execute("PRAGMA synchronous=NORMAL")
    try:
        yield conn
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


def _row(row: Optional[sqlite3.Row]) -> Optional[dict]:
    if row is None:
        return None
    d = dict(row)
    for col in JSON_COLS:
        if col in d:
            d[col] = json.loads(d[col]) if d[col] else []
    for col in ("is_anomaly", "simulated"):
        if col in d and d[col] is not None:
            d[col] = bool(d[col])
    return d


def _rows(rows: Iterable[sqlite3.Row]) -> list[dict]:
    return [_row(r) for r in rows]


# ---------------------------------------------------------------- lifecycle
def init_db() -> None:
    with connection() as c:
        c.executescript(SCHEMA)


def clear_all(keep_settings: bool = True) -> None:
    with connection() as c:
        c.executescript("DELETE FROM readings; DELETE FROM alerts; DELETE FROM devices;")
        if not keep_settings:
            c.execute("DELETE FROM settings")


def count_readings() -> int:
    with connection() as c:
        return c.execute("SELECT COUNT(*) FROM readings").fetchone()[0]


# ----------------------------------------------------------------- settings
def get_setting(key: str) -> Optional[Any]:
    with connection() as c:
        r = c.execute("SELECT value FROM settings WHERE key=?", (key,)).fetchone()
    return json.loads(r["value"]) if r else None


def set_setting(key: str, value: Any) -> None:
    with connection() as c:
        c.execute(
            "INSERT INTO settings(key,value) VALUES(?,?) "
            "ON CONFLICT(key) DO UPDATE SET value=excluded.value",
            (key, json.dumps(value)),
        )


# ------------------------------------------------------------------ devices
def ensure_device(device_id: str, location: Optional[str] = None, name: Optional[str] = None) -> dict:
    with connection() as c:
        r = c.execute("SELECT * FROM devices WHERE device_id=?", (device_id,)).fetchone()
        if r is None:
            c.execute(
                "INSERT INTO devices(device_id,name,location,created_at) VALUES(?,?,?,?)",
                (device_id, name or device_id, location or "Unassigned", iso(utcnow())),
            )
            r = c.execute("SELECT * FROM devices WHERE device_id=?", (device_id,)).fetchone()
        return _row(r)


def get_device(device_id: str) -> Optional[dict]:
    with connection() as c:
        return _row(c.execute("SELECT * FROM devices WHERE device_id=?", (device_id,)).fetchone())


def list_devices() -> list[dict]:
    with connection() as c:
        return _rows(c.execute("SELECT * FROM devices ORDER BY device_id").fetchall())


def update_device(device_id: str, fields: dict) -> None:
    if not fields:
        return
    cols = ", ".join(f"{k}=?" for k in fields)
    with connection() as c:
        c.execute(f"UPDATE devices SET {cols} WHERE device_id=?", (*fields.values(), device_id))


# ----------------------------------------------------------------- readings
def insert_reading(r: dict) -> int:
    with connection() as c:
        cur = c.execute(
            """INSERT INTO readings(device_id,ts,voltage,current,temperature,power_kw,energy_kwh,
               operating_status,simulated,is_anomaly,anomaly_score,affected_sensors,reason,
               risk_score,risk_level,risk_factors)
               VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)""",
            (
                r["device_id"], r["ts"], r["voltage"], r["current"], r["temperature"],
                r["power_kw"], r["energy_kwh"], r["operating_status"], int(r["simulated"]),
                int(r["is_anomaly"]), r["anomaly_score"],
                json.dumps(r["affected_sensors"]), r["reason"],
                r["risk_score"], r["risk_level"], json.dumps(r["risk_factors"]),
            ),
        )
        return cur.lastrowid


def recent_readings(device_id: str, n: int = 30) -> list[dict]:
    """Newest n readings for a device, returned oldest -> newest."""
    with connection() as c:
        rows = c.execute(
            "SELECT * FROM readings WHERE device_id=? ORDER BY ts DESC, id DESC LIMIT ?",
            (device_id, n),
        ).fetchall()
    return list(reversed(_rows(rows)))


def history(device_id: str, limit: int = 100, since: Optional[str] = None) -> list[dict]:
    q = "SELECT * FROM readings WHERE device_id=?"
    args: list = [device_id]
    if since:
        q += " AND ts>=?"
        args.append(since)
    q += " ORDER BY ts DESC, id DESC LIMIT ?"
    args.append(limit)
    with connection() as c:
        rows = c.execute(q, args).fetchall()
    return list(reversed(_rows(rows)))


def latest_ts() -> Optional[str]:
    with connection() as c:
        r = c.execute("SELECT MAX(ts) AS m FROM readings").fetchone()
    return r["m"]


# ------------------------------------------------------------------- alerts
def insert_alert(a: dict) -> dict:
    with connection() as c:
        cur = c.execute(
            """INSERT INTO alerts(device_id,severity,status,title,message,recommended_action,
               risk_score,detected_at,simulated) VALUES(?,?,?,?,?,?,?,?,?)""",
            (a["device_id"], a["severity"], a.get("status", "active"), a["title"], a["message"],
             a["recommended_action"], a["risk_score"], a["detected_at"], int(a.get("simulated", True))),
        )
        return _row(c.execute("SELECT * FROM alerts WHERE id=?", (cur.lastrowid,)).fetchone())


def get_alert(alert_id: int) -> Optional[dict]:
    with connection() as c:
        return _row(c.execute("SELECT * FROM alerts WHERE id=?", (alert_id,)).fetchone())


def open_alert_exists(device_id: str, severities: list[str]) -> bool:
    marks = ",".join("?" for _ in severities)
    with connection() as c:
        r = c.execute(
            f"SELECT 1 FROM alerts WHERE device_id=? AND status!='resolved' AND severity IN ({marks}) LIMIT 1",
            (device_id, *severities),
        ).fetchone()
    return r is not None


def list_alerts(status: Optional[str] = None, severity: Optional[str] = None,
                device_id: Optional[str] = None, limit: int = 200) -> list[dict]:
    q, args = "SELECT * FROM alerts WHERE 1=1", []
    if status == "open":
        q += " AND status!='resolved'"
    elif status:
        q += " AND status=?"
        args.append(status)
    if severity:
        q += " AND severity=?"
        args.append(severity)
    if device_id:
        q += " AND device_id=?"
        args.append(device_id)
    q += " ORDER BY CASE status WHEN 'active' THEN 0 WHEN 'acknowledged' THEN 1 ELSE 2 END, detected_at DESC LIMIT ?"
    args.append(limit)
    with connection() as c:
        return _rows(c.execute(q, args).fetchall())


def update_alert(alert_id: int, fields: dict) -> Optional[dict]:
    cols = ", ".join(f"{k}=?" for k in fields)
    with connection() as c:
        c.execute(f"UPDATE alerts SET {cols} WHERE id=?", (*fields.values(), alert_id))
        return _row(c.execute("SELECT * FROM alerts WHERE id=?", (alert_id,)).fetchone())


def resolve_all_alerts(note: str) -> None:
    with connection() as c:
        c.execute(
            "UPDATE alerts SET status='resolved', resolved_at=COALESCE(resolved_at, detected_at), note=? "
            "WHERE status!='resolved'",
            (note,),
        )


def alert_counts() -> dict:
    with connection() as c:
        rows = c.execute(
            "SELECT severity, status, COUNT(*) n FROM alerts GROUP BY severity, status"
        ).fetchall()
    out = {"critical_active": 0, "warning_active": 0, "total": 0, "resolved": 0, "acknowledged": 0, "active": 0}
    for r in rows:
        out["total"] += r["n"]
        out[r["status"]] = out.get(r["status"], 0) + r["n"]
        if r["status"] == "active":
            out[f"{r['severity']}_active"] += r["n"]
    return out


# ---------------------------------------------------------------- anomalies
def list_anomalies(limit: int = 100, device_id: Optional[str] = None,
                   since: Optional[str] = None) -> list[dict]:
    q, args = "SELECT * FROM readings WHERE is_anomaly=1", []
    if device_id:
        q += " AND device_id=?"
        args.append(device_id)
    if since:
        q += " AND ts>=?"
        args.append(since)
    q += " ORDER BY ts DESC, id DESC LIMIT ?"
    args.append(limit)
    with connection() as c:
        return _rows(c.execute(q, args).fetchall())


def scatter_sample(limit: int = 500) -> list[dict]:
    with connection() as c:
        rows = c.execute(
            "SELECT device_id, ts, voltage, current, temperature, power_kw, is_anomaly, anomaly_score "
            "FROM readings ORDER BY ts DESC, id DESC LIMIT ?", (limit,),
        ).fetchall()
    return _rows(rows)


def anomaly_counts_by_device(since: str) -> list[dict]:
    with connection() as c:
        rows = c.execute(
            "SELECT device_id, COUNT(*) AS anomalies FROM readings WHERE is_anomaly=1 AND ts>=? "
            "GROUP BY device_id ORDER BY anomalies DESC", (since,),
        ).fetchall()
    return [dict(r) for r in rows]


# ---------------------------------------------------------------- analytics
def energy_by_device(since: str) -> list[dict]:
    with connection() as c:
        rows = c.execute(
            "SELECT device_id, ROUND(SUM(energy_kwh),2) AS energy_kwh, ROUND(AVG(power_kw),2) AS avg_power_kw, "
            "ROUND(MAX(power_kw),2) AS peak_power_kw, ROUND(AVG(temperature),1) AS avg_temp, "
            "ROUND(AVG(voltage),1) AS avg_voltage, COUNT(*) AS readings "
            "FROM readings WHERE ts>=? GROUP BY device_id ORDER BY device_id", (since,),
        ).fetchall()
    return [dict(r) for r in rows]


def hourly_trend(since: str) -> list[dict]:
    with connection() as c:
        rows = c.execute(
            "SELECT substr(ts,1,13) AS hour, ROUND(AVG(voltage),1) AS avg_voltage, "
            "ROUND(AVG(current),1) AS avg_current, ROUND(AVG(temperature),1) AS avg_temperature, "
            "ROUND(SUM(energy_kwh),2) AS energy_kwh, ROUND(AVG(risk_score),1) AS avg_risk, "
            "SUM(is_anomaly) AS anomalies, COUNT(*) AS readings "
            "FROM readings WHERE ts>=? GROUP BY hour ORDER BY hour", (since,),
        ).fetchall()
    return [dict(r) for r in rows]


def fleet_totals(since: str) -> dict:
    with connection() as c:
        r = c.execute(
            "SELECT COALESCE(SUM(energy_kwh),0) AS energy, COUNT(*) AS n, COALESCE(SUM(is_anomaly),0) AS anomalies "
            "FROM readings WHERE ts>=?", (since,),
        ).fetchone()
    return dict(r)


# -------------------------------------------------------------------- users
def create_user(name: str, email: str, password_hash: str) -> dict:
    with connection() as c:
        try:
            cur = c.execute(
                "INSERT INTO users(name,email,password_hash,created_at) VALUES(?,?,?,?)",
                (name, email, password_hash, iso(utcnow())),
            )
        except sqlite3.IntegrityError:
            raise ValueError("An account with this email already exists")
        return _row(c.execute("SELECT * FROM users WHERE id=?", (cur.lastrowid,)).fetchone())


def get_user_by_email(email: str) -> Optional[dict]:
    with connection() as c:
        return _row(c.execute("SELECT * FROM users WHERE email=?", (email,)).fetchone())


def get_user(user_id: int) -> Optional[dict]:
    with connection() as c:
        return _row(c.execute("SELECT * FROM users WHERE id=?", (user_id,)).fetchone())


def touch_login(user_id: int) -> None:
    with connection() as c:
        c.execute("UPDATE users SET last_login=? WHERE id=?", (iso(utcnow()), user_id))
