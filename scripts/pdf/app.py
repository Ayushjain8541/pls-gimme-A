"""Internal WSGI endpoint. Never accept client paths or fetch arbitrary URLs."""
import base64
import json

import pymupdf

from extract import error_code, render, validate


def line(data):
    return (json.dumps(data, separators=(",", ":")) + "\n").encode()


def stream(data):
    try:
        with pymupdf.open(stream=data, filetype="pdf") as doc:
            validate(doc)
            for page, png in render(doc):
                yield line({**page, "png": base64.b64encode(png).decode("ascii")})
            # A broken connection must never cache a truncated document.
            yield line({"complete": len(doc)})
    except Exception as exc:
        yield line({"error": error_code(exc)})


def app(environ, start_response):
    def reject(status):
        start_response(status, [("Content-Type", "application/json")])
        return [line({"error": "invalid_request"})]

    if environ["PATH_INFO"] != "/extract":
        return reject("404 Not Found")
    if environ["REQUEST_METHOD"] != "POST":
        return reject("405 Method Not Allowed")
    if environ.get("CONTENT_TYPE") != "application/pdf":
        return reject("415 Unsupported Media Type")
    size = int(environ.get("CONTENT_LENGTH") or 0)
    if size <= 0 or size > 25 * 1024 * 1024:
        return reject("413 Content Too Large")
    data = environ["wsgi.input"].read(size)
    if len(data) != size or not data.startswith(b"%PDF-"):
        return reject("400 Bad Request")
    start_response("200 OK", [
        ("Content-Type", "application/x-ndjson"),
        ("Cache-Control", "no-store"),
    ])
    return stream(data)
