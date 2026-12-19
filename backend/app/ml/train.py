"""Train (or retrain) the anomaly model and save it to app/ml/artifacts/.

Run from the backend/ folder:
    python -m app.ml.train
Optionally upload the artifact to S3 afterwards:
    python -m app.ml.train --upload
"""
import argparse

from app.config import settings
from app.ml.anomaly import MODEL_FILE, AnomalyDetector


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--upload", action="store_true", help="upload model to S3_BUCKET")
    args = ap.parse_args()

    det = AnomalyDetector().fit()
    path = settings.model_dir / MODEL_FILE
    det.save(path)
    print(f"Saved model to {path}")
    print(det.info())

    if args.upload:
        from app.aws import sync
        print("Uploaded:", sync.upload_model(path))


if __name__ == "__main__":
    main()
