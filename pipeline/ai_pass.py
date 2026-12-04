#!/usr/bin/env python3
"""The AI pass: Claude reads the corpus against the registry.

Three subcommands, each writing a REVIEW file under build/ai/ — nothing is
applied automatically; a human merges what survives review:

  propose       mine frequent capitalized names the registry doesn't know,
                have Claude classify them into entity proposals
                -> build/ai/proposals.yaml

  disambiguate  classify every mention of an ambiguous alias between
                candidate entities (e.g. bare "Nabíl": chronicler vs
                Nabíl-i-Akbar)
                -> build/ai/overrides-suggested.yaml

  cite-events   pick the paragraph of the source work that best supports
                each registry event
                -> build/ai/event-cites.yaml  (becomes registry/event-cites.yaml
                   after review; build.py joins it onto events)

Usage:
  uv run --project . ai_pass.py propose
  uv run --project . ai_pass.py disambiguate nabil nabil,nabil-i-akbar
  uv run --project . ai_pass.py cite-events

Model: claude-sonnet-5-5 with the instruction block prompt-cached across
batched requests (same pattern as the compliance project).
"""

import json
import re
import sys
import unicodedata
from collections import Counter, defaultdict
from pathlib import Path

import yaml
from anthropic import Anthropic

ROOT = Path(__file__).resolve().parent.parent
BUILD = ROOT / "build"
AI = BUILD / "ai"
MODEL = "claude-sonnet-5-5"

APOSTROPHES = set("’‘'ʼʻ`´")


def fold(s: str) -> str:
    out = []
    for ch in s:
        if ch in APOSTROPHES:
            continue
        for d in unicodedata.normalize("NFD", ch):
            if unicodedata.combining(d):
                continue
            out.append(d.lower())
    return "".join(out)


def env_key() -> str:
    import os
    if os.environ.get("ANTHROPIC_API_KEY"):
        return os.environ["ANTHROPIC_API_KEY"]
    for f in (ROOT / ".env.local", ROOT / ".env"):
        if f.exists():
            m = re.search(r"^ANTHROPIC_API_KEY=(.+)$", f.read_text(), re.M)
            if m:
                return m.group(1).strip().strip("\"'")
    sys.exit("No ANTHROPIC_API_KEY in env or .env.local")


def load_works() -> list[dict]:
    return [json.loads(f.read_text()) for f in sorted((BUILD / "works").glob("*.json"))]


def load_registry() -> list[dict]:
    return yaml.safe_load((ROOT / "registry" / "entities.yaml").read_text())["entities"]


def ask(client: Anthropic, system: str, user: str, max_tokens: int = 8000) -> str:
    resp = client.messages.create(
        model=MODEL,
        max_tokens=max_tokens,
        system=[{"type": "text", "text": system, "cache_control": {"type": "ephemeral"}}],
        messages=[{"role": "user", "content": user}],
    )
    if resp.stop_reason == "max_tokens":
        print("  !! response truncated", file=sys.stderr)
    text = "".join(b.text for b in resp.content if b.type == "text")
    # The model sometimes wraps output in ``` fences despite instructions.
    return re.sub(r"^```[a-z]*\n|\n?```\s*$", "", text.strip(), flags=re.M)


STOP = set("""the a an and or but of in on at to from by with for as is was were be been
this that these those he she it they we you i his her its their our your my who whom whose
him them us me not no nor so yet both all any each o thou thee thy ye lord god him himself
chapter footnote page preface introduction epilogue translator author""".split())

NAME_RE = re.compile(
    r"(?<![\w’‘'ʼ])((?:[A-ZÁÉÍÓÚÀ-Þ][\w’‘'ʼ̀-ͯ-]*)"
    r"(?:[ -](?:i-|u-|of |the )?[A-ZÁÉÍÓÚÀ-Þ][\w’‘'ʼ̀-ͯ-]*){0,3})"
)


def cmd_propose(client: Anthropic):
    registry = load_registry()
    known = set()
    for e in registry:
        for a in e["aliases"] + [e["name"]]:
            known.add(fold(a))
    counts: Counter = Counter()
    samples: dict[str, str] = {}
    for work in load_works():
        for p in work["paras"]:
            for m in NAME_RE.finditer(p["text"]):
                cand = m.group(1).strip(" -")
                f = fold(cand)
                words = f.split()
                if not words or any(w in STOP for w in (words[0], words[-1])):
                    continue
                if len(f) < 4 or f in known:
                    continue
                # skip if candidate is contained in a known alias or vice versa
                if any(f in k or k in f for k in known if len(k) > 3):
                    continue
                counts[cand] += 1
                samples.setdefault(cand, p["text"][max(0, m.start() - 80):m.end() + 80])
    top = [c for c, n in counts.most_common(400) if n >= 8][:150]
    print(f"  {len(top)} candidates (≥8 occurrences) of {len(counts)} distinct")
    listing = "\n".join(
        f"- {c} (×{counts[c]}) :: …{samples[c]}…" for c in top
    )
    system = (
        "You are curating a knowledge-graph entity registry for Bahá'í history, "
        "built from God Passes By, Memorials of the Faithful, A Traveler's Narrative "
        "and The Dawn-Breakers. You receive candidate names mined from the texts "
        "(with occurrence counts and one sample context). Classify each as a proposed "
        "entity or skip it.\n\n"
        "KEEP only candidates that are: a specific person, a specific place, or a "
        "specific institution of this history. SKIP: generic titles, partial names "
        "already covered by a fuller form in the SAME list (keep the fullest), "
        "scripture/book titles, month names, dynasties used adjectivally, and "
        "anything you cannot identify with confidence.\n\n"
        "Existing registry ids (do NOT re-propose these entities under variant "
        "names): " + ", ".join(e["id"] for e in registry) + "\n\n"
        "Return YAML only, a list under key `proposals`, each item:\n"
        "  id: kebab-case\n  type: person|place|institution\n"
        "  name: canonical with Bahá'í transliteration diacritics\n"
        "  aliases: [the distinct word-forms found in the texts]\n"
        "  gloss: one factual sentence\n  era: [startYear, endYear]\n"
        "  subtype: (places only) city|town|village|province|district|fortress|shrine city\n"
        "  coords: [lat, lon]  # places only, best known\n"
        "  confidence: high|medium|low\n  count: occurrences\n"
    )
    out = ask(client, system, f"Candidates:\n{listing}", max_tokens=16000)
    AI.mkdir(parents=True, exist_ok=True)
    (AI / "proposals.yaml").write_text(out)
    print(f"  wrote build/ai/proposals.yaml ({len(out):,} chars)")


def cmd_disambiguate(client: Anthropic, entity: str, options: list[str]):
    registry = {e["id"]: e for e in load_registry()}
    mentions = json.loads((BUILD / "mentions.json").read_text())
    targets = [m for m in mentions if m["entity"] == entity]
    print(f"  {len(targets)} mentions of '{entity}' to classify among {options}")
    opts_desc = "\n".join(f"- {o}: {registry[o]['name']} — {registry[o]['gloss']}" for o in options)
    system = (
        "You disambiguate mentions in Bahá'í historical texts. Each numbered item "
        "is a snippet in which an ambiguous name was matched. Decide which entity "
        "the snippet refers to:\n" + opts_desc + "\n- other: a different person entirely\n"
        "- unclear: cannot tell from the snippet\n\n"
        "Context that helps: Nabíl-i-A'ẓam (id: nabil) is the narrator/author of The "
        "Dawn-Breakers — first-person narrative passages ('I', the chronicler, the "
        "author of this narrative) are him. Nabíl-i-Akbar is the learned mujtahid "
        "Áqá Muḥammad-i-Qá'iní.\n\n"
        "Return YAML only: a list under key `verdicts`, items {i, entity, note?} "
        "where entity is one of the option ids, 'other' or 'unclear'. Include ONLY "
        "items whose verdict differs from the current assignment "
        f"('{entity}') — matching ones are omitted."
    )
    listing = "\n".join(
        f"{i}. [{m['work']} {m['ref']}] {m['snippet']}" for i, m in enumerate(targets)
    )
    out = ask(client, system, listing, max_tokens=8000)
    AI.mkdir(parents=True, exist_ok=True)
    parsed = yaml.safe_load(out)
    suggestions = []
    for v in (parsed or {}).get("verdicts", []):
        m = targets[v["i"]]
        suggestions.append({
            "work": m["work"], "n": m["n"], "from": entity,
            "to": v["entity"], "snippet": m["snippet"][:90], "note": v.get("note", ""),
        })
    (AI / "overrides-suggested.yaml").write_text(
        yaml.safe_dump({"reassign": suggestions}, allow_unicode=True, sort_keys=False))
    print(f"  {len(suggestions)} reassignments suggested -> build/ai/overrides-suggested.yaml")


def cmd_cite_events(client: Anthropic):
    events = yaml.safe_load((ROOT / "registry" / "events.yaml").read_text())["events"]
    registry = {e["id"]: e for e in load_registry()}
    works = {w["id"]: w for w in load_works()}
    results = []
    for ev in events:
        wid = ev.get("source")
        if not wid or wid not in works:
            continue
        linked = [*ev.get("people", []), *ev.get("places", []), *ev.get("institutions", [])]
        alias_folds = {fold(a) for x in linked for a in registry[x]["aliases"]}
        # Distinctive terms from the summary itself (work titles, rare words)
        # score double — entity aliases alone surface only generic paragraphs.
        kw = {fold(w) for w in re.findall(r"[A-ZÁÉÍÓÚ][\w’‘'ʼ-]{4,}", ev["summary"])} - alias_folds
        scored = []
        for p in works[wid]["paras"]:
            ft = fold(p["text"])
            hits = sum(1 for a in alias_folds if a in ft) + 2 * sum(1 for k in kw if k in ft)
            if hits:
                scored.append((hits, p))
        scored.sort(key=lambda t: -t[0])
        cands = [p for _, p in scored[:6]]
        if not cands:
            continue
        listing = "\n".join(
            f"{i}. (para {p['n']}) {p['text'][:350]}" for i, p in enumerate(cands))
        system = (
            "Given a historical event and candidate paragraphs from its source work, "
            "pick the ONE paragraph that most directly recounts or establishes the "
            "event. Reply with just the candidate number, or NONE if none clearly does."
        )
        out = ask(client, system, f"EVENT: {ev['display']} — {ev['summary']}\n\nCANDIDATES:\n{listing}", max_tokens=200).strip()
        m = re.search(r"\b(\d+)\b", out.splitlines()[-1] if out else "")
        out = m.group(1) if m and "NONE" not in out.upper() else ""
        if out.isdigit() and int(out) < len(cands):
            p = cands[int(out)]
            ref = f"p. {p.get('pageStart')}" if "pagemap" in p else p.get("ref", f"para {p['n']}")
            if "pagemap" in p and p["pagemap"]:
                ref = f"p. {p['pagemap'][0][1]}"
            results.append({
                "key": f"{ev['sort']}|{ev['summary'][:40]}",
                "ref": ref, "url": p["url"],
            })
            print(f"  {ev['display'][:24]:24s} -> {ref}")
        else:
            print(f"  {ev['display'][:24]:24s} -> none")
    AI.mkdir(parents=True, exist_ok=True)
    (AI / "event-cites.yaml").write_text(
        yaml.safe_dump({"cites": results}, allow_unicode=True, sort_keys=False))
    print(f"  {len(results)} citations -> build/ai/event-cites.yaml")


def cmd_propose_events(client: Anthropic, works_filter=None, min_mentions=25, max_events=1):
    """For entities rich in mentions but poor in Story events, mine their
    snippets for datable events. Proposals -> build/ai/event-proposals.yaml
    for human review and merge into registry/events.yaml.

    With works_filter (list of work ids), mention counts and snippets are
    restricted to those works — e.g. a 20th-century sweep over col/cf/uhj23."""
    registry = load_registry()
    ents = {e["id"]: e for e in registry}
    events = yaml.safe_load((ROOT / "registry" / "events.yaml").read_text())["events"]
    ev_count: Counter = Counter()
    for ev in events:
        for x in (*ev.get("people", []), *ev.get("places", []),
                  *ev.get("institutions", []), *ev.get("books", [])):
            ev_count[x] += 1
    mentions = json.loads((BUILD / "mentions.json").read_text())
    if works_filter:
        mentions = [m for m in mentions if m["work"] in works_filter]
    m_count = Counter(m["entity"] for m in mentions)
    by_ent = defaultdict(list)
    for m in mentions:
        by_ent[m["entity"]].append(m)

    targets = [
        eid for eid in ents
        if m_count[eid] >= min_mentions and ev_count[eid] <= max_events
        and ents[eid]["type"] != "book"
    ]
    scope = f" within works {works_filter}" if works_filter else ""
    print(f"  {len(targets)} entities with ≥{min_mentions} mentions{scope} but ≤{max_events} events: {', '.join(targets)}")

    id_list = ", ".join(ents)
    system = (
        "You curate the event registry of a Bahá'í-history knowledge graph. "
        "Given an entity and snippets from the texts in which it is mentioned "
        "(mostly The Dawn-Breakers and God Passes By), propose up to 4 concrete, "
        "DATABLE events for its timeline. Only propose events you can identify "
        "confidently from Bahá'í history; prefer the pivotal over the incidental. "
        "Dates may be approximate (display 'c. 1848' etc.) but sort must be an "
        "ISO-ish date for ordering. Reference ONLY these registry entity ids in "
        "people/places lists: " + id_list + "\n\n"
        "Return YAML only: list under key `events`, items:\n"
        "  sort: YYYY-MM-DD\n  display: human date\n"
        "  summary: one vivid, factual sentence (the entity itself must be involved)\n"
        "  people: [ids]\n  places: [ids]\n  source: db|gpb\n"
        "  confidence: high|medium|low\n"
        "Omit events already implied by these existing summaries (they are "
        "listed with the request). If nothing confident, return events: []."
    )
    out_all = []
    for eid in targets:
        ms = by_ent[eid]
        db_first = sorted(ms, key=lambda m: (m["work"] != "db", m["n"]))
        picked, seen_para = [], set()
        for m in db_first:
            key = (m["work"], m["n"])
            if key in seen_para:
                continue
            seen_para.add(key)
            picked.append(m)
            if len(picked) >= 22:
                break
        existing = [ev["summary"] for ev in events
                    if eid in (*ev.get("people", []), *ev.get("places", []),
                               *ev.get("institutions", []), *ev.get("books", []))]
        user = (
            f"ENTITY: {eid} — {ents[eid]['name']} ({ents[eid]['gloss']})\n"
            f"EXISTING EVENTS for it: {existing or 'none'}\n\nSNIPPETS:\n"
            + "\n".join(f"- [{m['work']} {m['ref']}] {m['snippet']}" for m in picked)
        )
        out = ask(client, system, user, max_tokens=2000)
        try:
            evs = (yaml.safe_load(out) or {}).get("events", [])
        except yaml.YAMLError:
            print(f"  !! {eid}: unparseable response")
            continue
        for ev in evs:
            ev["for"] = eid
        out_all.extend(evs)
        print(f"  {eid:22s} -> {len(evs)} proposals")
    AI.mkdir(parents=True, exist_ok=True)
    (AI / "event-proposals.yaml").write_text(
        yaml.safe_dump({"events": out_all}, allow_unicode=True, sort_keys=False))
    print(f"  {len(out_all)} proposals -> build/ai/event-proposals.yaml")


def cmd_mine_reference(client: Anthropic, ref_id: str):
    """Mine a curation reference (cache/references/{id}.json — in-copyright,
    facts only) for pivotal datable events absent from the registry.
    Proposals carry the printed page; summaries must be OUR OWN WORDS,
    never the reference's phrasing. -> build/ai/ref-proposals-{id}.yaml"""
    registry = load_registry()
    ents = {e["id"]: e for e in registry}
    events = yaml.safe_load((ROOT / "registry" / "events.yaml").read_text())["events"]
    existing = "\n".join(f"- {ev['sort']} {ev['summary'][:70]}" for ev in events)
    ref = json.loads((ROOT / "cache" / "references" / f"{ref_id}.json").read_text())
    id_list = ", ".join(ents)
    system = (
        "You mine a copyrighted historical reference for FACTS to curate a "
        "Bahá'í-history timeline. From each chunk propose AT MOST 3 events, and "
        "only ones that are (a) pivotal, (b) confidently datable at least to a "
        "year, and (c) NOT already covered by the existing timeline below. "
        "Write each summary in YOUR OWN WORDS — never reproduce the reference's "
        "phrasing; no quotations. Reference ONLY these entity ids in "
        "people/places: " + id_list + "\n\nEXISTING TIMELINE:\n" + existing + "\n\n"
        "Return YAML only: key `events`, items {sort: YYYY-MM-DD, display, "
        "summary, people: [ids], places: [ids], page: printed page where "
        "recounted, confidence: high|medium|low}. Nothing confident? events: []"
    )
    out_all = []
    chunk, size, start_page = [], 0, None
    chunks = []
    for p in ref["paras"]:
        if start_page is None:
            start_page = p.get("page")
        chunk.append(p)
        size += len(p["text"])
        if size > 9000:
            chunks.append((start_page, chunk))
            chunk, size, start_page = [], 0, None
    if chunk:
        chunks.append((start_page, chunk))
    print(f"  {ref['title']}: {len(chunks)} chunks")
    for ci, (pg, ps) in enumerate(chunks):
        user = "\n".join(
            f"[p. {p.get('page') or '?'}] {p['text']}" for p in ps)
        out = ask(client, system, user, max_tokens=1500)
        try:
            evs = (yaml.safe_load(out) or {}).get("events", [])
        except yaml.YAMLError:
            print(f"  !! chunk {ci}: unparseable")
            continue
        for ev in evs:
            out_all.append(ev)
        if evs:
            print(f"  chunk {ci:3d} (p.{pg}): {len(evs)} -> " + "; ".join(str(e.get('display','?')) for e in evs))
    AI.mkdir(parents=True, exist_ok=True)
    (AI / f"ref-proposals-{ref_id}.yaml").write_text(
        yaml.safe_dump({"events": out_all}, allow_unicode=True, sort_keys=False))
    print(f"  {len(out_all)} proposals -> build/ai/ref-proposals-{ref_id}.yaml")


def main() -> int:
    client = Anthropic(api_key=env_key())
    cmd = sys.argv[1] if len(sys.argv) > 1 else ""
    if cmd == "propose":
        cmd_propose(client)
    elif cmd == "propose-events":
        works = sys.argv[2].split(",") if len(sys.argv) > 2 and sys.argv[2] != "-" else None
        mn = int(sys.argv[3]) if len(sys.argv) > 3 else 25
        mx = int(sys.argv[4]) if len(sys.argv) > 4 else 1
        cmd_propose_events(client, works, mn, mx)
    elif cmd == "disambiguate":
        cmd_disambiguate(client, sys.argv[2], sys.argv[3].split(","))
    elif cmd == "mine-reference":
        cmd_mine_reference(client, sys.argv[2])
    elif cmd == "cite-events":
        cmd_cite_events(client)
    else:
        sys.exit(__doc__)
    return 0


if __name__ == "__main__":
    sys.exit(main())
