"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";

import "leaflet/dist/leaflet.css";

interface AtlasPlace {
  id: string;
  name: string;
  subtype: string | null;
  gloss: string;
  coords: [number, number];
  thumb: string | null;
  mentions: number;
  eventCount: number;
  events: { date: string; summary: string }[];
}

const TONE: Record<string, string> = {
  "holy site": "#7ac9b4",
  default: "#4fb8a8",
};

function esc(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

/** Full-page atlas: every place in the graph, hover for its story. */
export default function AtlasMap() {
  const ref = useRef<HTMLDivElement>(null);
  const router = useRouter();

  useEffect(() => {
    let map: import("leaflet").Map | undefined;
    let cancelled = false;
    Promise.all([import("leaflet"), fetch("/data/atlas.json").then((r) => r.json())]).then(
      ([L, places]: [typeof import("leaflet"), AtlasPlace[]]) => {
        if (cancelled || !ref.current) return;
        map = L.map(ref.current, { worldCopyJump: true }).setView([34.5, 44], 5);
        const esri = "https://server.arcgisonline.com/ArcGIS/rest/services/Canvas";
        L.tileLayer(`${esri}/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}`, {
          attribution:
            'Esri, HERE, Garmin &copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
          maxZoom: 16,
        }).addTo(map);
        L.tileLayer(`${esri}/World_Dark_Gray_Reference/MapServer/tile/{z}/{y}/{x}`, { maxZoom: 16 }).addTo(map);

        for (const p of places) {
          const tone = TONE[p.subtype ?? ""] ?? TONE.default;
          const m = L.circleMarker(p.coords, {
            radius: Math.min(6 + Math.sqrt(p.mentions + p.eventCount * 10) * 0.8, 16),
            color: tone,
            weight: p.subtype === "holy site" ? 2.5 : 1.5,
            fillColor: tone,
            fillOpacity: 0.4,
          }).addTo(map!);
          const events = p.events
            .map(
              (ev) =>
                `<div style="margin-top:4px"><span style="color:#e0b35c;font-family:Georgia,serif;font-size:11px">${esc(ev.date)}</span><br>${esc(ev.summary.length > 140 ? ev.summary.slice(0, 140) + "…" : ev.summary)}</div>`,
            )
            .join("");
          const more = p.eventCount > p.events.length
            ? `<div style="margin-top:4px;color:#8a8f9c">+ ${p.eventCount - p.events.length} more events…</div>`
            : "";
          m.bindTooltip(
            `<div style="max-width:280px;font:12.5px -apple-system,sans-serif;line-height:1.45">
              <div style="font:600 15px Georgia,serif">${esc(p.name)}</div>
              <div style="color:#8a8f9c;font-size:11px;text-transform:uppercase;letter-spacing:.5px">${esc(p.subtype ?? "place")}${p.mentions ? ` · ${p.mentions} mentions` : ""}</div>
              <div style="margin-top:3px;color:#444">${esc(p.gloss)}</div>${events}${more}
              <div style="margin-top:5px;color:#4fb8a8">Click to open ${esc(p.name)} →</div>
            </div>`,
            { direction: "top", opacity: 0.97, sticky: true },
          );
          m.on("click", () => router.push(`/?focus=${p.id}`));
        }
      },
    );
    return () => {
      cancelled = true;
      map?.remove();
    };
  }, [router]);

  return <div ref={ref} className="h-full w-full" />;
}
