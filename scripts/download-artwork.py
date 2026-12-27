import concurrent.futures
import io
import json
import os
import sys
import time
import urllib.request
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
SOURCES_FILE = ROOT / "scripts" / ".cache" / "artwork-sources.json"
ARTWORK_DIR = ROOT / "public" / "artwork"
MANIFEST_FILE = ROOT / "public" / "data" / "artwork-manifest.json"

MAX_SIZE = 256
WEBP_QUALITY = 80
WORKERS = 14


def download_bytes(url: str) -> bytes:
    last_err = None
    for attempt in range(4):
        try:
            req = urllib.request.Request(
                url,
                headers={"User-Agent": "PokedexPWA-ArtworkBuilder/1.0"},
            )
            with urllib.request.urlopen(req, timeout=20) as resp:
                return resp.read()
        except Exception as err:
            last_err = err
            time.sleep(0.4 * (attempt + 1))
    raise last_err


def process_one(item: dict) -> tuple[str, int, str | None]:
    slug = item["slug"]
    out_path = ARTWORK_DIR / f"{slug}.webp"
    if out_path.exists() and out_path.stat().st_size > 0:
        return slug, out_path.stat().st_size, None

    urls = [item["url"]] + [u for u in item.get("fallbacks", []) if u and u != item["url"]]
    raw = None
    last_err = None
    for url in urls:
        try:
            raw = download_bytes(url)
            break
        except Exception as err:
            last_err = err

    if raw is None:
        return slug, 0, f"{slug}: {last_err}"

    img = Image.open(io.BytesIO(raw)).convert("RGBA")
    img.thumbnail((MAX_SIZE, MAX_SIZE), Image.Resampling.LANCZOS)

    # Trim nothing excessive, keep centered on transparent square only if needed?
    # Keeping natural aspect ratio keeps files slightly smaller and works great with object-fit: contain.
    tmp_path = out_path.with_suffix(".webp.tmp")
    img.save(tmp_path, format="WEBP", quality=WEBP_QUALITY, method=4)
    os.replace(tmp_path, out_path)
    return slug, out_path.stat().st_size, None


def main() -> int:
    if not SOURCES_FILE.exists():
        print(f"Missing {SOURCES_FILE}. Run scripts/build-data.mjs first.", file=sys.stderr)
        return 1

    ARTWORK_DIR.mkdir(parents=True, exist_ok=True)
    sources = json.loads(SOURCES_FILE.read_text(encoding="utf-8"))
    total = len(sources)
    print(f"Downloading & optimizing {total} artwork images to {MAX_SIZE}px WebP...")

    errors = []
    files = []
    total_bytes = 0
    done = 0

    with concurrent.futures.ThreadPoolExecutor(max_workers=WORKERS) as ex:
        for slug, size, err in ex.map(process_one, sources):
            done += 1
            if err:
                errors.append(err)
            else:
                files.append(f"{slug}.webp")
                total_bytes += size
            if done % 100 == 0 or done == total:
                print(f"  progress: {done}/{total} ({total_bytes / (1024 * 1024):.1f} MB)")

    files.sort()
    manifest = {
        "version": 1,
        "count": len(files),
        "totalBytes": total_bytes,
        "files": files,
    }
    MANIFEST_FILE.write_text(json.dumps(manifest), encoding="utf-8")

    print(
        f"Done! {len(files)}/{total} images saved "
        f"({total_bytes / (1024 * 1024):.2f} MB total)."
    )
    if errors:
        print(f"Errors ({len(errors)}):", file=sys.stderr)
        for e in errors[:20]:
            print("  ", e, file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
