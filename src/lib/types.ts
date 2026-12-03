export type EntityType = "person" | "place" | "institution" | "concept";

export interface EntityCard {
  id: string;
  name: string;
  type: EntityType;
  subtype: string | null;
  gloss: string;
  era: [number, number];
  mentions: number;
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
}

export interface OrbitEdge {
  a: string;
  b: string;
  w: number;
}

export interface MentionItem {
  n: number;
  anchor: string;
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

export interface EntityFile extends EntityCard {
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
