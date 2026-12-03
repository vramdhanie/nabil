export type EntityType = "person" | "place" | "institution" | "book" | "concept";

export interface EntityCard {
  id: string;
  name: string;
  type: EntityType;
  subtype: string | null;
  gloss: string;
  era: [number, number];
  mentions: number;
  /** Total distinct graph neighbors — how big this entity's own orbit is. */
  degree: number;
  thumb: string | null;
}

export interface EntityImage {
  file: string;
  caption: string;
  credit: string;
  /** True when this image belongs to the entity's stand-in place (used for
   * the Báb and Bahá'u'lláh, whose portraits are never displayed). */
  standin: boolean;
}

export interface TimelineEvent {
  date: string;
  sort: string;
  summary: string;
  linked: { id: string; name: string; type: EntityType }[];
  source: string | null;
  /** Paragraph-level citation from the reviewed AI pass, when found. */
  sourceRef?: string | null;
  sourceUrl?: string | null;
}

export interface OrbitEdge {
  a: string;
  b: string;
  w: number;
}

export interface MentionItem {
  /** Human citation: "para 44" (bahai.org works) or "p. 39" (printed-page works). */
  ref: string;
  /** Deep link to the passage at its source library. */
  url: string;
  snippet: string;
  hl: [number, number];
}

export interface WorkMentions {
  id: string;
  title: string;
  author: string;
  url: string;
  total: number;
  items: MentionItem[];
}

export interface GalleryItem {
  file: string;
  caption: string;
  credit: string;
  /** media.bahai.org detail page for the photo. */
  source: string;
}

export interface BookMeta {
  author: { id: string; name: string };
  written: string;
  place: { id: string; name: string } | null;
  /** Link to the full text at its library. */
  library: string;
}

export interface EntityFile extends EntityCard {
  /** Present when type === "book". */
  book?: BookMeta | null;
  /** [lat, lon] — places only. */
  coords: [number, number] | null;
  gallery: GalleryItem[];
  image: EntityImage | null;
  timeline: TimelineEvent[];
  orbit: { nodes: EntityCard[]; edges: OrbitEdge[] };
  works: WorkMentions[];
  hasMore: boolean;
}

export interface MetaFile {
  built: string;
  works: { id: string; title: string; author: string; url: string }[];
  entities: number;
  mentions: number;
  events: number;
}
