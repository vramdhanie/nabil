import fs from "node:fs";
import path from "node:path";

import type { MetadataRoute } from "next";

import type { EntityCard } from "@/lib/types";

export const dynamic = "force-static";

const BASE = "https://nabil.vincentramdhanie.com";
const KIND: Record<string, string> = {
  person: "people",
  place: "places",
  institution: "institutions",
  book: "books",
  concept: "concepts",
};

export default function sitemap(): MetadataRoute.Sitemap {
  const index: EntityCard[] = JSON.parse(
    fs.readFileSync(path.join(process.cwd(), "public/data/index.json"), "utf8"),
  );
  return [
    { url: `${BASE}/`, priority: 1 },
    { url: `${BASE}/people/`, priority: 0.8 },
    { url: `${BASE}/places/`, priority: 0.8 },
    { url: `${BASE}/institutions/`, priority: 0.6 },
    { url: `${BASE}/atlas/`, priority: 0.8 },
    { url: `${BASE}/timeline/`, priority: 0.8 },
    { url: `${BASE}/library/`, priority: 0.6 },
    { url: `${BASE}/about/`, priority: 0.6 },
    ...index.map((e) => ({
      url: `${BASE}/${KIND[e.type]}/${e.id}/`,
      priority: 0.7,
    })),
  ];
}
