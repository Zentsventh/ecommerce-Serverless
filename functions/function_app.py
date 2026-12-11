"""Event Grid Blob trigger for immutable KIMORA image originals."""

import io
import json
import logging
import os
from pathlib import PurePosixPath

import azure.functions as func
from azure.identity import DefaultAzureCredential
from azure.storage.blob import BlobServiceClient, ContentSettings
from PIL import Image, ImageOps, UnidentifiedImageError

app = func.FunctionApp()
SIZES = {"thumbnail": 150, "catalog": 400, "detail": 1000}
MAX_BYTES = 5 * 1024 * 1024
MAX_PIXELS = 16_000_000


def process_image(data: bytes) -> dict[str, bytes]:
    if len(data) > MAX_BYTES:
        raise ValueError("Original exceeds the 5 MB limit")
    try:
        with Image.open(io.BytesIO(data)) as source:
            if source.format not in {"JPEG", "PNG", "WEBP"}:
                raise ValueError("Unsupported image format")
            if source.width * source.height > MAX_PIXELS or max(source.size) > 8000:
                raise ValueError("Image dimensions exceed the limit")
            original = ImageOps.exif_transpose(source)
            original.load()
    except (UnidentifiedImageError, OSError) as exc:
        raise ValueError("Invalid image content") from exc

    result = {}
    for label, size in SIZES.items():
        image = original.copy()
        image.thumbnail((size, size), Image.Resampling.LANCZOS)
        if image.mode not in {"RGB", "RGBA"}:
            image = image.convert("RGBA" if "A" in image.getbands() else "RGB")
        output = io.BytesIO()
        image.save(output, format="WEBP", quality=80, method=6)
        result[label] = output.getvalue()
    return result


@app.queue_trigger(arg_name="message", queue_name="image-events", connection="KimoraStorage")
def ProcessProductImage(message: func.QueueMessage) -> None:
    # Event Grid delivers BlobCreated events to this queue; queue-triggered
    # processing remains retryable and does not create a delivery cycle.
    payload = json.loads(message.get_body().decode("utf-8"))
    events = payload if isinstance(payload, list) else [payload]
    marker = "/blobServices/default/containers/private/blobs/"
    storage_name = os.environ["KIMORA_STORAGE_NAME"]
    service = BlobServiceClient(
        f"https://{storage_name}.blob.core.windows.net", credential=DefaultAzureCredential()
    )

    for event in events:
        subject = event.get("subject", "")
        if marker not in subject:
            logging.info("Ignoring event with unexpected subject: %s", subject)
            continue
        blob_name = subject.split(marker, 1)[1]
        if not blob_name.startswith("image-originals/productos/"):
            logging.info("Ignoring non-product original: %s", blob_name)
            continue
        path = PurePosixPath(blob_name)
        if path.suffix.lower() not in {".jpg", ".jpeg", ".png", ".webp"} or ".." in path.parts:
            raise ValueError("Unexpected original path")

        data = service.get_blob_client("private", blob_name).download_blob().readall()
        variants = process_image(data)
        base = str(path.with_suffix("")).removeprefix("image-originals/")
        for label, contents in variants.items():
            target = f"serverless/{base}/{label}.webp"
            client = service.get_blob_client("media", target)
            try:
                client.upload_blob(
                    contents,
                    overwrite=False,
                    content_settings=ContentSettings(content_type="image/webp", cache_control="public, max-age=31536000, immutable"),
                )
            except Exception as exc:
                # Azure returns ResourceExistsError when Event Grid redelivers a
                # successful event; other errors must be retried by the runtime.
                from azure.core.exceptions import ResourceExistsError
                if not isinstance(exc, ResourceExistsError):
                    raise
            logging.info("Processed %s -> %s (%d bytes)", blob_name, target, len(contents))
