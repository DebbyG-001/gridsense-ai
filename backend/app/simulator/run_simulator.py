"""Standalone sensor simulator that talks to the backend over HTTP.

Behaves like a real IoT gateway: it POSTs readings to /api/sensors/ingest.
Useful to show the architecture ("the sensor is a separate process") or to run
the simulator on another machine.

Run from backend/ (with the backend running and its built-in simulator stopped,
otherwise you get double data):
    python -m app.simulator.run_simulator --url http://127.0.0.1:8000 --interval 2
Keyboard: type  w <n>  (warning on device n), f <n> (fault), c <n> (clear), q (quit)
"""
import argparse
import sys
import threading
import time
from datetime import datetime, timezone

import httpx

from app.simulator.fleet import build_fleet


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--url", default="http://127.0.0.1:8000")
    ap.add_argument("--interval", type=float, default=2.0)
    ap.add_argument("--api-key", default="", help="value of INGEST_API_KEY if the backend sets one")
    args = ap.parse_args()

    fleet = build_fleet(seed=99)
    ids = list(fleet)
    stop = threading.Event()

    def keyboard():
        print("Commands: w <1-8> warning | f <1-8> fault | c <1-8> clear | q quit")
        for line in sys.stdin:
            parts = line.strip().lower().split()
            if parts and parts[0] == "q":
                stop.set()
                return
            if len(parts) == 2 and parts[0] in {"w", "f", "c"} and parts[1].isdigit():
                n = int(parts[1]) - 1
                if 0 <= n < len(ids):
                    mode = {"w": "warning", "f": "fault", "c": "normal"}[parts[0]]
                    fleet[ids[n]].set_mode(mode)
                    print(f"-> {ids[n]} set to {mode}")

    threading.Thread(target=keyboard, daemon=True).start()
    with httpx.Client(base_url=args.url, timeout=10, headers={"X-API-Key": args.api_key} if args.api_key else {}) as client:
        while not stop.is_set():
            now = datetime.now(timezone.utc)
            for dev in fleet.values():
                payload = dev.step(now)
                payload["timestamp"] = payload["timestamp"].isoformat()
                try:
                    r = client.post("/api/sensors/ingest", json=payload)
                    r.raise_for_status()
                    res = r.json()
                    flag = " ANOMALY" if res["is_anomaly"] else ""
                    print(f"{dev.device_id} risk={res['risk_score']:5.1f} {res['risk_level']:<8}{flag}")
                except Exception as e:
                    print("send failed:", e)
            time.sleep(args.interval)


if __name__ == "__main__":
    main()
