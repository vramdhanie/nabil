const DESC =
  "Why this knowledge graph of Bahá’í history is named for Nabíl, the Faith’s chronicler — and how it treats its sources, images and texts.";
export const metadata = {
  title: "About",
  description: DESC,
  openGraph: {
    title: "About · Nabíl",
    description: DESC,
    url: "https://nabil.vincentramdhanie.com/about/",
    images: [{ url: "/og.jpg" }],
  },
  twitter: { card: "summary_large_image", title: "About · Nabíl", description: DESC, images: ["/og.jpg"] },
};

export default function About() {
  return (
    <div className="h-full overflow-y-auto">
      <div className="mx-auto max-w-2xl px-6 py-12">
        <h1 className="mb-6 font-serif text-3xl font-semibold">About Nabíl</h1>
        <div className="space-y-4 text-[15px] leading-relaxed text-[#c9c7c1]">
          <p>
            The Bahá’í Faith is a world religion founded in nineteenth-century Persia
            by Bahá’u’lláh, whose central teaching is the oneness of humanity — one
            God, one unfolding religion, one human family. From its origins in the
            events this site maps, it has grown into a community of millions in
            virtually every country. To learn about the Faith itself, visit{" "}
            <a href="https://www.bahai.org/" className="text-place hover:underline">
              bahai.org
            </a>
            .
          </p>
          <p>
            This site is a knowledge graph of the people, places and events of Bahá’í
            history, built from the authoritative texts published at{" "}
            <a href="https://www.bahai.org/library/" className="text-place hover:underline">
              bahai.org/library
            </a>
            . Every connection it draws is cited: each person and place carries the
            passages of the texts in which it appears, and every passage links back to
            its exact paragraph in the Bahá’í Reference Library.
          </p>
          <h2 className="pt-4 font-serif text-xl font-semibold text-foreground">Why “Nabíl”?</h2>
          <p>
            Nabíl-i-A‘ẓam — Muḥammad-i-Zarandí (1831–1892) — was the chronicler of the
            Bahá’í Faith. A poet who had walked with the Báb’s earliest followers and
            attended Bahá’u’lláh through His exiles, he spent his later years gathering
            the testimony of the survivors of the Faith’s heroic age into the narrative
            known in English as <em>The Dawn-Breakers</em>. His book is the reason so
            many of the stories this site maps — the Declaration in Shíráz, the ride to
            Ṭabarsí, the martyrdoms of Tabríz and Ṭihrán — survive in the detail they do.
          </p>
          <p>
            A project that tries to retell that history as a living web of people and
            places could hardly carry any other name. Like its namesake, it only
            gathers and arranges; the voice belongs to the texts themselves.
          </p>
          <h2 className="pt-4 font-serif text-xl font-semibold text-foreground">A note on images</h2>
          <p>
            In keeping with Bahá’í practice, no portrait of the Báb or of Bahá’u’lláh
            appears on this site; their pages instead show Their Shrines. Photographs
            are credited to their sources, principally the{" "}
            <a href="https://media.bahai.org/" className="text-place hover:underline">
              Bahá’í Media Bank
            </a>{" "}
            (© Bahá’í International Community) and Wikimedia Commons.
          </p>
          <h2 className="pt-4 font-serif text-xl font-semibold text-foreground">Sources &amp; scope</h2>
          <p>
            The graph currently reads <em>God Passes By</em>, <em>Memorials of the
            Faithful</em> and <em>A Traveler’s Narrative</em>, and will grow to cover
            more of the literature — including <em>The Dawn-Breakers</em> itself. The
            texts remain © Bahá’í International Community and are quoted here, briefly
            and with links to the originals, for study and reference.
          </p>
          <p className="pt-2 text-sm text-muted">
            Built by{" "}
            <a href="https://vincentramdhanie.com" className="text-place hover:underline">
              Vincent Ramdhanie
            </a>
            . This is an independent project, not an official Bahá’í site.
          </p>
        </div>
      </div>
    </div>
  );
}
