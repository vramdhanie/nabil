import AtlasMap from "@/components/AtlasMap";

const DESC =
  "Every place of Bahá’í history on one map — from Shíráz to Mount Carmel to the cities of ‘Abdu’l-Bahá’s journeys. Hover a marker for what happened there.";

export const metadata = {
  title: "Atlas",
  description: DESC,
  openGraph: {
    title: "Atlas · Nabíl",
    description: DESC,
    url: "https://nabil.vincentramdhanie.com/atlas/",
    images: [{ url: "/og.jpg" }],
  },
  twitter: { card: "summary_large_image", title: "Atlas · Nabíl", description: DESC, images: ["/og.jpg"] },
};

export default function Atlas() {
  return <AtlasMap />;
}
