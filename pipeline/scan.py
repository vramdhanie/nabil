#!/usr/bin/env python3
"""Deterministic mention scan: registry aliases against parsed works.

Produces build/mentions.json:
  [ { "entity", "work", "n", "ref", "url", "snippet", "hl": [start, end] } ]

`ref` is the human citation ("para 44" for bahai.org works, "p. 39" for
printed-page works like The Dawn-Breakers, where the page is resolved at
the match offset from the block's pagemap); `url` is the deep link.

Matching rules:
- Diacritic- and case-folded on both sides (Shíráz == Shiraz == shiraz);
  apostrophe-like marks vanish entirely (‘Akká == Akka).
- Word boundaries: a match can't sit inside a longer word, so "Báb" never
  matches inside "Bábí".
- Longest alias first, spans consumed: "Shrine of the Báb" wins over
  "the Báb"; "Bábu'l-Báb" credits Mullá Ḥusayn, not the Báb.

A later AI pass adds new-entity proposals and disambiguation; this scan is
free, fast, and high-precision, and reruns identically every build.
"""

import json
import re
import sys
import unicodedata
from pathlib import Path

import yaml

ROOT = Path(__file__).resolve().parent.parent
BUILD = ROOT / "build"

APOSTROPHES = set("’‘'ʼʻ`´")
SNIPPET_MAX = 260


def fold_with_map(s: str):
    """Fold to matchable form, keeping a map from folded index -> original index."""
    out, idx = [], []
    for i, ch in enumerate(s):
        if ch in APOSTROPHES:
            continue
        for d in unicodedata.normalize("NFD", ch):
            if unicodedata.combining(d):
                continue
            out.append(d.lower())
            idx.append(i)
    return "".join(out), idx


def fold(s: str) -> str:
    return fold_with_map(s)[0]


def is_word(ch: str) -> bool:
    return ch.isalnum()


def snippet_for(text: str, start: int, end: int):
    """Expand to sentence-ish bounds around [start, end), cap at SNIPPET_MAX."""
    left = text.rfind(". ", 0, start)
    left = 0 if left < 0 else left + 2
    right = text.find(". ", end)
    right = len(text) if right < 0 else right + 1
    if right - left > SNIPPET_MAX:
        pad = (SNIPPET_MAX - (end - start)) // 2
        left = max(left, start - max(pad, 30))
        right = min(right, end + max(pad, 30))
    snip = text[left:right].strip()
    off = left + (len(text[left:right]) - len(text[left:right].lstrip()))
    pre = "…" if off > 0 else ""
    post = "…" if right < len(text) else ""
    return pre + snip + post, [len(pre) + start - off, len(pre) + end - off]


def main() -> int:
    registry = yaml.safe_load((ROOT / "registry" / "entities.yaml").read_text())
    patterns = []  # (folded_alias, entity_id)
    for ent in registry["entities"]:
        for alias in ent["aliases"]:
            fa = fold(alias)
            if fa:
                patterns.append((fa, ent["id"]))
    patterns.sort(key=lambda p: -len(p[0]))

    mentions = []
    for wf in sorted((BUILD / "works").glob("*.json")):
        work = json.loads(wf.read_text())
        count = 0
        for para in work["paras"]:
            text = para["text"]
            ftext, fmap = fold_with_map(text)
            taken = []  # consumed [start,end) spans in folded space

            def free(a, b):
                return all(b <= s or a >= e for s, e in taken)

            for fa, eid in patterns:
                pos = 0
                while True:
                    j = ftext.find(fa, pos)
                    if j < 0:
                        break
                    k = j + len(fa)
                    pos = j + 1
                    if j > 0 and is_word(ftext[j - 1]) and is_word(ftext[j]):
                        continue
                    if k < len(ftext) and is_word(ftext[k]) and is_word(ftext[k - 1]):
                        continue
                    if not free(j, k):
                        continue
                    taken.append((j, k))
                    o_start = fmap[j]
                    o_end = fmap[k - 1] + 1
                    snip, hl = snippet_for(text, o_start, o_end)
                    if "pagemap" in para:
                        page = para.get("pageStart")
                        for off, label in para["pagemap"]:
                            if off <= o_start:
                                page = label
                            else:
                                break
                        ref = f"p. {page}" if page else f"para {para['n']}"
                    else:
                        ref = para["ref"]
                    mentions.append({
                        "entity": eid,
                        "work": work["id"],
                        "n": para["n"],
                        "ref": ref,
                        "url": para["url"],
                        "snippet": snip,
                        "hl": hl,
                    })
                    count += 1
        print(f"  {work['id']}: {count} mentions")

    (BUILD / "mentions.json").write_text(json.dumps(mentions, ensure_ascii=False))
    by_ent = {}
    for m in mentions:
        by_ent[m["entity"]] = by_ent.get(m["entity"], 0) + 1
    top = sorted(by_ent.items(), key=lambda kv: -kv[1])[:12]
    print("  top:", ", ".join(f"{k}={v}" for k, v in top))
    zero = [e["id"] for e in registry["entities"] if e["id"] not in by_ent]
    if zero:
        print("  zero mentions:", ", ".join(zero))
    return 0


if __name__ == "__main__":
    sys.exit(main())
