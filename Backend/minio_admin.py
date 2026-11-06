import argparse
import os
import sys
import time
from pathlib import Path

import boto3
from botocore.config import Config


def client():
    return boto3.client(
        "s3",
        endpoint_url=f"http://{os.environ.get('MINIO_ENDPOINT', 'minio:9000')}",
        aws_access_key_id=os.environ["MINIO_ACCESS_KEY"],
        aws_secret_access_key=os.environ["MINIO_SECRET_KEY"],
        region_name="us-east-1",
        config=Config(s3={"addressing_style": "path"}),
    )


def bucket_name():
    return os.environ.get("MINIO_BUCKET_NAME", "muni-storage")


def setup():
    s3 = client()
    bucket = bucket_name()
    for attempt in range(60):
        try:
            existing = {item["Name"] for item in s3.list_buckets().get("Buckets", [])}
            if bucket not in existing:
                s3.create_bucket(Bucket=bucket)
            print(f"Bucket '{bucket}' is ready and remains private.")
            return
        except Exception as exc:
            if attempt == 59:
                raise
            print(f"Waiting for MinIO ({exc}); retry {attempt + 1}/60.", flush=True)
            time.sleep(2)


def backup():
    s3 = client()
    bucket = bucket_name()
    destination = Path("/backups/minio")
    destination.mkdir(parents=True, exist_ok=True)
    paginator = s3.get_paginator("list_objects_v2")
    for page in paginator.paginate(Bucket=bucket):
        for item in page.get("Contents", []):
            key = item["Key"]
            target = (destination / key).resolve()
            target.relative_to(destination.resolve())
            target.parent.mkdir(parents=True, exist_ok=True)
            s3.download_file(bucket, key, str(target))
            print(f"Backed up {key}")


def restore():
    s3 = client()
    bucket = bucket_name()
    s3.create_bucket(Bucket=bucket)
    source = Path("/backups/minio")
    for item in source.rglob("*"):
        if item.is_file():
            key = item.relative_to(source).as_posix()
            s3.upload_file(str(item), bucket, key)
            print(f"Restored {key}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("action", choices=("setup", "backup", "restore"))
    action = parser.parse_args().action
    {"setup": setup, "backup": backup, "restore": restore}[action]()
