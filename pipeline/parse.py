#!/usr/bin/env python3
"""Parse corpus/*.xhtml into build/works/{id}.json.

Output per work:
  { "id", "title", "author", "url",
    "paras": [ { "n": 1, "anchor": "673821761", "section": "Chapter I", "text": "..." } ] }

The bahai.org single-page HTML wraps every paragraph in <p> with a leading
<a id="NNNNNNNNN"> location anchor — the same stable ids the reference
library's reading view uses, so {url}#{anchor} deep-links to the paragraph.
`n` is our own sequential index (the minified HTML carries no printed
paragraph numbers), stable because the corpus files are committed.
"""

import json
import re
import sys
from pathlib import Path

import yaml
from bs4 import BeautifulSoup

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "build" / "works"

ANCHOR_RE = re.compile(r"^\d{6,}$")
MIN_CHARS = 40  # skip footnote markers, page furniture


def parse_work(work: dict) -> dict:
    html = (ROOT / "corpus" / f"{work['id']}.xhtml").read_text(encoding="utf-8")
    soup = BeautifulSoup(html, "lxml")
    paras = []
    section = None
    n = 0
    for el in soup.find_all(["h1", "h2", "h3", "p"]):
        # Join with NO separator: transliteration digraphs are marked up as
        # <u>Sh</u>ay<u>kh</u>, and a space-join would split words apart.
        if el.name != "p":
            txt = re.sub(r"\s+", " ", el.get_text("")).strip()
            if txt:
                section = txt
            continue
        anchor = None
        a = el.find("a", id=ANCHOR_RE)
        if a is not None:
            anchor = a["id"]
        text = re.sub(r"\s+", " ", el.get_text("")).strip()
        if len(text) < MIN_CHARS or anchor is None:
            continue
        n += 1
        paras.append({"n": n, "anchor": anchor, "section": section, "text": text})
    return {**work, "paras": paras}


def main() -> int:
    manifest = yaml.safe_load((ROOT / "pipeline" / "works.yaml").read_text())
    OUT.mkdir(parents=True, exist_ok=True)
    for work in manifest["works"]:
        parsed = parse_work(work)
        dest = OUT / f"{work['id']}.json"
        dest.write_text(json.dumps(parsed, ensure_ascii=False, indent=1))
        total = sum(len(p["text"]) for p in parsed["paras"])
        print(f"  {work['id']}: {len(parsed['paras'])} paragraphs, {total:,} chars")
    return 0


if __name__ == "__main__":
    sys.exit(main())
