"use client";

import { useState } from "react";

import { entityColor, loadJson, typeLabel } from "@/lib/data";
import type { EntityFile, MentionItem } from "@/lib/types";
import MapView from "./MapView";

function Snippet({ item }: { item: MentionItem }) {
  const [a, b] = item.hl;
  return (
    <blockquote className="my-1.5 rounded-r-lg border-l-2 border-accent/50 bg-white/[0.025] px-3 py-1.5 text-[13.5px] text-[#c9c7c1]">
      {item.snippet.slice(0, a)}
      <mark>{item.snippet.slice(a, b)}</mark>
      {item.snippet.slice(b)}
      <span className="mt-0.5 block text-[11.5px] text-muted">
        {item.ref} ·{" "}
        <a href={item.url} target="_blank" rel="noopener noreferrer" className="text-place no-underline hover:underline">
          read at bahai.org →
        </a>
      </span>
    </blockquote>
  );
}

export default function Panel({
  entity,
  onTravel,
  mobileOpen,
  onMobileToggle,
}: {
  entity: EntityFile | null;
  onTravel: (id: string) => void;
  mobileOpen: boolean;
  onMobileToggle: () => void;
}) {
  return (
    <aside
      className={`fixed inset-x-0 bottom-0 z-30 flex flex-col border-t border-white/10 bg-panel transition-[height] duration-300 ${
        mobileOpen ? "h-[72dvh]" : "h-12"
      } md:static md:h-full md:w-[400px] md:border-l md:border-t-0 md:transition-none`}
    >
      {/* Mobile handle: the graph owns the screen; open the sheet deliberately. */}
      <button
        onClick={onMobileToggle}
        className="flex h-12 flex-none items-center gap-2.5 px-4 text-left md:hidden"
      >
        {entity ? (
          <>
            <span
              className="rounded-full border px-1.5 text-[10px] uppercase tracking-wide"
              style={{ color: entityColor(entity), borderColor: entityColor(entity) }}
            >
              {typeLabel(entity)}
            </span>
            <span className="min-w-0 flex-1 truncate font-serif text-[15px] font-semibold">
              {entity.name}
            </span>
          </>
        ) : (
          <span className="flex-1 text-sm text-muted">Loading…</span>
        )}
        <span className={`text-muted transition-transform ${mobileOpen ? "rotate-180" : ""}`}>▲</span>
      </button>
      <div className={`${mobileOpen ? "flex" : "hidden"} min-h-0 flex-1 flex-col md:flex`}>
        {entity ? (
          <PanelContent key={entity.id} entity={entity} onTravel={onTravel} />
        ) : (
          <div className="flex flex-1 items-center justify-center text-sm text-muted">Loading…</div>
        )}
      </div>
    </aside>
  );
}

type Tab = "story" | "photos" | "map" | "mentions";

function PanelContent({
  entity,
  onTravel,
}: {
  entity: EntityFile;
  onTravel: (id: string) => void;
}) {
  // Optional-chained: a cached pre-gallery entity JSON must not crash the app.
  const gallery = entity.gallery ?? [];
  const tabs: Tab[] = ["story"];
  if (gallery.length > 0) tabs.push("photos");
  if (entity.coords) tabs.push("map");
  tabs.push("mentions");
  const [tab, setTab] = useState<Tab>(entity.timeline.length === 0 ? "mentions" : "story");
  const [more, setMore] = useState<Record<string, MentionItem[]> | null>(null);

  const color = entityColor(entity);
  const showMore = () =>
    loadJson<Record<string, MentionItem[]>>(`/data/entities/${entity.id}-more.json`).then(setMore);
  const mapZoom =
    entity.subtype && ["holy site", "building", "prison"].includes(entity.subtype)
      ? 14
      : entity.subtype === "fortress"
        ? 10
        : 6;

  return (
    <>
      {entity.image && tab !== "map" && (
        <div className="relative hidden h-[150px] flex-none overflow-hidden sm:block">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={entity.image.file} alt={entity.image.caption} className="h-full w-full object-cover" />
          <div className="absolute inset-0 bg-gradient-to-b from-panel/5 from-40% to-panel" />
          <span className="absolute bottom-1.5 right-2 rounded-full bg-black/35 px-2 text-[10px] text-white/55">
            {entity.image.standin ? `${entity.image.caption} · ` : ""}{entity.image.credit}
          </span>
        </div>
      )}
      <div className="border-b border-white/10 px-5 pb-3 pt-3">
        <div className="text-[11px] uppercase tracking-wide" style={{ color }}>
          {typeLabel(entity)}
        </div>
        <h2 className="my-0.5 font-serif text-[26px] font-semibold">{entity.name}</h2>
        <p className="text-[13.5px] text-muted">{entity.gloss}</p>
        {entity.book && (
          <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
            <button
              onClick={() => onTravel(entity.book!.author.id)}
              className="rounded-full border border-white/10 bg-white/5 px-2.5 py-0.5 transition-colors hover:border-person hover:text-person"
            >
              by {entity.book.author.name}
            </button>
            <span className="text-muted">{entity.book.written}</span>
            <a
              href={entity.book.library}
              target="_blank"
              rel="noopener noreferrer"
              className="ml-auto rounded-full border border-book/40 px-2.5 py-0.5 text-book transition-colors hover:bg-book/10"
            >
              Read at bahai.org →
            </a>
          </div>
        )}
      </div>
      <div className="flex flex-none border-b border-white/10">
        {tabs.map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`flex-1 border-b-2 py-2 text-[13px] capitalize ${
              tab === t ? "border-accent text-foreground" : "border-transparent text-muted"
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      {tab === "map" && entity.coords ? (
        <div className="min-h-0 flex-1">
          <MapView coords={entity.coords} name={entity.name} zoom={mapZoom} />
        </div>
      ) : (
        <div className="flex-1 overflow-y-auto px-5 py-3.5">
          {tab === "story" && (
            entity.timeline.length === 0 ? (
              <p className="text-[13px] text-muted">
                No curated events yet for this entry — see Mentions for every passage in the texts.
              </p>
            ) : (
              entity.timeline.map((ev) => (
                <div key={ev.sort + ev.summary.slice(0, 20)} className="relative pb-4 pl-5 [&:not(:last-child)]:before:absolute [&:not(:last-child)]:before:bottom-[-2px] [&:not(:last-child)]:before:left-[5px] [&:not(:last-child)]:before:top-[7px] [&:not(:last-child)]:before:w-px [&:not(:last-child)]:before:bg-white/10 after:absolute after:left-[1.5px] after:top-[6px] after:h-2 after:w-2 after:rounded-full after:bg-accent after:shadow-[0_0_8px_rgba(224,179,92,.6)]">
                  <div className="font-serif text-xs font-semibold tracking-wide text-accent">{ev.date}</div>
                  <div className="my-0.5 text-sm">{ev.summary}</div>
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
                  <div className="mt-1 flex flex-wrap gap-1.5">
                    {ev.linked.map((l) => (
                      <button
                        key={l.id}
                        onClick={() => onTravel(l.id)}
                        className="rounded-full border border-white/10 bg-white/5 px-2 py-0.5 text-[11.5px] transition-colors hover:border-current"
                        onMouseEnter={(e) => (e.currentTarget.style.color = entityColor(l))}
                        onMouseLeave={(e) => (e.currentTarget.style.color = "")}
                      >
                        {l.name}
                      </button>
                    ))}
                  </div>
                </div>
              ))
            )
          )}

          {tab === "photos" && (
            <div className="grid grid-cols-2 gap-2.5 pb-4">
              {gallery.map((g) => (
                <a
                  key={g.file}
                  href={g.source}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group block"
                  title={`${g.caption} — view at media.bahai.org`}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={g.file}
                    alt={g.caption}
                    loading="lazy"
                    className="aspect-[4/3] w-full rounded-lg object-cover transition-opacity group-hover:opacity-85"
                  />
                  <span className="mt-1 block text-[11px] leading-snug text-muted">{g.caption}</span>
                </a>
              ))}
              <p className="col-span-2 mt-1 text-[10.5px] text-muted/70">
                Photographs © Bahá’í International Community ·{" "}
                <a href="https://media.bahai.org/" target="_blank" rel="noopener noreferrer" className="hover:underline">
                  Bahá’í Media Bank
                </a>
              </p>
            </div>
          )}

          {tab === "mentions" && (
            <>
              {entity.works.length === 0 && (
                <p className="text-[13px] text-muted">No mentions found in the current corpus.</p>
              )}
              {entity.works.map((w) => (
                <div key={w.id} className="mb-4">
                  <div className="font-serif text-[13px] font-semibold">
                    {w.title}
                    <span className="ml-2 font-sans text-[11px] font-normal text-muted">
                      {w.total} mention{w.total === 1 ? "" : "s"}
                    </span>
                  </div>
                  {w.items.map((it, i) => (
                    <Snippet key={`${w.id}-${i}`} item={it} />
                  ))}
                  {more?.[w.id]?.map((it, i) => (
                    <Snippet key={`m-${w.id}-${i}`} item={it} />
                  ))}
                </div>
              ))}
              {entity.hasMore && !more && (
                <button onClick={showMore} className="mb-4 w-full rounded-lg border border-white/10 py-2 text-[13px] text-accent hover:bg-white/5">
                  Show all mentions
                </button>
              )}
            </>
          )}
        </div>
      )}
    </>
  );
}
