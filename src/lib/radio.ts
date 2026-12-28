import type { Track } from "./types";

/** Volunteer-run mirrors: any of them may be down at a given moment. */
const MIRRORS = ["de1", "de2", "fi1"].map((m) => `https://${m}.api.radio-browser.info`);

export const COUNTRIES = [
  { code: "BR", label: "Brasil" },
  { code: "PT", label: "Portugal" },
  { code: "US", label: "Estados Unidos" },
  { code: "GB", label: "Reino Unido" },
  { code: "", label: "Mundo" },
];

export const TAGS = ["pop", "rock", "sertanejo", "mpb", "jazz", "classical", "electronic", "news"];

interface Station {
  stationuuid: string;
  name: string;
  url_resolved: string;
  favicon: string;
  tags: string;
  country: string;
  hls: number;
}

function toTrack(s: Station): Track {
  const tags = s.tags.split(",").filter(Boolean);
  return {
    id: `radio:${s.stationuuid}`,
    source: "radio",
    title: s.name.trim(),
    artist: tags.slice(0, 2).join(", ") || s.country,
    // Further down the list they stop describing the station.
    genre: tags.slice(0, 3).join(", "),
    duration: 0,
    artwork: s.favicon || null,
    streamUrl: s.url_resolved,
  };
}

export async function searchStations(
  filter: { name: string; country: string; tag: string | null },
  signal: AbortSignal,
): Promise<Track[]> {
  const params = new URLSearchParams({
    order: "clickcount",
    reverse: "true",
    hidebroken: "true",
    limit: "120",
  });
  if (filter.name) params.set("name", filter.name);
  if (filter.country) params.set("countrycode", filter.country);
  if (filter.tag) params.set("tag", filter.tag);

  for (const mirror of MIRRORS) {
    try {
      const response = await fetch(`${mirror}/json/stations/search?${params}`, {
        signal: AbortSignal.any([signal, AbortSignal.timeout(8000)]),
      });
      if (!response.ok) continue;
      const stations = (await response.json()) as Station[];
      // The webview has no native HLS support.
      return stations.filter((s) => !s.hls && s.url_resolved && s.name.trim()).map(toTrack);
    } catch (error) {
      if (signal.aborted) throw error;
    }
  }
  throw new Error("Nenhum servidor de rádios respondeu");
}
