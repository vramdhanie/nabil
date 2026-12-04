import type { Metadata } from "next";
import Link from "next/link";
import Script from "next/script";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL("https://nabil.vincentramdhanie.com"),
  title: {
    default: "Nabíl — a Bahá’í knowledge graph",
    template: "%s · Nabíl",
  },
  description:
    "An interactive knowledge graph of the people, places and events of Bahá’í history, built from the authoritative texts and linked back to every source passage.",
  openGraph: {
    type: "website",
    title: "Nabíl — a Bahá’í knowledge graph",
    description:
      "Travel the web of Bahá’í history: people, places, holy sites and events, every connection cited to the authoritative texts.",
    url: "https://nabil.vincentramdhanie.com",
    siteName: "Nabíl",
    images: [{ url: "/og.jpg", width: 1200, height: 630, alt: "The Shrine of Bahá’u’lláh at Bahjí" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Nabíl — a Bahá’í knowledge graph",
    description:
      "Travel the web of Bahá’í history — every connection cited to the authoritative texts.",
    images: ["/og.jpg"],
  },
  robots: "index, follow",
};

/** GA4 measurement id — set to enable analytics (empty disables it). */
const GA_ID = "G-PF6CEVBTCE";

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className="flex h-screen flex-col overflow-hidden antialiased">
        {GA_ID && (
          <>
            <Script src={`https://www.googletagmanager.com/gtag/js?id=${GA_ID}`} strategy="afterInteractive" />
            <Script id="ga" strategy="afterInteractive">
              {`window.dataLayer = window.dataLayer || [];
function gtag(){dataLayer.push(arguments);}
gtag('js', new Date());
gtag('config', '${GA_ID}');`}
            </Script>
          </>
        )}
        <header className="z-20 flex flex-none items-center gap-5 border-b border-white/10 bg-[#0d1017]/90 px-5 py-2.5">
          <Link href="/" className="font-serif text-[17px] font-semibold tracking-[.3px]">
            Nabíl <span className="text-accent">·</span>{" "}
            <span className="hidden text-muted sm:inline">a Bahá’í knowledge graph</span>
          </Link>
          <nav className="ml-auto flex items-center gap-1 overflow-x-auto text-sm">
            {[
              { href: "/", label: "Explorer" },
              { href: "/people/", label: "People" },
              { href: "/places/", label: "Places" },
              { href: "/books/", label: "Books" },
              { href: "/atlas/", label: "Atlas" },
              { href: "/timeline/", label: "Timeline" },
              { href: "/library/", label: "Library" },
              { href: "/about/", label: "About" },
            ].map(({ href, label }) => (
              <Link
                key={href}
                href={href}
                className="rounded-md px-3 py-1.5 text-muted transition-colors hover:bg-white/5 hover:text-foreground"
              >
                {label}
              </Link>
            ))}
          </nav>
        </header>
        <main className="min-h-0 flex-1">{children}</main>
      </body>
    </html>
  );
}
