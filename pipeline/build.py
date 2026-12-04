#!/usr/bin/env python3
"""Join registry + mentions + events into the static data the app serves.

Outputs (all under public/data/):
  index.json              small search/browse index, one line per entity
  events.json             every event, date-sorted (global timeline)
  entities/{id}.json      everything that entity's page needs: profile,
                          image, timeline, orbit (ego network), mentions
                          grouped by work (first PAGE_SIZE per work)
  entities/{id}-more.json overflow mentions for hub entities (on demand)
  meta.json               works list, counts, build date

Validation (build FAILS on violation):
  - imagePolicy: portrait-never entities must not have an images.yaml entry
  - every event/standín reference must resolve to a registry entity
"""

import json
import sys
from collections import Counter, defaultdict
from datetime import date
from pathlib import Path

import yaml

ROOT = Path(__file__).resolve().parent.parent
BUILD = ROOT / "build"
DATA = ROOT / "public" / "data"

# The entity file ships a deep orbit; the explorer renders the first ~14
# and expands on demand ("show more"), so the graph can grow without
# another fetch while first paint stays uncluttered.
ORBIT_SIZE = 40
PAGE_SIZE = 20


def fail(msg: str):
    print(f"BUILD FAILED: {msg}", file=sys.stderr)
    sys.exit(1)


def main() -> int:
    registry = yaml.safe_load((ROOT / "registry" / "entities.yaml").read_text())["entities"]
    events = yaml.safe_load((ROOT / "registry" / "events.yaml").read_text())["events"]
    images = yaml.safe_load((ROOT / "registry" / "images.yaml").read_text())["images"] or {}
    mentions = json.loads((BUILD / "mentions.json").read_text())
    gallery_file = BUILD / "gallery.json"
    gallery = json.loads(gallery_file.read_text()) if gallery_file.exists() else {}
    works = {w["id"]: w for w in yaml.safe_load((ROOT / "pipeline" / "works.yaml").read_text())["works"]}
    refs_file = ROOT / "registry" / "references.yaml"
    references = {r["id"]: r for r in (yaml.safe_load(refs_file.read_text())["references"] if refs_file.exists() else [])}

    def source_title(sid):
        if sid in works:
            return works[sid]["title"]
        r = references[sid]
        return f"{r['author']}, {r['title']}"

    ents = {e["id"]: e for e in registry}

    # Mention-level corrections from the reviewed AI disambiguation pass.
    ov_file = ROOT / "registry" / "overrides.yaml"
    if ov_file.exists():
        ov = yaml.safe_load(ov_file.read_text()) or {}
        remap = {(r["work"], r["n"], r["from"]): r["to"] for r in ov.get("reassign", [])}
        kept, reassigned, dropped = [], 0, 0
        for m in mentions:
            to = remap.get((m["work"], m["n"], m["entity"]))
            if to is None:
                kept.append(m)
            elif to in ents:
                kept.append({**m, "entity": to})
                reassigned += 1
            else:  # 'other' / 'unclear' — the match is not any registry entity
                dropped += 1
        mentions = kept
        print(f"  overrides: {reassigned} reassigned, {dropped} dropped")

    # Paragraph-level event citations from the reviewed AI pass.
    cites_file = ROOT / "registry" / "event-cites.yaml"
    cites = {}
    if cites_file.exists():
        for c in (yaml.safe_load(cites_file.read_text()) or {}).get("cites", []):
            cites[c["key"]] = c

    # ---- validation ----
    for eid, img in images.items():
        if eid not in ents:
            fail(f"images.yaml references unknown entity '{eid}'")
        if ents[eid].get("imagePolicy") == "portrait-never":
            fail(f"'{eid}' is imagePolicy: portrait-never but has an images.yaml entry")
        if not (ROOT / "public" / img["file"].lstrip("/")).exists():
            fail(f"image file missing for '{eid}': {img['file']}")
    for e in registry:
        if e.get("standin") and e["standin"] not in ents:
            fail(f"'{e['id']}' standin '{e['standin']}' not in registry")
        bk = e.get("book")
        if bk:
            if bk["author"] not in ents:
                fail(f"book '{e['id']}' author '{bk['author']}' not in registry")
            if bk.get("place") and bk["place"] not in ents:
                fail(f"book '{e['id']}' place '{bk['place']}' not in registry")
            if not bk.get("library"):
                fail(f"book '{e['id']}' missing library link")
    for i, ev in enumerate(events):
        for key in ("people", "places", "institutions", "books"):
            for ref in ev.get(key, []):
                if ref not in ents:
                    fail(f"event #{i} ({ev['display']}) references unknown entity '{ref}'")
        if ev.get("source") and ev["source"] not in works and ev["source"] not in references:
            fail(f"event #{i} references unknown source '{ev['source']}'")

    # ---- aggregate mentions ----
    count = Counter(m["entity"] for m in mentions)
    by_entity_work = defaultdict(lambda: defaultdict(list))
    by_para = defaultdict(set)  # (work, n) -> entity ids
    for m in mentions:
        by_entity_work[m["entity"]][m["work"]].append(m)
        by_para[(m["work"], m["n"])].add(m["entity"])

    # ---- co-occurrence edges (same paragraph) ----
    edge_w = Counter()
    for ids in by_para.values():
        ids = sorted(ids)
        for i in range(len(ids)):
            for j in range(i + 1, len(ids)):
                edge_w[(ids[i], ids[j])] += 1
    neighbors = defaultdict(Counter)
    for (a, b), w in edge_w.items():
        neighbors[a][b] = w
        neighbors[b][a] = w
    # Books always connect to their author and birthplace, even without
    # text co-occurrence or events.
    for e in registry:
        bk = e.get("book")
        if not bk:
            continue
        for other in filter(None, [bk.get("author"), bk.get("place")]):
            if neighbors[e["id"]][other] == 0:
                neighbors[e["id"]][other] = neighbors[other][e["id"]] = 1
    # Entities with no text co-occurrence still deserve orbit edges where the
    # registry/events clearly relate them (e.g. Seat <-> UHJ, standins).
    for ev in events:
        linked = [*ev.get("people", []), *ev.get("places", []), *ev.get("institutions", []), *ev.get("books", [])]
        for i in range(len(linked)):
            for j in range(i + 1, len(linked)):
                a, b = linked[i], linked[j]
                if neighbors[a][b] == 0:
                    neighbors[a][b] = neighbors[b][a] = 1

    def resolve_image(eid):
        e = ents[eid]
        img = images.get(eid)
        standin = False
        if img is None and e.get("standin"):
            img = images.get(e["standin"])
            standin = True
        if img is None:
            return None
        return {**img, "standin": standin}

    def card(eid):
        e = ents[eid]
        img = resolve_image(eid)
        return {
            "id": eid,
            "name": e["name"],
            "type": e["type"],
            "subtype": e.get("subtype"),
            "gloss": e["gloss"],
            "era": e["era"],
            "mentions": count.get(eid, 0),
            "degree": len(neighbors[eid]),
            "thumb": img["file"] if img else None,
        }

    # ---- per-entity files ----
    (DATA / "entities").mkdir(parents=True, exist_ok=True)
    ev_sorted = sorted(events, key=lambda ev: ev["sort"])
    for eid, e in ents.items():
        timeline = []
        for ev in ev_sorted:
            linked = [*ev.get("people", []), *ev.get("places", []), *ev.get("institutions", []), *ev.get("books", [])]
            if eid not in linked:
                continue
            cite = cites.get(f"{ev['sort']}|{ev['summary'][:40]}")
            timeline.append({
                "date": ev["display"],
                "sort": ev["sort"],
                "summary": ev["summary"],
                "linked": [
                    {"id": x, "name": ents[x]["name"], "type": ents[x]["type"]}
                    for x in linked if x != eid
                ],
                "source": source_title(ev["source"]) if ev.get("source") else None,
                "sourceRef": ev.get("sourceRef") or (cite["ref"] if cite else None),
                "sourceUrl": cite["url"] if cite and not ev.get("sourceRef") else None,
            })

        orbit_ids = [n for n, _ in neighbors[eid].most_common(ORBIT_SIZE)]
        orbit_edges = [
            {"a": a, "b": b, "w": neighbors[a][b]}
            for i, a in enumerate(orbit_ids)
            for b in orbit_ids[i + 1:]
            if neighbors[a][b] > 0
        ]

        first_pages, more = {}, {}
        for wid, ms in sorted(by_entity_work[eid].items()):
            slim = [{"ref": m["ref"], "url": m["url"], "snippet": m["snippet"], "hl": m["hl"]} for m in ms]
            first_pages[wid] = slim[:PAGE_SIZE]
            if len(slim) > PAGE_SIZE:
                more[wid] = slim[PAGE_SIZE:]

        bk = e.get("book")
        out = {
            **card(eid),
            "coords": e.get("coords"),
            "book": {
                "author": {"id": bk["author"], "name": ents[bk["author"]]["name"]},
                "written": bk["written"],
                "place": {"id": bk["place"], "name": ents[bk["place"]]["name"]} if bk.get("place") else None,
                "library": bk["library"],
            } if bk else None,
            "image": resolve_image(eid),
            "gallery": gallery.get(eid, []),
            "timeline": timeline,
            "orbit": {
                "nodes": [card(x) for x in orbit_ids],
                "edges": [{"a": eid, "b": n, "w": w} for n, w in neighbors[eid].most_common(ORBIT_SIZE)] + orbit_edges,
            },
            "works": [
                {"id": wid, "title": works[wid]["title"], "author": works[wid]["author"],
                 "url": works[wid]["url"], "total": len(by_entity_work[eid][wid]),
                 "items": first_pages[wid]}
                for wid in first_pages
            ],
            "hasMore": bool(more),
        }
        (DATA / "entities" / f"{eid}.json").write_text(json.dumps(out, ensure_ascii=False))
        if more:
            (DATA / "entities" / f"{eid}-more.json").write_text(json.dumps(more, ensure_ascii=False))

    # ---- atlas: every place with coordinates, with its top events ----
    atlas = []
    for eid, e in ents.items():
        if e["type"] != "place" or not e.get("coords"):
            continue
        evs = [ev for ev in ev_sorted
               if eid in (*ev.get("places", []),)]
        atlas.append({
            **card(eid),
            "coords": e["coords"],
            "events": [{"date": ev["display"], "summary": ev["summary"]} for ev in evs[:3]],
            "eventCount": len(evs),
        })
    (DATA / "atlas.json").write_text(json.dumps(atlas, ensure_ascii=False))

    # ---- index / events / meta ----
    index = sorted((card(eid) for eid in ents), key=lambda c: -c["mentions"])
    (DATA / "index.json").write_text(json.dumps(index, ensure_ascii=False))
    def ev_cite(ev, field):
        c = cites.get(f"{ev['sort']}|{ev['summary'][:40]}")
        return c[field] if c else None

    (DATA / "events.json").write_text(json.dumps([
        {"date": ev["display"], "sort": ev["sort"], "summary": ev["summary"],
         "linked": [{"id": x, "name": ents[x]["name"], "type": ents[x]["type"]}
                    for x in [*ev.get("people", []), *ev.get("places", []), *ev.get("institutions", []), *ev.get("books", [])]],
         "source": source_title(ev["source"]) if ev.get("source") else None,
         "sourceRef": ev.get("sourceRef") or ev_cite(ev, "ref"),
         "sourceUrl": None if ev.get("sourceRef") else ev_cite(ev, "url")}
        for ev in ev_sorted], ensure_ascii=False))
    (DATA / "meta.json").write_text(json.dumps({
        "built": date.today().isoformat(),
        "works": [{"id": w["id"], "title": w["title"], "author": w["author"], "url": w["url"]} for w in works.values()],
        "entities": len(ents),
        "mentions": len(mentions),
        "events": len(events),
    }, ensure_ascii=False, indent=1))

    sizes = sorted(((f.stat().st_size, f.name) for f in (DATA / "entities").glob("*.json")), reverse=True)
    print(f"  {len(ents)} entities, {len(mentions)} mentions, {len(events)} events")
    print(f"  index.json {(DATA/'index.json').stat().st_size:,}B; largest entity files:")
    for s, n in sizes[:5]:
        print(f"    {n} {s:,}B")
    return 0


if __name__ == "__main__":
    sys.exit(main())
