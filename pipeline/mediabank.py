#!/usr/bin/env python3
"""Harvest entity gallery photos from the Bahá'í Media Bank.

Driven by registry/mediabank.yaml. Fetches each theme's Gatsby page-data
JSON, picks the first `limit` image assets of each mapped collection,
downloads them at width 1200 into public/images/mb/{entity}/{slug}.jpg,
and writes build/gallery.json for build.py to merge.

Prints every caption so a human can review what was taken. Skips files
that already exist, so re-runs only fetch new mappings.
"""

import json
import re
import sys
import time
import urllib.parse
import urllib.request
from collections import defaultdict
from pathlib import Path

import yaml

ROOT = Path(__file__).resolve().parent.parent
BUILD = ROOT / "build"
MB_CACHE = BUILD / "mediabank"
IMG_DIR = ROOT / "public" / "images" / "mb"
UA = {"User-Agent": "Mozilla/5.0 (nabil gallery harvest; non-commercial)"}
WIDTH = 1200


def fetch(url: str) -> bytes:
    req = urllib.request.Request(url, headers=UA)
    with urllib.request.urlopen(req, timeout=60) as resp:
        return resp.read()


def theme_data(theme: str) -> dict:
    MB_CACHE.mkdir(parents=True, exist_ok=True)
    cache = MB_CACHE / f"{theme}.json"
    if not cache.exists():
        print(f"  fetching theme {theme}")
        cache.write_bytes(fetch(f"https://media.bahai.org/page-data/{theme}/page-data.json"))
        time.sleep(2)
    return json.loads(cache.read_text())


def asset_src(asset: dict) -> str | None:
    try:
        src = asset["image"]["gatsbyImageData"]["images"]["fallback"]["src"]
    except (KeyError, TypeError):
        return None
    base = src.split("?")[0]
    return f"{base}?auto=format&fit=max&w={WIDTH}"


def clean_caption(s: str | None) -> str:
    if not s:
        return ""
    return re.sub(r"<[^>]+>", "", s).strip()


def main() -> int:
    mapping = yaml.safe_load((ROOT / "registry" / "mediabank.yaml").read_text())["collections"]
    gallery: dict[str, list] = defaultdict(list)
    for m in mapping:
        data = theme_data(m["theme"])
        cols = data["result"]["pageContext"]["data"]["filteredCollections"]
        col = next((c for c in cols if c["collection"]["slug"] == m["slug"]), None)
        if col is None:
            print(f"  !! collection {m['slug']} not found in theme {m['theme']}")
            continue
        name = clean_caption(col["collection"]["collectionName"])
        match = m.get("match")
        taken = 0
        for asset in col["assets"]:
            if taken >= m["limit"]:
                break
            src = asset_src(asset)
            slug = asset.get("slug")
            if not src or not slug:
                continue
            if match and not re.search(match, clean_caption(asset.get("storyDescription")), re.I):
                continue
            dest = IMG_DIR / m["entity"] / f"{slug}.jpg"
            dest.parent.mkdir(parents=True, exist_ok=True)
            if not dest.exists():
                try:
                    dest.write_bytes(fetch(src))
                    time.sleep(1.5)
                except Exception as err:  # noqa: BLE001 — skip bad asset, keep harvesting
                    print(f"  !! {m['entity']}/{slug}: {err}")
                    continue
            caption = clean_caption(asset.get("storyDescription")) or name
            gallery[m["entity"]].append({
                "file": f"/images/mb/{m['entity']}/{slug}.jpg",
                "caption": caption,
                "credit": "© Bahá’í International Community",
                "source": f"https://media.bahai.org/detail/{slug}",
            })
            taken += 1
            print(f"  {m['entity']:18s} {slug:12s} {caption[:70]}")
    BUILD.mkdir(exist_ok=True)
    (BUILD / "gallery.json").write_text(json.dumps(gallery, ensure_ascii=False, indent=1))
    total = sum(len(v) for v in gallery.values())
    size = sum(f.stat().st_size for f in IMG_DIR.rglob("*.jpg"))
    print(f"\n  {total} photos across {len(gallery)} entities, {size/1e6:.1f} MB")
    return 0


if __name__ == "__main__":
    sys.exit(main())
