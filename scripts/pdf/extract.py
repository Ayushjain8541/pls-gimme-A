"""Shared PDF renderer for the local CLI and private HTTP service."""
import argparse
import json
from pathlib import Path

import pymupdf


def validate(doc):
    if doc.needs_pass:
        raise ValueError("encrypted_pdf")
    if not 0 < len(doc) <= 100:
        raise ValueError("page_limit")


def render(doc):
    for number, page in enumerate(doc, 1):
        w, h = page.rect.width, page.rect.height
        scale = min(120 / 72, (16_000_000 / max(1, w * h)) ** 0.5)
        pix = page.get_pixmap(matrix=pymupdf.Matrix(scale, scale), alpha=False)
        blocks = [
            {"bbox": list(b[:4]), "text": b[4]}
            for b in page.get_text("blocks", sort=True) if b[6] == 0
        ]
        yield {
            "page": number, "width": w, "height": h,
            "text": "\n".join(b["text"] for b in blocks),
            "textBlocks": blocks, "file": f"page-{number}.png",
        }, pix.tobytes("png")


def error_code(exc):
    return str(exc) if str(exc) in ("encrypted_pdf", "page_limit") else "unreadable_pdf"


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--input", required=True)
    parser.add_argument("--out", required=True, type=Path)
    args = parser.parse_args()
    try:
        with pymupdf.open(args.input) as doc:
            validate(doc)
            args.out.mkdir(exist_ok=True, parents=True)
            pages = []
            for page, png in render(doc):
                (args.out / page["file"]).write_bytes(png)
                pages.append(page)
            print(json.dumps({"pages": pages}))
    except Exception as exc:
        print(json.dumps({"error": error_code(exc)}))
        raise SystemExit(1)


if __name__ == "__main__":
    main()
