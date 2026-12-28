import { normalize } from "./format";
import type { Track } from "./types";

/** Folders, by their whole name, where phones and apps keep other kinds of audio. */
const FOLDERS: [RegExp, string][] = [
  [/^(whatsapp (business )?voice notes|voice ?messages|mensagens de voz)$/, "Mensagem de voz"],
  [/^(ringtones?|notifications?|alarms?|toques?|notificacoes|alarmes?)$/, "Toque ou alerta"],
  [
    /^((sound|voice|call|phone ?call)?[ _-]?record(ing|ings|er)|callrecord|gravacoes( de (voz|chamadas?))?|gravador( de voz)?)$/,
    "Gravação",
  ],
  [/^(podcasts?|audiobooks?|audiolivros?)$/, "Podcast ou audiolivro"],
];

/** Names that those apps give to the files. */
const NAMES: [RegExp, string][] = [
  [/^(ptt-\d{8}|whatsapp ptt )/, "Mensagem de voz"],
  [/^(rec|recording|record|gravacao|call|chamada|voice|voz)([ _-]*\d|\.|$)/, "Gravação"],
];
/** Sent as a file it may be a song, unless it does not even say whose. */
const SHARED = /^(aud-\d{8}-wa|whatsapp audio )/;
const SPOKEN = /podcast|audio ?book|audiolivro|speech|spoken/;
/** Seconds. */
const SHORT = 60;

const find = (rules: [RegExp, string][], text: string) =>
  rules.find(([pattern]) => pattern.test(text))?.[1];

/**
 * Why a file of the library does not look like music, or null if it does. Only a
 * guess: the user has the last word.
 */
export function notMusic(track: Track): string | null {
  const folders = normalize(track.path ?? "").split(/[\\/]/).filter(Boolean);
  const name = folders.pop() ?? "";
  for (const folder of folders) {
    const reason = find(FOLDERS, folder);
    if (reason) return reason;
  }
  const reason = find(NAMES, name);
  // A song may well be called "Voice" or "Call", but then it has an album.
  if (reason && !track.album) return reason;
  if (SHARED.test(name) && !track.album) return "Áudio do WhatsApp";
  if (SPOKEN.test(normalize(track.genre ?? ""))) return "Podcast ou audiolivro";
  // Zero when the file does not tell. Interludes belong to an album.
  if (track.duration > 0 && track.duration < SHORT && !track.album) return "Menos de 1 minuto";
  return null;
}
