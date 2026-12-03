# Nabíl — design

A knowledge graph of the people, places and events of Bahá’í history, built
from the authoritative texts at bahai.org/library. Named for Nabíl-i-A‘ẓam,
chronicler of *The Dawn-Breakers* (the About page tells this story).

Live at **nabil.vincentramdhanie.com** · Firebase project **nabil-1844** ·
Next.js static export + TypeScript + Tailwind.

## Principles

- **Every claim is cited.** Mentions carry snippets that deep-link to the
  exact paragraph at bahai.org (`{work-url}#{anchor}` — the library's stable
  `brl-location` ids survive in the downloadable single-page HTML). The site
  is a doorway into the library, not a replacement.
- **No portraits of the Báb or Bahá’u’lláh — enforced, not remembered.**
  Registry `imagePolicy: portrait-never`; the build FAILS if an image is ever
  attached to a flagged entity. Their pages show their Shrines (`standin`),
  with no explanatory caption.
- **The graph loads partially by design.** Each entity file carries its own
  ego network; the explorer renders only the current orbit and fetches
  neighbors on demand (prefetching the top of the orbit after each travel).
  Hub entities paginate mentions into `{id}-more.json`. There is no cliff.

## Entity model

`type`: person | place | institution | concept (phase 3+).
Places carry a `subtype`: city, holy site, fortress, prison, building…
The Seat of the Universal House of Justice is a place/building linked to the
institution by a strong edge — same pattern as Shrine ↔ the Báb.

Graph legend: amber circles = people, teal = places, gold-ringed teal
diamonds = holy sites, lapis = institutions. Node size = mention count;
photographed entities render the photo clipped in the node.

## Pipeline (`pipeline/`, Python + uv)

```
works.yaml      corpus manifest (adding a work = one entry)
download.py  →  corpus/{id}.xhtml       committed, fetched once
parse.py     →  build/works/{id}.json   paragraphs {n, anchor, section, text}
scan.py      →  build/mentions.json     deterministic alias scan
build.py     →  public/data/…           validated, denormalized app data
```

- **Parsing gotcha:** transliteration digraphs are marked up as
  `<u>Sh</u>ay<u>kh</u>` — text must be joined with NO separator or words
  split apart ("sh ay kh").
- **Matching:** both sides diacritic-/case-/apostrophe-folded
  (Shíráz == Shiraz, ‘Akká == Akka); word-boundary checked (Báb never matches
  inside Bábí); longest alias first with consumed spans (Shrine of the Báb ≻
  the Báb; Bábu’l-Báb credits Mullá Ḥusayn).
- **Registries are curated, AI-assisted** (`registry/`): `entities.yaml`
  (aliases are the hard problem), `events.yaml` (the timeline spine — one
  event joins people+places+date and appears on every linked page),
  `images.yaml` (downloaded files only, credit+license per image).
- Phase-2 AI pass (Anthropic API, prompt-cached): propose new entities,
  disambiguate shared names (e.g. bare "Nabíl" is also Nabíl-i-Akbar),
  paragraph-level event citations, History-tab prose for places.

## Data layout (`public/data/`)

- `index.json` — one card per entity (search/browse; AI-search grounding later)
- `entities/{id}.json` — profile, image, timeline, orbit (nodes+edges),
  mentions grouped by work (first 20/work), `hasMore`
- `entities/{id}-more.json` — overflow mentions, fetched on demand
- `events.json`, `meta.json`

## App

- `/` — the explorer: force-directed ego graph (imperative SVG, React never
  re-renders per frame), search (diacritic-folded), era slider 1817→today
  with decade ticks and gold milestone gradations (1844, 1892, 1921, 1963);
  out-of-era nodes dim. Side panel: Story / Mentions tabs.
- `/people/{id}/`, `/places/{id}/`, `/institutions/{id}/` — prerendered
  pages for every entity (SEO + no-JS), linking into the explorer.
- `/timeline/`, `/library/`, `/about/`.

## Photos

media.bahai.org (Bahá’í Media Bank) is the preferred source — it's a Gatsby
site: themes at `/page-data/{theme}/page-data.json`, assets on DatoCMS
(resizable via `?w=`), so the harvest is plain HTTP (`pipeline/mediabank.py`,
driven by `registry/mediabank.yaml` mapping collection → entity → limit).
Credit “© Bahá’í International Community”, each photo linking its
media.bahai.org detail page. Review harvested captions before committing.
Wikimedia Commons as fallback (`registry/images.yaml` primaries). Always
downloaded into `public/images/`, never hotlinked.

Galleries render in a Photos tab (panel + prerendered pages). The Media
Bank publishes no portraits of the Báb or Bahá’u’lláh, so even their
gallery collections are practice-consistent; the primary-image
`portrait-never` build rule still stands.

## Maps

Places carry `coords: [lat, lon]` in the registry. A Map tab (panel) and a
Location section (prerendered pages) render Leaflet with CARTO dark-matter
tiles (OSM + CARTO attribution), zoom by subtype (building/holy site 14,
fortress 10, city 6). Historic-site coordinates (Ṭabarsí, Badasht, Chihríq,
Síyáh-Chál) are best-known approximations.

## Mobile

The side panel is a bottom sheet on small screens: collapsed to a name bar
by default (the graph owns the screen), expanded deliberately per entity.
The era bar sits above the collapsed sheet.

## Corpus phases

1. God Passes By, Memorials of the Faithful, A Traveler’s Narrative ✅
2. The Dawn-Breakers ✅ (reference.bahai.org, printed-page citations)
   + UHJ message of 28 Nov 2023 for the modern era ✅
3. AI pass ✅ (`pipeline/ai_pass.py`): entity proposals, mention
   disambiguation (registry/overrides.yaml), paragraph-level event
   citations (registry/event-cites.yaml) — all human-reviewed.

## Planned (each awaits Vincent's go-ahead)

- **Book as a first-class entity type**: every book by Bahá'u'lláh, the
  Báb, ‘Abdu’l-Bahá and Shoghi Effendi as a graph entity — synopsis,
  link to the text in the library, date and place of revelation/writing
  where known. The existing revelation events become each book's Story;
  mentions of book titles in the corpus become edges (title aliases:
  Kitáb-i-Íqán, Hidden Words…). Likely node shape: an open-book glyph or
  scroll tone distinct from person/place/institution.
- **The Bahá'í World volumes 1–20**
  (bahai.org/library/other-literature/periodicals-supplementary-materials/bahai-world):
  parse for last-century history — survey the volumes' format first
  (likely PDF-heavy; may need a different extraction path).
- Epistle to the Son of the Wolf, Kitáb-i-Íqán and further works into
  the scanned corpus; more Media Bank collections (Riḍván Garden,
  Mazra‘ih, House of ‘Abbúd — new place entities first).
- **Browse pages**: an index of people and an index of places (the app
  has only search + detail pages today) — filterable by type/subtype,
  sorted by mention count, with thumbnails.
- **‘Abdu’l-Bahá's travels (1910–1913)**: mine dated-and-placed events
  from The Promulgation of Universal Peace (every 1912 talk carries
  city+date; bahai.org xhtml, parser-ready), Paris Talks (1911), and
  ‘Abdu’l-Bahá in London (reference.bahai.org `/en/t/ab/ABL/`, the
  refbahai parser already handles that site), anchored by the God
  Passes By journey chapters. Mahmúd's Diary is the day-by-day gold
  standard but sits outside the official library — curation reference
  only. Brings London/Paris/America place entities with it.
- **Ruhi books (Vincent's PDFs)**: use as curation references for
  events, glosses and History-tab prose — NOT quoted or republished on
  the site (Ruhi Institute copyright), and the PDFs stay gitignored
  out of the repo, compliance-project style.
- Concepts as an entity type; AI-driven search over the same JSON;
  History tab for places.
