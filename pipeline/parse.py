#!/usr/bin/env python3
"""Parse the corpus into build/works/{id}.json.

Two source kinds:

bahai.org reference library (default) — single-page xhtml, every paragraph
wrapped with a stable numeric location anchor. Citation = "para n",
deep link = {work-url}#{anchor}.

reference.bahai.org (`kind: refbahai`, e.g. The Dawn-Breakers) — one HTML
file per chapter; paragraph blocks are div.Stext2 with #grN anchors, and
printed page numbers appear as inline <a name="pgN"> markers. Citation =
printed page ("p. 39"), computed per match via each block's pagemap;
deep link = {work-url}{file}#grN.

Output paragraph schema (uniform):
  { n, section, text, url, ref }                      -- bahai.org works
  { n, section, text, url, pageStart, pagemap }       -- refbahai works
    pagemap: [[charOffset, pageLabel], ...] within the block.

Gotcha shared by both sites: transliteration digraphs are marked up as
<u>Sh</u>ay<u>kh</u> — text must be joined with NO separator.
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


def squash(s: str) -> str:
    return re.sub(r"\s+", " ", s).strip()


def parse_bahai(work: dict) -> list[dict]:
    html = (ROOT / "corpus" / f"{work['id']}.xhtml").read_text(encoding="utf-8")
    soup = BeautifulSoup(html, "lxml")
    paras = []
    section = None
    n = 0
    for el in soup.find_all(["h1", "h2", "h3", "p"]):
        if el.name != "p":
            txt = squash(el.get_text(""))
            if txt:
                section = txt
            continue
        a = el.find("a", id=ANCHOR_RE)
        text = squash(el.get_text(""))
        if len(text) < MIN_CHARS or a is None:
            continue
        n += 1
        paras.append({
            "n": n,
            "section": section,
            "text": text,
            "url": f"{work['url']}#{a['id']}",
            "ref": f"para {n}",
        })
    return paras


def parse_refbahai(work: dict) -> list[dict]:
    paras = []
    section = None
    page = None  # printed page carries across blocks and files
    n = 0
    for i in range(1, work["files"] + 1):
        fname = f"{work['id']}-{i}.html"
        html = (ROOT / "corpus" / work["id"] / fname).read_text(
            encoding="utf-8", errors="replace")
        soup = BeautifulSoup(html, "lxml")
        # Footnotes live in their own cells; inline Sfootnumber marks link
        # to them. Both are excluded from the scanned text.
        for el in soup.find_all(class_=["Sfootnote", "Sfootnumber"]):
            el.decompose()
        for el in soup.find_all(class_=["StextHead", "StextHead2", "StextHead3", "Stext2"]):
            cls = " ".join(el.get("class") or [])
            if "StextHead" in cls:
                txt = squash(el.get_text(""))
                if txt:
                    section = txt.title() if txt.isupper() else txt
                continue
            gr = el.find("a", attrs={"name": re.compile(r"^gr\d+$", re.I)})
            # Replace inline printed-page anchors with sentinels so we can
            # record their character offsets in the cleaned text.
            for a in el.find_all("a", attrs={"name": re.compile(r"^pg", re.I)}):
                label = a.get("name")[2:]
                a.replace_with(f"\x00{label}\x00")
            raw = el.get_text("")
            text = ""
            pagemap = []
            page_start = page
            for idx, piece in enumerate(raw.split("\x00")):
                if idx % 2 == 1:
                    page = piece
                    pagemap.append([len(text), piece])
                else:
                    cleaned = re.sub(r"\s+", " ", piece)
                    if text.endswith(" ") and cleaned.startswith(" "):
                        cleaned = cleaned.lstrip()
                    text += cleaned
            lead = len(text) - len(text.lstrip())
            text = text.strip()
            if lead:
                pagemap = [[max(0, o - lead), p] for o, p in pagemap]
            if len(text) < MIN_CHARS:
                continue
            n += 1
            frag = f"#{gr['name']}" if gr else ""
            paras.append({
                "n": n,
                "section": section,
                "text": text,
                "url": f"{work['url']}{fname}{frag}",
                "pageStart": page_start,
                "pagemap": pagemap,
            })
    return paras


def main() -> int:
    manifest = yaml.safe_load((ROOT / "pipeline" / "works.yaml").read_text())
    OUT.mkdir(parents=True, exist_ok=True)
    for work in manifest["works"]:
        paras = (parse_refbahai if work.get("kind") == "refbahai" else parse_bahai)(work)
        dest = OUT / f"{work['id']}.json"
        dest.write_text(json.dumps({**work, "paras": paras}, ensure_ascii=False, indent=1))
        total = sum(len(p["text"]) for p in paras)
        print(f"  {work['id']}: {len(paras)} paragraphs, {total:,} chars")
    return 0


if __name__ == "__main__":
    sys.exit(main())
