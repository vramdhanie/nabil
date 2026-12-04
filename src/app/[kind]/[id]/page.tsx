import fs from "node:fs";
import path from "node:path";

import Link from "next/link";
import { notFound } from "next/navigation";

import MapView from "@/components/MapView";
import type { EntityCard, EntityFile } from "@/lib/types";

const KIND_FOR_TYPE: Record<string, string> = {
  person: "people",
  place: "places",
  institution: "institutions",
  book: "books",
  concept: "concepts",
};

function readJson<T>(rel: string): T {
  return JSON.parse(fs.readFileSync(path.join(process.cwd(), rel), "utf8")) as T;
}

export function generateStaticParams() {
  const index = readJson<EntityCard[]>("public/data/index.json");
  return index.map((e) => ({ kind: KIND_FOR_TYPE[e.type], id: e.id }));
}

export async function generateMetadata({ params }: { params: Promise<{ kind: string; id: string }> }) {
  const { kind, id } = await params;
  try {
    const e = readJson<EntityFile>(`public/data/entities/${id}.json`);
    const image = e.image?.file ?? "/og.jpg";
    return {
      title: e.name,
      description: e.gloss,
      openGraph: {
        title: `${e.name} · Nabíl`,
        description: e.gloss,
        url: `https://nabil.vincentramdhanie.com/${kind}/${id}/`,
        images: [{ url: image }],
      },
      twitter: { card: "summary_large_image", title: `${e.name} · Nabíl`, description: e.gloss, images: [image] },
    };
  } catch {
    return {};
  }
}

export default async function EntityPage({ params }: { params: Promise<{ kind: string; id: string }> }) {
  const { kind, id } = await params;
  let e: EntityFile;
  try {
    e = readJson<EntityFile>(`public/data/entities/${id}.json`);
  } catch {
    notFound();
  }
  if (KIND_FOR_TYPE[e.type] !== kind) notFound();

  return (
    <div className="h-full overflow-y-auto">
      <div className="mx-auto max-w-2xl px-6 py-10">
        {e.image && (
          <div className="relative mb-6 h-56 overflow-hidden rounded-xl">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={e.image.file} alt={e.image.caption} className="h-full w-full object-cover" />
            <span className="absolute bottom-2 right-2 rounded-full bg-black/40 px-2 py-0.5 text-[10px] text-white/60">
              {e.image.caption} · {e.image.credit}
            </span>
          </div>
        )}
        <div className="text-xs uppercase tracking-wide text-muted">
          {e.type === "place" ? e.subtype ?? "place" : e.type}
        </div>
        <h1 className="mb-2 mt-1 font-serif text-4xl font-semibold">{e.name}</h1>
        <p className="mb-6 text-[15px] text-[#c9c7c1]">{e.gloss}</p>
        {e.book && (
          <p className="mb-6 flex flex-wrap items-center gap-3 text-sm">
            <Link href={`/people/${e.book.author.id}/`} className="text-person hover:underline">
              by {e.book.author.name}
            </Link>
            <span className="text-muted">{e.book.written}</span>
            <a href={e.book.library} target="_blank" rel="noopener noreferrer" className="text-book hover:underline">
              Read the full text at bahai.org →
            </a>
          </p>
        )}
        <Link
          href={`/?focus=${e.id}`}
          className="inline-block rounded-lg border border-accent/40 px-4 py-2 text-sm text-accent transition-colors hover:bg-accent/10"
        >
          Explore in the graph →
        </Link>

        {e.timeline.length > 0 && (
          <>
            <h2 className="mb-4 mt-10 font-serif text-xl font-semibold">Story</h2>
            {e.timeline.map((ev) => (
              <div key={ev.sort + ev.summary.slice(0, 20)} className="mb-5">
                <div className="font-serif text-sm font-semibold text-accent">{ev.date}</div>
                <div className="my-0.5 text-[15px]">{ev.summary}</div>
                {ev.source && (
                  <div className="text-xs italic text-muted">
                    {ev.sourceUrl ? (
                      <a href={ev.sourceUrl} target="_blank" rel="noopener noreferrer" className="hover:text-place hover:underline">
                        {ev.source}, {ev.sourceRef} →
                      </a>
                    ) : (
                      <>{ev.source}{ev.sourceRef ? `, ${ev.sourceRef}` : ""}</>
                    )}
                  </div>
                )}
              </div>
            ))}
          </>
        )}

        {e.works.length > 0 && (
          <>
            <h2 className="mb-4 mt-10 font-serif text-xl font-semibold">In the texts</h2>
            {e.works.map((w) => (
              <div key={w.id} className="mb-6">
                <div className="mb-2 font-serif text-[15px] font-semibold">
                  {w.title}
                  <span className="ml-2 font-sans text-xs font-normal text-muted">
                    {w.total} mention{w.total === 1 ? "" : "s"}
                  </span>
                </div>
                {w.items.slice(0, 6).map((it, i) => (
                  <blockquote
                    key={`${w.id}-${i}`}
                    className="my-2 rounded-r-lg border-l-2 border-accent/50 bg-white/[0.025] px-3 py-1.5 text-sm text-[#c9c7c1]"
                  >
                    {it.snippet.slice(0, it.hl[0])}
                    <mark>{it.snippet.slice(it.hl[0], it.hl[1])}</mark>
                    {it.snippet.slice(it.hl[1])}
                    <span className="mt-0.5 block text-[11.5px] text-muted">
                      {it.ref} ·{" "}
                      <a
                        href={it.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-place hover:underline"
                      >
                        read at bahai.org →
                      </a>
                    </span>
                  </blockquote>
                ))}
              </div>
            ))}
          </>
        )}

        {e.gallery.length > 0 && (
          <>
            <h2 className="mb-4 mt-10 font-serif text-xl font-semibold">Photographs</h2>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {e.gallery.map((g) => (
                <a key={g.file} href={g.source} target="_blank" rel="noopener noreferrer" className="group block" title={`${g.caption} — view at media.bahai.org`}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={g.file} alt={g.caption} loading="lazy" className="aspect-[4/3] w-full rounded-lg object-cover transition-opacity group-hover:opacity-85" />
                  <span className="mt-1 block text-[11px] leading-snug text-muted">{g.caption}</span>
                </a>
              ))}
            </div>
            <p className="mt-2 text-[11px] text-muted/70">
              Photographs © Bahá’í International Community ·{" "}
              <a href="https://media.bahai.org/" className="hover:underline">Bahá’í Media Bank</a>
            </p>
          </>
        )}

        {e.coords && (
          <>
            <h2 className="mb-4 mt-10 font-serif text-xl font-semibold">Location</h2>
            <div className="h-72 overflow-hidden rounded-xl border border-white/10">
              <MapView
                coords={e.coords}
                name={e.name}
                zoom={e.subtype && ["holy site", "building", "prison"].includes(e.subtype) ? 14 : e.subtype === "fortress" ? 10 : 6}
              />
            </div>
          </>
        )}

        {e.orbit.nodes.length > 0 && (
          <>
            <h2 className="mb-4 mt-10 font-serif text-xl font-semibold">Connected</h2>
            <div className="flex flex-wrap gap-2">
              {e.orbit.nodes.map((n) => (
                <Link
                  key={n.id}
                  href={`/${KIND_FOR_TYPE[n.type]}/${n.id}/`}
                  className="rounded-full border border-white/10 bg-white/5 px-3 py-1 text-sm transition-colors hover:border-accent hover:text-accent"
                >
                  {n.name}
                </Link>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
