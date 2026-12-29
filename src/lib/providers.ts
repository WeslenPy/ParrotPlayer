import type { ResolvedSource, Source, Track } from "./types";

/** Sites that can be searched in Descobrir. */
export type Provider = "audius" | ResolvedSource;

export const PROVIDERS: { value: Provider; label: string }[] = [
  { value: "audius", label: "Audius" },
  { value: "youtube", label: "YouTube" },
  { value: "ytmusic", label: "YouTube Music" },
  { value: "soundcloud", label: "SoundCloud" },
];

export const providerLabel = (source: Source) =>
  PROVIDERS.find((p) => p.value === source)?.label ?? "";

export const needsResolving = ({ source }: Track) =>
  source === "youtube" || source === "ytmusic" || source === "soundcloud";

/** Everything but live radio and what is already a file. */
export const canDownload = (track: Track) => track.source === "audius" || needsResolving(track);

function pageUrl(track: Track): string | null {
  const key = track.id.slice(track.id.indexOf(":") + 1);
  switch (track.source) {
    case "audius":
      return track.permalink ? `https://audius.co${track.permalink}` : null;
    case "youtube":
      return `https://www.youtube.com/watch?v=${key}`;
    case "ytmusic":
      return `https://music.youtube.com/watch?v=${key}`;
    case "soundcloud":
      return track.permalink ?? null;
    default:
      return null;
  }
}

/** Page of a track on the site it came from. */
export function trackPage(track: Track): { url: string; label: string } | null {
  const url = pageUrl(track);
  return url ? { url, label: providerLabel(track.source) } : null;
}
