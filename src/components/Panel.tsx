"use client";

import { useState } from "react";

import { entityColor, loadJson, typeLabel } from "@/lib/data";
import type { EntityFile, MentionItem } from "@/lib/types";

function Snippet({ item, url }: { item: MentionItem; url: string }) {
  const [a, b] = item.hl;
  return (
    <blockquote className="my-1.5 rounded-r-lg border-l-2 border-accent/50 bg-white/[0.025] px-3 py-1.5 text-[13.5px] text-[#c9c7c1]">
      {item.snippet.slice(0, a)}
      <mark>{item.snippet.slice(a, b)}</mark>
      {item.snippet.slice(b)}
      <span className="mt-0.5 block text-[11.5px] text-muted">
        para {item.n} ·{" "}
        <a href={`${url}#${item.anchor}`} target="_blank" rel="noopener noreferrer" className="text-place no-underline hover:underline">
          read at bahai.org →
        </a>
      </span>
    </blockquote>
  );
}

export default function Panel({
  entity,
  onTravel,
}: {
  entity: EntityFile | null;
  onTravel: (id: string) => void;
}) {
  if (!entity) {
    return (
      <aside className="flex w-[400px] shrink-0 items-center justify-center border-l border-white/10 bg-panel text-sm text-muted">
        Loading…
      </aside>
    );
  }
  // Keyed by entity id, so tab/pagination state resets on travel.
  return <PanelContent key={entity.id} entity={entity} onTravel={onTravel} />;
}

function PanelContent({
  entity,
  onTravel,
}: {
  entity: EntityFile;
  onTravel: (id: string) => void;
}) {
  const [tab, setTab] = useState<"story" | "mentions">(
    entity.timeline.length === 0 ? "mentions" : "story",
  );
  const [more, setMore] = useState<Record<string, MentionItem[]> | null>(null);

  const color = entityColor(entity);
  const showMore = () =>
    loadJson<Record<string, MentionItem[]>>(`/data/entities/${entity.id}-more.json`).then(setMore);

  return (
    <aside className="flex w-[400px] shrink-0 flex-col border-l border-white/10 bg-panel">
      {entity.image && (
        <div className="relative h-[150px] flex-none overflow-hidden">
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
      </div>
      <div className="flex flex-none border-b border-white/10">
        {(["story", "mentions"] as const).map((t) => (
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
      <div className="flex-1 overflow-y-auto px-5 py-3.5">
        {tab === "story" ? (
          entity.timeline.length === 0 ? (
            <p className="text-[13px] text-muted">
              No curated events yet for this entry — see Mentions for every passage in the texts.
            </p>
          ) : (
            entity.timeline.map((ev) => (
              <div key={ev.sort + ev.summary.slice(0, 20)} className="relative pb-4 pl-5 [&:not(:last-child)]:before:absolute [&:not(:last-child)]:before:bottom-[-2px] [&:not(:last-child)]:before:left-[5px] [&:not(:last-child)]:before:top-[7px] [&:not(:last-child)]:before:w-px [&:not(:last-child)]:before:bg-white/10 after:absolute after:left-[1.5px] after:top-[6px] after:h-2 after:w-2 after:rounded-full after:bg-accent after:shadow-[0_0_8px_rgba(224,179,92,.6)]">
                <div className="font-serif text-xs font-semibold tracking-wide text-accent">{ev.date}</div>
                <div className="my-0.5 text-sm">{ev.summary}</div>
                {ev.source && <div className="text-xs italic text-muted">{ev.source}</div>}
                <div className="mt-1 flex flex-wrap gap-1.5">
                  {ev.linked.map((l) => (
                    <button
                      key={l.id}
                      onClick={() => onTravel(l.id)}
                      className="rounded-full border border-white/10 bg-white/5 px-2 py-0.5 text-[11.5px] transition-colors hover:border-current"
                      style={{ ["--tw-text-opacity" as string]: 1 }}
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
        ) : (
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
                  <Snippet key={`${w.id}-${i}`} item={it} url={w.url} />
                ))}
                {more?.[w.id]?.map((it, i) => (
                  <Snippet key={`m-${w.id}-${i}`} item={it} url={w.url} />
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
    </aside>
  );
}
