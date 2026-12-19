"""Publish SIMULATED readings to AWS IoT Core (MQTT topic gridsense/readings).

This is how the architecture swaps the local simulator for AWS IoT Core:
  this script -> IoT Core topic -> IoT Rule -> Lambda -> backend /api/sensors/ingest

Uses the IoT Data API over HTTPS with your normal AWS credentials, so you do NOT
need to create device certificates for the hackathon. (Real devices would use
X.509 certificates and MQTT; the topic and payload stay the same.)

Run from backend/ after `aws configure`:
    python -m app.simulator.iot_publisher --interval 2
"""
import argparse
import json
import time
from datetime import datetime, timezone

import boto3

from app.config import settings
from app.simulator.fleet import build_fleet

TOPIC = "gridsense/readings"


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--interval", type=float, default=2.0)
    ap.add_argument("--topic", default=TOPIC)
    args = ap.parse_args()

    endpoint = boto3.client("iot", region_name=settings.aws_region).describe_endpoint(
        endpointType="iot:Data-ATS")["endpointAddress"]
    iot = boto3.client("iot-data", region_name=settings.aws_region, endpoint_url=f"https://{endpoint}")
    fleet = build_fleet(seed=55)
    print(f"Publishing simulated readings to {args.topic} via {endpoint} (Ctrl+C to stop)")
    while True:
        now = datetime.now(timezone.utc)
        for dev in fleet.values():
            payload = dev.step(now)
            payload["timestamp"] = payload["timestamp"].isoformat()
            payload["source"] = "aws-iot-core-simulated"
            iot.publish(topic=args.topic, qos=0, payload=json.dumps(payload))
        time.sleep(args.interval)


if __name__ == "__main__":
    main()
