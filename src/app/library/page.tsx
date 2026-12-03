import fs from "node:fs";
import path from "node:path";

import type { MetaFile } from "@/lib/types";

const DESC =
  "The works this graph reads — every mention cited and deep-linked to the authoritative texts at bahai.org.";
export const metadata = {
  title: "Library",
  description: DESC,
  openGraph: {
    title: "Library · Nabíl",
    description: DESC,
    url: "https://nabil.vincentramdhanie.com/library/",
    images: [{ url: "/og.jpg" }],
  },
  twitter: { card: "summary_large_image", title: "Library · Nabíl", description: DESC, images: ["/og.jpg"] },
};

export default function Library() {
  const meta: MetaFile = JSON.parse(
    fs.readFileSync(path.join(process.cwd(), "public/data/meta.json"), "utf8"),
  );
  return (
    <div className="h-full overflow-y-auto">
      <div className="mx-auto max-w-2xl px-6 py-12">
        <h1 className="mb-2 font-serif text-3xl font-semibold">The Library</h1>
        <p className="mb-8 text-sm text-muted">
          The works this graph currently reads — {meta.entities} entities,{" "}
          {meta.mentions.toLocaleString()} cited mentions. Data last built {meta.built}.
        </p>
        <div className="space-y-4">
          {meta.works.map((w) => (
            <a
              key={w.id}
              href={w.url}
              target="_blank"
              rel="noopener noreferrer"
              className="block rounded-xl border border-white/10 bg-panel p-5 transition-colors hover:border-accent/40"
            >
              <div className="font-serif text-lg font-semibold">{w.title}</div>
              <div className="text-sm text-muted">{w.author}</div>
              <div className="mt-1 text-xs text-place">read at bahai.org →</div>
            </a>
          ))}
        </div>
        <p className="mt-8 text-sm text-muted">
          The corpus grows in phases — <em>The Dawn-Breakers</em> and further volumes
          are next. All texts © Bahá’í International Community, quoted with source
          links for study and reference.
        </p>
      </div>
    </div>
  );
}
