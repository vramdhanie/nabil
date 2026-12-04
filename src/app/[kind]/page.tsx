import fs from "node:fs";
import path from "node:path";

import Link from "next/link";
import { notFound } from "next/navigation";

import type { EntityCard } from "@/lib/types";

const KINDS: Record<string, { type: string; title: string; blurb: string }> = {
  people: {
    type: "person",
    title: "People",
    blurb: "Everyone the texts name — heroes, martyrs, sovereigns and persecutors — ranked by how often the texts speak of them.",
  },
  places: {
    type: "place",
    title: "Places",
    blurb: "The geography of the Revelation: cities and villages of Persia, the fortresses of Ádhirbáyján, the exile road to ‘Akká, the slopes of Carmel.",
  },
  institutions: {
    type: "institution",
    title: "Institutions",
    blurb: "The bodies the Faith raised up, from the first Letters of the Living to the Universal House of Justice.",
  },
  books: {
    type: "book",
    title: "Books",
    blurb: "The written word at the heart of this history — each book with where and when it was revealed, and a link to its full text.",
  },
};

// Places read better grouped than ranked flat.
const PLACE_GROUPS: [string, string[]][] = [
  ["Holy sites", ["holy site"]],
  ["Houses of Worship", ["temple"]],
  ["Cities, towns & villages", ["city", "town", "village", "hamlet", "locality"]],
  ["Provinces, regions & countries", ["province", "district", "region", "country", "mountain"]],
  ["Fortresses & prisons", ["fortress", "prison"]],
  ["Buildings", ["building"]],
];

function colorFor(card: EntityCard): string {
  if (card.type === "place" && card.subtype === "holy site") return "var(--holy)";
  const tones: Record<string, string> = {
    person: "var(--person)",
    place: "var(--place)",
    institution: "var(--institution)",
  };
  return tones[card.type] ?? "var(--accent)";
}

export function generateStaticParams() {
  return Object.keys(KINDS).map((kind) => ({ kind }));
}

export async function generateMetadata({ params }: { params: Promise<{ kind: string }> }) {
  const { kind } = await params;
  const k = KINDS[kind];
  if (!k) return {};
  return {
    title: k.title,
    description: k.blurb,
    openGraph: {
      title: `${k.title} · Nabíl`,
      description: k.blurb,
      url: `https://nabil.vincentramdhanie.com/${kind}/`,
      images: [{ url: "/og.jpg" }],
    },
    twitter: { card: "summary_large_image", title: `${k.title} · Nabíl`, description: k.blurb, images: ["/og.jpg"] },
  };
}

function Card({ e, kind }: { e: EntityCard; kind: string }) {
  const color = colorFor(e);
  return (
    <Link
      href={`/${kind}/${e.id}/`}
      className="flex items-center gap-3 rounded-xl border border-white/10 bg-panel p-3 transition-colors hover:border-accent/40"
    >
      {e.thumb ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={e.thumb} alt="" className="h-12 w-12 flex-none rounded-full object-cover" style={{ border: `2px solid ${color}` }} />
      ) : (
        <span
          className="flex h-12 w-12 flex-none items-center justify-center rounded-full font-serif text-lg"
          style={{ background: "color-mix(in srgb, " + color + " 18%, transparent)", color }}
        >
          {e.name.replace(/^(?:The\s+|[‘’'ʻ\s])+/, "").charAt(0)}
        </span>
      )}
      <span className="min-w-0">
        <span className="block truncate font-serif text-[15px] font-semibold">{e.name}</span>
        <span className="block truncate text-xs text-muted">{e.gloss}</span>
        <span className="mt-0.5 block text-[10.5px] tabular-nums text-muted/70">
          {e.mentions.toLocaleString()} mention{e.mentions === 1 ? "" : "s"}
          {e.subtype && e.type !== "person" ? ` · ${e.subtype}` : ""}
        </span>
      </span>
    </Link>
  );
}

export default async function BrowsePage({ params }: { params: Promise<{ kind: string }> }) {
  const { kind } = await params;
  const k = KINDS[kind];
  if (!k) notFound();
  const index: EntityCard[] = JSON.parse(
    fs.readFileSync(path.join(process.cwd(), "public/data/index.json"), "utf8"),
  );
  const items = index.filter((e) => e.type === k.type).sort((a, b) => b.mentions - a.mentions);

  let groups: [string, EntityCard[]][];
  if (k.type === "place") {
    groups = PLACE_GROUPS.map(([label, subs]): [string, EntityCard[]] => [
      label,
      items.filter((e) => subs.includes(e.subtype ?? "")),
    ]).filter(([, g]) => g.length > 0);
  } else if (k.type === "book") {
    // For books, subtype carries the author's name; keep chronology of authors.
    const authors = [...new Set(items.map((e) => e.subtype ?? "Other"))];
    groups = authors.map((a) => [a, items.filter((e) => (e.subtype ?? "Other") === a)]);
  } else {
    groups = [["", items]];
  }

  return (
    <div className="h-full overflow-y-auto">
      <div className="mx-auto max-w-3xl px-6 py-12">
        <h1 className="mb-2 font-serif text-3xl font-semibold">{k.title}</h1>
        <p className="mb-8 max-w-xl text-sm text-muted">
          {k.blurb} Click any entry for its story and sources, or open it in the{" "}
          <Link href="/" className="text-place hover:underline">explorer</Link>.
        </p>
        {groups.map(([label, group]) => (
          <section key={label || "all"} className="mb-10">
            {label && (
              <h2 className="mb-3 font-serif text-lg font-semibold text-accent">{label}</h2>
            )}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {group.map((e) => (
                <Card key={e.id} e={e} kind={kind} />
              ))}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
