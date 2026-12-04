"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { entityColor, fold, loadEntity, prefetchOrbit, useIndex } from "@/lib/data";
import type { EntityCard, EntityFile } from "@/lib/types";
import Panel from "./Panel";

const NS = "http://www.w3.org/2000/svg";
const ERA_MIN = 1817;
const ERA_MAX = new Date().getFullYear();
const MILESTONES: Record<number, string> = {
  1817: "1817", 1844: "1844", 1892: "1892", 1921: "1921", 1963: "1963",
  [ERA_MAX]: "Today",
};
const THUMB = 16; // matches the native range thumb width

interface SimNode {
  id: string;
  card: EntityCard;
  /** Rank in the orbit (0 = strongest connection). */
  idx: number;
  x: number; y: number; vx: number; vy: number; r: number;
  el: SVGGElement; shape: SVGElement; label: SVGTextElement; halo: SVGCircleElement;
  /** Dashed ring hinting the node has its own orbit beyond this view. */
  ring: SVGCircleElement;
}

const VISIBLE_START = 14;
const VISIBLE_STEP = 10;

export default function Explorer({ initial = "bahaullah" }: { initial?: string }) {
  const index = useIndex();
  const [entity, setEntity] = useState<EntityFile | null>(null);
  const [era, setEra] = useState<number>(ERA_MAX);
  const [query, setQuery] = useState("");
  // Mobile: the panel is a bottom sheet, collapsed by default so the graph
  // owns the screen; the user opens it deliberately per entity.
  const [sheetOpen, setSheetOpen] = useState(false);
  // How many orbit nodes are shown; the entity file carries up to 40.
  const [visible, setVisible] = useState(VISIBLE_START);
  const svgRef = useRef<SVGSVGElement>(null);
  const sim = useRef<{ nodes: Map<string, SimNode>; edges: { a: string; b: string; w: number; el: SVGLineElement }[]; center: string }>({ nodes: new Map(), edges: [], center: initial });
  const eraRef = useRef(era);
  useEffect(() => {
    eraRef.current = era;
  }, [era]);
  const visibleRef = useRef(visible);
  useEffect(() => {
    visibleRef.current = visible;
  }, [visible]);
  const hoverRef = useRef<string | null>(null);

  const focusOn = useCallback((id: string) => {
    sim.current.center = id;
    loadEntity(id).then((e) => {
      if (!e) {
        // Stale deep link or stored id — fall back to the default entity.
        if (id !== initial) {
          sim.current.center = initial;
          loadEntity(initial).then((fb) => {
            if (!fb) return;
            setVisible(VISIBLE_START);
            setEntity(fb);
            prefetchOrbit(fb);
            window.history.replaceState(null, "", `/?focus=${initial}`);
          });
        }
        return;
      }
      setVisible(VISIBLE_START);
      setEntity(e);
      prefetchOrbit(e);
      window.history.replaceState(null, "", `/?focus=${id}`);
      // Returning to the explorer lands the user back on this entity.
      try {
        localStorage.setItem("nabil-focus", id);
      } catch {
        /* storage unavailable — fine */
      }
    });
  }, [initial]);

  // initial load: explicit ?focus= deep link wins, then the last-visited
  // entity from localStorage, then the default.
  useEffect(() => {
    let stored: string | null = null;
    try {
      stored = localStorage.getItem("nabil-focus");
    } catch {
      /* storage unavailable */
    }
    const focus = new URLSearchParams(window.location.search).get("focus");
    focusOn(focus || stored || initial);
  }, [focusOn, initial]);

  // ---- rebuild graph DOM when the centered entity changes ----
  useEffect(() => {
    if (!entity || !svgRef.current) return;
    const svg = svgRef.current;
    const S = sim.current;
    const W = svg.clientWidth, H = svg.clientHeight;

    let defs = svg.querySelector("defs");
    let gl = svg.querySelector<SVGGElement>("g.links");
    let gn = svg.querySelector<SVGGElement>("g.nodes");
    if (!defs || !gl || !gn) {
      svg.innerHTML = "";
      defs = document.createElementNS(NS, "defs");
      gl = document.createElementNS(NS, "g"); gl.classList.add("links");
      gn = document.createElementNS(NS, "g"); gn.classList.add("nodes");
      svg.append(defs, gl, gn);
    }

    const wanted = new Map<string, EntityCard>();
    wanted.set(entity.id, entity);
    for (const n of entity.orbit.nodes.slice(0, visible)) wanted.set(n.id, n);

    // drop nodes that left the orbit
    for (const [id, n] of S.nodes) {
      if (!wanted.has(id)) { n.el.remove(); S.nodes.delete(id); }
    }
    // add new nodes (keep positions of persisting ones — that's the glide)
    let i = 0;
    for (const [id, card] of wanted) {
      i++;
      if (S.nodes.has(id)) {
        const n = S.nodes.get(id)!;
        n.card = card;
        n.idx = i - 2; // first entry is the center
        continue;
      }
      if (card.thumb && !svg.querySelector(`#ph-${CSS.escape(id)}`)) {
        const pat = document.createElementNS(NS, "pattern");
        pat.setAttribute("id", `ph-${id}`);
        pat.setAttribute("patternContentUnits", "objectBoundingBox");
        pat.setAttribute("width", "1"); pat.setAttribute("height", "1");
        const im = document.createElementNS(NS, "image");
        im.setAttribute("href", card.thumb);
        im.setAttribute("width", "1"); im.setAttribute("height", "1");
        im.setAttribute("preserveAspectRatio", "xMidYMid slice");
        pat.append(im); defs.append(pat);
      }
      const g = document.createElementNS(NS, "g") as SVGGElement;
      g.style.cursor = "pointer";
      const halo = document.createElementNS(NS, "circle") as SVGCircleElement;
      halo.setAttribute("fill", "none");
      const ring = document.createElementNS(NS, "circle") as SVGCircleElement;
      ring.setAttribute("fill", "none");
      ring.setAttribute("stroke-dasharray", "2.5 5");
      const tip = document.createElementNS(NS, "title");
      tip.textContent = `${card.name} — ${card.degree} connection${card.degree === 1 ? "" : "s"}; click to travel`;
      g.append(tip);
      const holySite = card.type === "place" && card.subtype === "holy site";
      const isBook = card.type === "book";
      const shape = holySite || isBook
        ? document.createElementNS(NS, "rect")
        : document.createElementNS(NS, "circle");
      if (holySite || isBook) shape.setAttribute("rx", "3");
      const label = document.createElementNS(NS, "text") as SVGTextElement;
      label.textContent = card.name;
      label.setAttribute("text-anchor", "middle");
      label.setAttribute("fill", "#e8e6e1");
      label.style.paintOrder = "stroke";
      label.style.stroke = "rgba(13,16,23,.85)";
      label.style.strokeWidth = "3px";
      g.append(ring, halo, shape, label);
      g.addEventListener("click", () => focusOn(id));
      g.addEventListener("mouseenter", () => { hoverRef.current = id; });
      g.addEventListener("mouseleave", () => {
        if (hoverRef.current === id) hoverRef.current = null;
      });
      gn.append(g);
      const angle = (i / wanted.size) * Math.PI * 2;
      S.nodes.set(id, {
        id, card, idx: i - 2,
        x: W / 2 + Math.cos(angle) * 230, y: H / 2 + Math.sin(angle) * 180,
        vx: 0, vy: 0,
        r: 10 + Math.sqrt(card.mentions + 2) * 0.9,
        el: g, shape, label, halo, ring,
      });
    }
    // center node gets a nudge toward the middle
    const c = S.nodes.get(entity.id);
    if (c) { c.vx += (W / 2 - c.x) * 0.1; c.vy += (H / 2 - c.y) * 0.1; }

    // rebuild edges
    for (const e of S.edges) e.el.remove();
    S.edges = [];
    for (const e of entity.orbit.edges) {
      if (!S.nodes.has(e.a) || !S.nodes.has(e.b)) continue;
      const el = document.createElementNS(NS, "line") as SVGLineElement;
      el.setAttribute("stroke-width", String(Math.min(1 + e.w / 14, 4)));
      gl.append(el);
      S.edges.push({ ...e, el });
    }
  }, [entity, focusOn, visible]);

  // ---- physics loop (imperative; never re-renders React) ----
  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    let raf = 0;
    const tick = () => {
      const S = sim.current;
      const W = svg.clientWidth, H = svg.clientHeight;
      svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
      const ns = [...S.nodes.values()];
      for (const e of S.edges) {
        const A = S.nodes.get(e.a), B = S.nodes.get(e.b);
        if (!A || !B) continue;
        const centered = e.a === S.center || e.b === S.center;
        const rest = centered ? 150 + 900 / (e.w + 8) : 235;
        let dx = B.x - A.x, dy = B.y - A.y;
        const d = Math.hypot(dx, dy) || 1;
        const f = (d - rest) * 0.004 * (centered ? 2.2 : 0.35);
        dx /= d; dy /= d;
        A.vx += dx * f; A.vy += dy * f; B.vx -= dx * f; B.vy -= dy * f;
      }
      for (let i = 0; i < ns.length; i++) {
        for (let j = i + 1; j < ns.length; j++) {
          const A = ns[i], B = ns[j];
          let dx = B.x - A.x, dy = B.y - A.y;
          const d2 = dx * dx + dy * dy || 1, d = Math.sqrt(d2);
          const f = Math.min(3000 / d2, 1.4);
          dx /= d; dy /= d;
          A.vx -= dx * f; A.vy -= dy * f; B.vx += dx * f; B.vy += dy * f;
        }
      }
      const C = S.nodes.get(S.center);
      if (C) { C.vx += (W / 2 - C.x) * 0.06; C.vy += (H / 2 - C.y) * 0.06; }
      for (const n of ns) {
        n.vx += (W / 2 - n.x) * 0.0012; n.vy += (H / 2 - n.y) * 0.0012;
        n.vx *= 0.86; n.vy *= 0.86;
        n.x += n.vx; n.y += n.vy;
        n.x = Math.max(45, Math.min(W - 45, n.x));
        n.y = Math.max(45, Math.min(H - 80, n.y));
      }
      // paint
      const year = eraRef.current;
      const alive = (card: EntityCard) =>
        year >= ERA_MAX || (card.era[0] <= year && year <= card.era[1] + 2);
      for (const e of S.edges) {
        const A = S.nodes.get(e.a), B = S.nodes.get(e.b);
        if (!A || !B) continue;
        e.el.setAttribute("x1", String(A.x)); e.el.setAttribute("y1", String(A.y));
        e.el.setAttribute("x2", String(B.x)); e.el.setAttribute("y2", String(B.y));
        const hot = e.a === S.center || e.b === S.center;
        e.el.setAttribute("stroke", hot ? "rgba(224,179,92,.35)" : "rgba(255,255,255,.08)");
        e.el.style.opacity = alive(A.card) && alive(B.card) ? "1" : "0.12";
      }
      for (const n of ns) {
        const isC = n.id === S.center;
        const r = isC ? n.r * 1.25 : n.r;
        n.el.setAttribute("transform", `translate(${n.x},${n.y})`);
        const tone = entityColor(n.card);
        const holySite = n.card.type === "place" && n.card.subtype === "holy site";
        const isBook = n.card.type === "book";
        const photo = !!n.card.thumb && !holySite && !isBook;
        n.shape.setAttribute("fill", photo ? `url(#ph-${n.id})` : tone);
        n.shape.setAttribute("fill-opacity", photo || isC ? "1" : ".82");
        if (photo || holySite) {
          n.shape.setAttribute("stroke", holySite ? "rgba(224,179,92,.8)" : tone);
          n.shape.setAttribute("stroke-width", holySite ? "1.5" : "2");
        }
        if (holySite) {
          const s = r * 1.6;
          n.shape.setAttribute("width", String(s)); n.shape.setAttribute("height", String(s));
          n.shape.setAttribute("x", String(-s / 2)); n.shape.setAttribute("y", String(-s / 2));
          n.shape.setAttribute("transform", "rotate(45)");
        } else if (isBook) {
          // Book cover: upright rounded rect, slightly taller than wide.
          const w = r * 1.5, h = r * 1.85;
          n.shape.setAttribute("width", String(w)); n.shape.setAttribute("height", String(h));
          n.shape.setAttribute("x", String(-w / 2)); n.shape.setAttribute("y", String(-h / 2));
        } else {
          n.shape.setAttribute("r", String(r));
        }
        n.halo.setAttribute("r", String(isC ? r + 7 : 0));
        n.halo.setAttribute("stroke", "rgba(224,179,92,.5)");
        n.halo.setAttribute("stroke-width", isC ? "1.5" : "0");
        // Dashed hint: this node has an orbit of its own beyond this view.
        const hint = !isC && n.card.degree > 1;
        n.ring.setAttribute("r", String(hint ? r + 5 : 0));
        n.ring.setAttribute("stroke", hint ? tone : "none");
        n.ring.setAttribute("stroke-width", hint ? "1" : "0");
        n.ring.setAttribute("stroke-opacity", ".3");
        n.label.setAttribute("y", String(r + 15));
        n.label.style.font = isC ? "600 14px Georgia, serif" : "12.5px Georgia, serif";
        // In an expanded orbit, quiet the labels of the expansion tier and
        // of small nodes — they return on hover.
        const expanded = visibleRef.current > VISIBLE_START;
        const quiet =
          expanded && !isC && hoverRef.current !== n.id &&
          (n.idx >= VISIBLE_START || n.r < 12);
        n.label.style.opacity = quiet ? "0" : "1";
        n.label.style.transition = "opacity .25s";
        n.el.style.opacity = alive(n.card) ? "1" : "0.15";
        n.el.style.transition = "opacity .4s";
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  // ---- search ----
  const hits = query && index
    ? index.filter((e) => fold(e.name).includes(fold(query.trim()))).slice(0, 7)
    : [];

  // ---- era hint: how many shown entities exist in the chosen year ----
  const eraSummary = (() => {
    if (!entity || era >= ERA_MAX) return null;
    const shown = [entity, ...entity.orbit.nodes.slice(0, visible)];
    const present = shown.filter((c) => c.era[0] <= era && era <= c.era[1] + 2).length;
    return { present, total: shown.length };
  })();

  // ---- era ticks ----
  const ticks: { y: number; label?: string }[] = [];
  for (let y = 1820; y < ERA_MAX; y += 10) ticks.push({ y });
  for (const [y, label] of Object.entries(MILESTONES)) {
    const yr = Number(y);
    const existing = ticks.find((t) => t.y === yr);
    if (existing) existing.label = label;
    else ticks.push({ y: yr, label });
  }
  ticks.sort((a, b) => a.y - b.y);
  const tickLeft = (y: number) =>
    `calc(${THUMB / 2}px + (100% - ${THUMB}px) * ${(y - ERA_MIN) / (ERA_MAX - ERA_MIN)})`;

  return (
    <div className="flex h-full min-h-0">
      <div className="relative min-w-0 flex-1">
        <div className="absolute left-4 top-4 z-10 w-72">
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search people, places… (try “Tahirih”)"
            className="w-full rounded-lg border border-white/10 bg-[#0a0d13]/90 px-3 py-2 text-sm outline-none backdrop-blur focus:border-accent/50"
          />
          {hits.length > 0 && (
            <div className="mt-1 overflow-hidden rounded-lg border border-white/10 bg-[#171c29]">
              {hits.map((h) => (
                <button
                  key={h.id}
                  onClick={() => { focusOn(h.id); setQuery(""); }}
                  className="flex w-full items-baseline gap-2 px-3 py-2 text-left text-sm hover:bg-white/5"
                >
                  <span className="rounded-full border px-1.5 text-[10px] uppercase tracking-wide"
                    style={{ color: entityColor(h), borderColor: entityColor(h) }}>
                    {h.type === "place" ? h.subtype ?? "place" : h.type}
                  </span>
                  {h.name}
                </button>
              ))}
            </div>
          )}
        </div>

        <svg ref={svgRef} className="block h-full w-full" />

        {entity && entity.orbit.nodes.length > visible && (
          <button
            onClick={() => setVisible((v) => v + VISIBLE_STEP)}
            className="absolute bottom-40 left-1/2 -translate-x-1/2 rounded-full border border-dashed border-accent/50 bg-[#0d1017]/80 px-4 py-1.5 text-xs text-accent backdrop-blur transition-colors hover:bg-accent/10 md:bottom-28"
          >
            + {Math.min(VISIBLE_STEP, entity.orbit.nodes.length - visible)} more · showing{" "}
            {visible} of {entity.orbit.nodes.length} connections
          </button>
        )}

        <div className="absolute inset-x-4 bottom-16 rounded-xl border border-white/10 bg-[#0d1017]/75 px-4 py-2.5 backdrop-blur md:inset-x-6 md:bottom-4">
          <div className="flex items-center gap-4">
            <span className="w-8 text-xs text-muted">Era</span>
            <div className="min-w-0 flex-1">
              <input
                type="range"
                min={ERA_MIN}
                max={ERA_MAX}
                value={era}
                onChange={(e) => setEra(Number(e.target.value))}
                aria-label="Era — drag to a year to see who and what was present then"
                className="w-full accent-accent"
              />
              <div className="relative mt-0.5 h-4">
                {ticks.map((t) => (
                  <span key={t.y} className="absolute top-0 flex -translate-x-1/2 flex-col items-center" style={{ left: tickLeft(t.y) }}>
                    <i className={`block w-px ${t.label ? "h-[7px] bg-accent/60" : "h-[5px] bg-white/25"}`} />
                    {t.label && (
                      <b className="mt-px font-serif text-[9.5px] font-normal text-accent">{t.label}</b>
                    )}
                  </span>
                ))}
              </div>
            </div>
            <span className="w-14 text-right font-serif text-[13px] font-semibold text-accent">
              {era >= ERA_MAX ? "Today" : era}
            </span>
          </div>
          <p className="mt-1 text-center text-[10.5px] leading-tight text-muted">
            {era >= ERA_MAX
              ? "Drag into the past — the graph keeps only the people and places of that moment."
              : eraSummary
                ? `The world of ${era}: ${eraSummary.present} of ${eraSummary.total} shown were present — the rest fade.`
                : `The world of ${era} — people and places outside this moment fade.`}
          </p>
        </div>
      </div>

      <Panel
        entity={entity}
        onTravel={focusOn}
        mobileOpen={sheetOpen}
        onMobileToggle={() => setSheetOpen((o) => !o)}
      />
    </div>
  );
}
