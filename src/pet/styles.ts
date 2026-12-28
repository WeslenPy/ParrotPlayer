/**
 * Tells the style of a track from whatever its source says about it. Sources
 * disagree on names and most give free text, so words are searched for.
 */
import type { Track } from "@/lib/types";

export type Style = "funk" | "trap" | "rap" | "samba" | "forro" | "rock" | "electronic" | "calm";

interface Words {
  style: Style;
  /** Clear enough even in a title. */
  clear: RegExp;
  /** Common words, trusted only when they come from a genre or a tag. */
  vague?: RegExp;
}

/** From specific to broad: a "Hip-Hop/Rap" track tagged "trap" is trap. */
const WORDS: Words[] = [
  { style: "funk", clear: /\bfunk(?!y)|\bbrega ?funk|\bmandelao|\bphonk|\bautomotivo\b/ },
  { style: "trap", clear: /\btrap(?!p)|trap ?(beat|soul|instrumental)/, vague: /\b(drill|plugg|rage)\b/ },
  { style: "rap", clear: /\brap\b|\bhip ?-?hop|\bboom ?-?bap\b/, vague: /\b(grime|cypher)\b/ },
  { style: "samba", clear: /\b(samba|pagode|pagodao)\b/, vague: /\b(axe|choro|batucada)\b/ },
  {
    style: "forro",
    clear: /\b(forro|piseiro|sertanej[oa]|arrocha|baiao|xote|reggaeton|cumbia|bachata|dembow)\b/,
    vague: /\b(latin|latino|latina|salsa|merengue|brega|country)\b/,
  },
  // Before the calm ones, which would claim "soft rock", and electronic.
  { style: "rock", clear: /\b(rock ?(and|n|&) ?roll|heavy metal|hardcore punk)\b/, vague: /\b(rock|metal|punk|grunge|hardcore|emo)\b/ },
  {
    style: "calm",
    clear: /\blo-?fi\b|\bbossa nova\b/,
    vague: /\b(ambient|chill|chillout|jazz|blues|classical|classica|acoustic|acustico|folk|mpb|bossa|reggae|dub|soul|r&b|rnb|downtempo|gospel|devotional)\b/,
  },
  {
    style: "electronic",
    clear: /\b(techno|eurodance|dubstep|psytrance|drum ?(and|n|&) ?bass)\b/,
    vague: /\b(electronic|eletronica|electro|edm|dance|trance|dnb|disco|garage|ukg|jungle|rave)\b|house\b/,
  },
];

/** Tags with more words tend to be titles, such as "house of the rising sun". */
const MAX_WORDS = 3;

const plain = (text: string) =>
  text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

/** Null when nothing gives it away. */
export function styleOf({ genre, title, artist, source }: Track): Style | null {
  const tags = plain(genre ?? "")
    .split(/[,;]/)
    .filter((tag) => tag.trim().split(/\s+/).length <= MAX_WORDS);
  const tagged = WORDS.find(({ clear, vague }) => tags.some((t) => clear.test(t) || vague?.test(t)));
  if (tagged) return tagged.style;

  const name = plain(title);
  const titled = WORDS.find(({ clear }) => clear.test(name));
  if (titled) return titled.style;
  // "MC Fulano" sings funk; "Racionais MC's" does not match.
  if (source !== "radio" && /\bmc [a-z]/.test(`${plain(artist)} | ${name}`)) return "funk";
  return null;
}
