import fs from "node:fs";
import path from "node:path";

import Link from "next/link";

interface Ev {
  date: string;
  sort: string;
  summary: string;
  linked: { id: string; name: string; type: string }[];
  source: string | null;
  sourceRef?: string | null;
  sourceUrl?: string | null;
}

const DESC =
  "The arc of Bahá’í history from Shaykh Aḥmad to today, as curated events linked to the people and places each one touched.";
export const metadata = {
  title: "Timeline",
  description: DESC,
  openGraph: {
    title: "Timeline · Nabíl",
    description: DESC,
    url: "https://nabil.vincentramdhanie.com/timeline/",
    images: [{ url: "/og.jpg" }],
  },
  twitter: { card: "summary_large_image", title: "Timeline · Nabíl", description: DESC, images: ["/og.jpg"] },
};

export default function Timeline() {
  const events: Ev[] = JSON.parse(
    fs.readFileSync(path.join(process.cwd(), "public/data/events.json"), "utf8"),
  );
  return (
    <div className="h-full overflow-y-auto">
      <div className="mx-auto max-w-2xl px-6 py-12">
        <h1 className="mb-2 font-serif text-3xl font-semibold">Timeline</h1>
        <p className="mb-8 text-sm text-muted">
          The arc of Bahá’í history as curated events — each linked to the people and
          places it touched. Click any name to open it in the explorer.
        </p>
        {events.map((ev) => (
          <div
            key={ev.sort + ev.summary.slice(0, 20)}
            className="relative pb-7 pl-6 [&:not(:last-child)]:before:absolute [&:not(:last-child)]:before:bottom-[-2px] [&:not(:last-child)]:before:left-[5px] [&:not(:last-child)]:before:top-[8px] [&:not(:last-child)]:before:w-px [&:not(:last-child)]:before:bg-white/10 after:absolute after:left-[1.5px] after:top-[7px] after:h-2 after:w-2 after:rounded-full after:bg-accent after:shadow-[0_0_8px_rgba(224,179,92,.6)]"
          >
            <div className="font-serif text-sm font-semibold tracking-wide text-accent">{ev.date}</div>
            <div className="my-1 text-[15px] leading-relaxed">{ev.summary}</div>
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
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {ev.linked.map((l) => (
                <Link
                  key={l.id}
                  href={`/?focus=${l.id}`}
                  className="rounded-full border border-white/10 bg-white/5 px-2.5 py-0.5 text-xs transition-colors hover:border-accent hover:text-accent"
                >
                  {l.name}
                </Link>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
