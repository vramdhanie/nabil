# Nabíl

An interactive knowledge graph of the people, places and events of Bahá’í
history, built from the authoritative texts at
[bahai.org/library](https://www.bahai.org/library/) — every connection cited
and deep-linked to its source paragraph.

**Live:** [nabil.vincentramdhanie.com](https://nabil.vincentramdhanie.com)

See [DESIGN.md](DESIGN.md) for the architecture.

## Develop

```bash
pnpm install
pnpm dev
```

## Rebuild the data

```bash
cd pipeline
uv run --project . download.py   # fetch any new corpus works
uv run --project . parse.py
uv run --project . scan.py
uv run --project . build.py      # writes public/data/
```

Deploys to Firebase Hosting (project `nabil-1844`) on push to `main`.

Texts © Bahá’í International Community, quoted briefly with source links.
No portrait of the Báb or of Bahá’u’lláh appears on this site, in keeping
with Bahá’í practice — the build enforces this.
