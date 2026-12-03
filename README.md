# Nabíl

[![Deploy](https://github.com/vramdhanie/nabil/actions/workflows/deploy-prod.yml/badge.svg)](https://github.com/vramdhanie/nabil/actions/workflows/deploy-prod.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-amber.svg)](LICENSE)
[![Next.js](https://img.shields.io/badge/Next.js-static_export-black?logo=nextdotjs)](https://nextjs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind-4-38BDF8?logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![Firebase Hosting](https://img.shields.io/badge/Firebase-Hosting-FFCA28?logo=firebase&logoColor=black)](https://firebase.google.com/docs/hosting)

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

## License

The code is [MIT licensed](LICENSE). The texts of the corpus remain
© Bahá’í International Community, quoted briefly with links to their
sources; photographs are © Bahá’í International Community (Bahá’í Media
Bank) or Wikimedia Commons, as credited per image — none of these are
covered by the MIT license.

No portrait of the Báb or of Bahá’u’lláh appears on this site, in keeping
with Bahá’í practice — the build enforces this.
