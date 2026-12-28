import type { Track } from "./types";

const API = "https://api.audius.co/v1";

export const GENRES = [
  "Electronic",
  "Hip-Hop/Rap",
  "House",
  "Techno",
  "Lo-Fi",
  "Ambient",
  "Pop",
  "Rock",
  "R&B/Soul",
  "Jazz",
  "Latin",
];

interface ApiTrack {
  id: string;
  title: string;
  duration: number;
  genre?: string | null;
  /** Separated by commas. */
  tags?: string | null;
  permalink?: string;
  is_downloadable?: boolean;
  is_stream_gated?: boolean;
  access?: { stream?: boolean; download?: boolean };
  artwork?: Record<string, unknown> | null;
  user: { name: string };
}

export function toTrack(t: ApiTrack): Track {
  const artwork = t.artwork?.["480x480"];
  return {
    id: `audius:${t.id}`,
    source: "audius",
    title: t.title,
    artist: t.user.name,
    duration: t.duration,
    genre: [t.genre, t.tags].filter(Boolean).join(", "),
    artwork: typeof artwork === "string" ? artwork : null,
    downloadable: Boolean(t.is_downloadable && t.access?.download),
    permalink: t.permalink,
  };
}

async function get(path: string, params: Record<string, string>, signal: AbortSignal) {
  const response = await fetch(`${API}${path}?${new URLSearchParams(params)}`, { signal });
  if (!response.ok) throw new Error(`Audius respondeu ${response.status}`);
  const { data } = (await response.json()) as { data: ApiTrack[] | null };
  return (data ?? [])
    .filter((t) => !t.is_stream_gated && t.access?.stream !== false)
    .map(toTrack);
}

export function trending(genre: string | null, signal: AbortSignal) {
  return get("/tracks/trending", { limit: "100", time: "week", ...(genre && { genre }) }, signal);
}

export function searchTracks(query: string, signal: AbortSignal) {
  return get("/tracks/search", { limit: "50", query }, signal);
}

export const streamUrl = (track: Track) =>
  `${API}/tracks/${track.id.slice("audius:".length)}/stream`;
