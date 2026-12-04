#!/usr/bin/env python3
"""Fetch and parse curation references (registry/references.yaml) into
cache/references/{id}.json — a gitignored, local-only store.

These are in-copyright works (e.g. H. M. Balyuzi's histories) read for
FACTS only: the mined output is events in our own words with page-number
citations. Nothing from this cache is committed, served, or quoted.

Parsed shape: { id, title, author,
  paras: [ { n, page, text } ] }  — `page` is the printed page the
paragraph begins on, tracked from inline "Page N" markers.
"""

import json
import re
import sys
import time
import urllib.request
from pathlib import Path

import yaml
from bs4 import BeautifulSoup

ROOT = Path(__file__).resolve().parent.parent
CACHE = ROOT / "cache" / "references"
UA = {"User-Agent": "Mozilla/5.0 (nabil curation reference; facts-only)"}

PAGE_RE = re.compile(r"\bPage\s+([0-9]+|[ivxlc]+)\b", re.I)
MIN_CHARS = 60


def fetch(url: str) -> bytes:
    req = urllib.request.Request(url, headers=UA)
    with urllib.request.urlopen(req, timeout=120) as resp:
        return resp.read()


TOKEN_RE = re.compile(
    r"<p[^>]*>(.*?)</p>|(?<![\w>])Page\s+([0-9]+|[ivxlc]+)\b", re.S | re.I)
TAG_RE = re.compile(r"<[^>]+>")


def parse(html: str) -> list[dict]:
    # Page markers sit as bare text BETWEEN paragraphs ("</p>\nPage 100<br>"),
    # and occasionally inside them — so scan the raw HTML in document order.
    import html as htmlmod
    html = re.sub(r"(?is)<(script|style|nav|header|footer)[^>]*>.*?</\1>", " ", html)
    paras = []
    page = None
    n = 0
    for m in TOKEN_RE.finditer(html):
        if m.group(2):
            page = m.group(2)
            continue
        raw = htmlmod.unescape(TAG_RE.sub(" ", m.group(1)))
        start_page = page
        for pm in PAGE_RE.finditer(raw):
            page = pm.group(1)
        text = re.sub(r"\s+", " ", PAGE_RE.sub(" ", raw)).strip()
        if len(text) < MIN_CHARS:
            continue
        n += 1
        paras.append({"n": n, "page": start_page, "text": text})
    return paras


def main() -> int:
    refs = yaml.safe_load((ROOT / "registry" / "references.yaml").read_text())["references"]
    only = sys.argv[1:] or [r["id"] for r in refs]
    CACHE.mkdir(parents=True, exist_ok=True)
    for r in refs:
        if r["id"] not in only:
            continue
        raw = CACHE / f"{r['id']}.html"
        if not raw.exists():
            print(f"  fetching {r['id']} …")
            raw.write_bytes(fetch(r["url"]))
            time.sleep(3)
        paras = parse(raw.read_text(encoding="utf-8", errors="replace"))
        out = {"id": r["id"], "title": r["title"], "author": r["author"], "paras": paras}
        (CACHE / f"{r['id']}.json").write_text(json.dumps(out, ensure_ascii=False))
        total = sum(len(p["text"]) for p in paras)
        pages = {p["page"] for p in paras if p["page"]}
        print(f"  {r['id']}: {len(paras)} paragraphs, {total:,} chars, {len(pages)} pages tracked")
    return 0


if __name__ == "__main__":
    sys.exit(main())
