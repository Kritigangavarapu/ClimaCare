"""Optional Amazon S3 adapter for ClimaCare.

Uses AWS S3 automatically when CLIMACARE_S3_BUCKET is configured and boto3
can authenticate. Falls back cleanly to local CSVs in data/ otherwise.
Never reports a fake AWS connection.
"""

from __future__ import annotations

import io
import os
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, Optional

BASE_DIR = Path(__file__).resolve().parent.parent
DATA_DIR = BASE_DIR / "data"
LOCAL_EXPORT_DIR = DATA_DIR / "exports"

S3_BUCKET = os.getenv("CLIMACARE_S3_BUCKET", "").strip()
S3_PREFIX = os.getenv("CLIMACARE_S3_PREFIX", "climacare/data").strip().strip("/")
AWS_REGION = os.getenv("AWS_REGION", os.getenv("AWS_DEFAULT_REGION", "ap-south-1")).strip()

try:
    import boto3
    from botocore.exceptions import BotoCoreError, ClientError, NoCredentialsError

    BOTO3_AVAILABLE = True
except ImportError:
    boto3 = None
    BotoCoreError = Exception
    ClientError = Exception
    NoCredentialsError = Exception
    BOTO3_AVAILABLE = False


class AWSAdapter:
    def __init__(self) -> None:
        self.bucket = S3_BUCKET
        self.prefix = S3_PREFIX
        self.region = AWS_REGION
        self._client = None
        self._status_cache: Optional[Dict[str, Any]] = None

    def _get_client(self):
        if not BOTO3_AVAILABLE or not self.bucket:
            return None
        if self._client is None:
            self._client = boto3.client("s3", region_name=self.region)
        return self._client

    def get_status(self, refresh: bool = False) -> Dict[str, Any]:
        if self._status_cache is not None and not refresh:
            return self._status_cache

        if not self.bucket:
            status = {
                "mode": "local",
                "connected": False,
                "label": "Local Mode · S3 Ready",
                "detail": "Set CLIMACARE_S3_BUCKET and AWS credentials to read/export live via Amazon S3.",
                "bucket": None,
                "prefix": self.prefix,
                "region": self.region,
                "boto3_installed": BOTO3_AVAILABLE,
                "last_checked": datetime.now(timezone.utc).isoformat(),
            }
            self._status_cache = status
            return status

        if not BOTO3_AVAILABLE:
            status = {
                "mode": "s3_missing_sdk",
                "connected": False,
                "label": "Local Fallback · Install boto3",
                "detail": "CLIMACARE_S3_BUCKET is set, but boto3 is not installed in this Python environment.",
                "bucket": self.bucket,
                "prefix": self.prefix,
                "region": self.region,
                "boto3_installed": False,
                "last_checked": datetime.now(timezone.utc).isoformat(),
            }
            self._status_cache = status
            return status

        try:
            client = self._get_client()
            client.head_bucket(Bucket=self.bucket)
            status = {
                "mode": "s3_connected",
                "connected": True,
                "label": "AWS S3 Connected",
                "detail": f"Live dataset & snapshot sync active with s3://{self.bucket}/{self.prefix}",
                "bucket": self.bucket,
                "prefix": self.prefix,
                "region": self.region,
                "boto3_installed": True,
                "last_checked": datetime.now(timezone.utc).isoformat(),
            }
        except (NoCredentialsError, ClientError, BotoCoreError) as exc:
            status = {
                "mode": "s3_error",
                "connected": False,
                "label": "Local Fallback · S3 Unreachable",
                "detail": f"Could not access s3://{self.bucket}: {str(exc)[:140]}",
                "bucket": self.bucket,
                "prefix": self.prefix,
                "region": self.region,
                "boto3_installed": True,
                "last_checked": datetime.now(timezone.utc).isoformat(),
            }

        self._status_cache = status
        return status

    def open_csv(self, filename: str):
        """Return a readable path or BytesIO buffer for the requested dataset CSV."""
        if self.bucket and BOTO3_AVAILABLE:
            try:
                client = self._get_client()
                key = f"{self.prefix}/{filename}" if self.prefix else filename
                obj = client.get_object(Bucket=self.bucket, Key=key)
                return io.BytesIO(obj["Body"].read()), f"s3://{self.bucket}/{key}"
            except (NoCredentialsError, ClientError, BotoCoreError):
                pass

        local_path = DATA_DIR / filename
        return local_path, str(local_path)

    def export_snapshot(self, filename: str, csv_bytes: bytes) -> Dict[str, Any]:
        """Upload snapshot CSV to S3 if configured, else save locally under data/exports/."""
        timestamp = datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%SZ")
        safe_name = f"{Path(filename).stem}_{timestamp}.csv"

        if self.bucket and BOTO3_AVAILABLE:
            try:
                client = self._get_client()
                key = f"{self.prefix}/exports/{safe_name}" if self.prefix else f"exports/{safe_name}"
                client.put_object(
                    Bucket=self.bucket,
                    Key=key,
                    Body=csv_bytes,
                    ContentType="text/csv; charset=utf-8",
                )
                return {
                    "target": "s3",
                    "saved": True,
                    "location": f"s3://{self.bucket}/{key}",
                    "filename": safe_name,
                    "bytes": len(csv_bytes),
                    "timestamp": timestamp,
                    "message": f"Uploaded snapshot to Amazon S3 ({self.bucket}).",
                }
            except (NoCredentialsError, ClientError, BotoCoreError) as exc:
                # Fall through to local save with clear note
                LOCAL_EXPORT_DIR.mkdir(parents=True, exist_ok=True)
                local_file = LOCAL_EXPORT_DIR / safe_name
                local_file.write_bytes(csv_bytes)
                return {
                    "target": "local_fallback",
                    "saved": True,
                    "location": str(local_file),
                    "filename": safe_name,
                    "bytes": len(csv_bytes),
                    "timestamp": timestamp,
                    "message": f"S3 upload failed ({str(exc)[:100]}); saved snapshot locally instead.",
                }

        LOCAL_EXPORT_DIR.mkdir(parents=True, exist_ok=True)
        local_file = LOCAL_EXPORT_DIR / safe_name
        local_file.write_bytes(csv_bytes)
        return {
            "target": "local",
            "saved": True,
            "location": str(local_file),
            "filename": safe_name,
            "bytes": len(csv_bytes),
            "timestamp": timestamp,
            "message": "Saved locally (data/exports/). Set CLIMACARE_S3_BUCKET to sync snapshots to Amazon S3.",
        }


aws_adapter = AWSAdapter()
