#!/usr/bin/env python3
"""Download the corpus listed in works.yaml into corpus/.

Skips files that already exist (the texts are stable; delete a file to
re-fetch it). Run from the repo root or pipeline/.
"""

import sys
import time
import urllib.request
from pathlib import Path

import yaml

ROOT = Path(__file__).resolve().parent.parent
CORPUS = ROOT / "corpus"
UA = {"User-Agent": "Mozilla/5.0 (nabil corpus fetch; non-commercial)"}


def main() -> int:
    manifest = yaml.safe_load((ROOT / "pipeline" / "works.yaml").read_text())
    CORPUS.mkdir(exist_ok=True)
    for work in manifest["works"]:
        if work.get("kind") == "refbahai":
            # Chaptered reference.bahai.org work: {url}{id}-{n}.html
            outdir = CORPUS / work["id"]
            outdir.mkdir(exist_ok=True)
            for n in range(1, work["files"] + 1):
                dest = outdir / f"{work['id']}-{n}.html"
                if dest.exists():
                    continue
                url = f"{work['url']}{work['id']}-{n}.html"
                print(f"  {work['id']}: fetching {url}")
                req = urllib.request.Request(url, headers=UA)
                with urllib.request.urlopen(req, timeout=60) as resp:
                    dest.write_bytes(resp.read())
                time.sleep(2)
            continue
        dest = CORPUS / f"{work['id']}.xhtml"
        legacy = CORPUS / (work["url"].rsplit("/", 1)[-1])
        if not dest.exists() and legacy.exists():
            legacy.rename(dest)
        if dest.exists():
            print(f"  {work['id']}: already present ({dest.stat().st_size:,} bytes)")
            continue
        print(f"  {work['id']}: fetching {work['url']}")
        req = urllib.request.Request(work["url"], headers=UA)
        with urllib.request.urlopen(req, timeout=60) as resp:
            dest.write_bytes(resp.read())
        print(f"  {work['id']}: saved {dest.stat().st_size:,} bytes")
        time.sleep(2)
    return 0


if __name__ == "__main__":
    sys.exit(main())
