"""CSV exports of price/stock difference reports.

Exports are written to storage that the API and the Celery worker share,
selected by the same env variables as the logs: ``USE_LOCAL_STORAGE`` /
``LOCAL_STORAGE_PATH`` locally, otherwise S3 (``S3_BUCKET_NAME``,
``S3_REGION_NAME``). They are downloaded through the authenticated
``GET /api/exports/{type}/{filename}`` route.
"""
import csv
import io
import os
import re
import uuid
from datetime import datetime
from typing import Any, Dict, Iterable, Optional

import boto3
from botocore.exceptions import ClientError

from channel_app_template.api.enums import ExportType

KEY_PREFIX = "exports"
DOWNLOAD_PREFIX = "/api/exports"
_FILENAME = re.compile(
    r"^(?P<type>price|stock)_differences_\d{8}_\d{6}_[0-9a-f]{8}\.csv$"
)
_COLUMNS = {
    ExportType.PRICE: (
        ["Product PK", "Product SKU", "Price Difference", "Updated At"],
        "price_difference",
    ),
    ExportType.STOCK: (
        ["Product PK", "Product SKU", "Stock Difference", "Updated At"],
        "stock_difference",
    ),
}
_LOCAL_TRUTHY = ("true", "1", "yes")


class ExportNotFound(Exception):
    pass


class InvalidExportPath(ValueError):
    pass


def parse_export_type(value: Any) -> ExportType:
    """Accepts ``"PRICE"`` / ``"stock"`` (what the task receives), an
    ``ExportType``, or its int value (jobs queued before this change)."""
    if isinstance(value, ExportType):
        return value
    if isinstance(value, int) and not isinstance(value, bool):
        try:
            return ExportType(value)
        except ValueError:
            pass
    if isinstance(value, str) and value.strip().upper() in ExportType.__members__:
        return ExportType[value.strip().upper()]
    expected = ", ".join(ExportType.__members__)
    raise ValueError(f"Unknown export type: {value!r}; expected one of {expected}")


def build_csv(export_type: ExportType, rows: Iterable[Dict[str, Any]]) -> bytes:
    headers, value_key = _COLUMNS[export_type]
    buffer = io.StringIO()
    writer = csv.writer(buffer)
    writer.writerow(headers)
    for row in rows:
        writer.writerow(
            [row["product_pk"], row["product_sku"], row[value_key], row["updated_at"]]
        )
    return buffer.getvalue().encode("utf-8")


class LocalExportStorage:
    def __init__(self, base_path: str):
        self.base_path = os.path.abspath(base_path)

    def _path(self, key: str) -> str:
        path = os.path.abspath(os.path.join(self.base_path, key))
        if not path.startswith(self.base_path + os.sep):
            raise InvalidExportPath(key)
        return path

    def put(self, key: str, data: bytes) -> None:
        path = self._path(key)
        os.makedirs(os.path.dirname(path), exist_ok=True)
        with open(path, "wb") as file:
            file.write(data)

    def get(self, key: str) -> bytes:
        try:
            with open(self._path(key), "rb") as file:
                return file.read()
        except FileNotFoundError:
            raise ExportNotFound(key)


class S3ExportStorage:
    def __init__(self, bucket: str, region: Optional[str] = None):
        if not bucket:
            raise RuntimeError("S3_BUCKET_NAME is required for CSV exports on S3")
        self.bucket = bucket
        self.client = boto3.client("s3", region_name=region or None)

    def put(self, key: str, data: bytes) -> None:
        self.client.put_object(
            Bucket=self.bucket, Key=key, Body=data, ContentType="text/csv"
        )

    def get(self, key: str) -> bytes:
        try:
            return self.client.get_object(Bucket=self.bucket, Key=key)["Body"].read()
        except ClientError as exc:
            if exc.response.get("Error", {}).get("Code") in ("NoSuchKey", "404"):
                raise ExportNotFound(key)
            raise


def get_export_storage():
    if os.getenv("USE_LOCAL_STORAGE", "").lower() in _LOCAL_TRUTHY:
        return LocalExportStorage(os.getenv("LOCAL_STORAGE_PATH", "./local_storage"))
    return S3ExportStorage(os.getenv("S3_BUCKET_NAME", ""), os.getenv("S3_REGION_NAME"))


def save_export(
    export_type: ExportType,
    rows: Iterable[Dict[str, Any]],
    now: Optional[datetime] = None,
) -> str:
    """Writes the CSV and returns its download path (``/api/exports/...``)."""
    export_type = parse_export_type(export_type)
    type_name = export_type.name.lower()
    stamp = (now or datetime.now()).strftime("%Y%m%d_%H%M%S")
    filename = f"{type_name}_differences_{stamp}_{uuid.uuid4().hex[:8]}.csv"
    get_export_storage().put(
        f"{KEY_PREFIX}/{type_name}/{filename}", build_csv(export_type, rows)
    )
    return f"{DOWNLOAD_PREFIX}/{type_name}/{filename}"


def read_export(type_name: str, filename: str) -> bytes:
    match = _FILENAME.match(filename or "")
    if type_name not in ("price", "stock") or not match or match["type"] != type_name:
        raise InvalidExportPath(f"{type_name}/{filename}")
    return get_export_storage().get(f"{KEY_PREFIX}/{type_name}/{filename}")
