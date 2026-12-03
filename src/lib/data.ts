"use client";

import { useEffect, useState } from "react";

import type { EntityCard, EntityFile } from "./types";

/** All app data is pre-built static JSON under public/data — the client
 * fetches per-entity files on demand and never loads the whole graph. */
export async function loadJson<T>(path: string): Promise<T | null> {
  try {
    const res = await fetch(path);
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

const entityCache = new Map<string, EntityFile>();

export async function loadEntity(id: string): Promise<EntityFile | null> {
  const hit = entityCache.get(id);
  if (hit) return hit;
  const data = await loadJson<EntityFile>(`/data/entities/${id}.json`);
  if (data) entityCache.set(id, data);
  return data;
}

/** Warm the cache for an entity's orbit so travelling feels instant. */
export function prefetchOrbit(e: EntityFile) {
  for (const node of e.orbit.nodes.slice(0, 8)) {
    if (!entityCache.has(node.id)) void loadEntity(node.id);
  }
}

export function useIndex(): EntityCard[] | null {
  const [index, setIndex] = useState<EntityCard[] | null>(null);
  useEffect(() => {
    let cancelled = false;
    loadJson<EntityCard[]>("/data/index.json").then((d) => {
      if (!cancelled) setIndex(d);
    });
    return () => {
      cancelled = true;
    };
  }, []);
  return index;
}

/** Diacritic- and apostrophe-insensitive fold, mirroring the pipeline's. */
export function fold(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[̀-ͯ’‘'ʼʻ`´]/g, "")
    .toLowerCase();
}

export const TYPE_COLOR: Record<string, string> = {
  person: "var(--person)",
  place: "var(--place)",
  institution: "var(--institution)",
  book: "var(--book)",
  concept: "var(--accent)",
};

export function entityColor(card: { type: string; subtype?: string | null }): string {
  if (card.type === "place" && card.subtype === "holy site") return "var(--holy)";
  return TYPE_COLOR[card.type] ?? "var(--accent)";
}

export function typeLabel(card: { type: string; subtype?: string | null }): string {
  if (card.type === "place") return card.subtype ?? "place";
  return card.type;
}
