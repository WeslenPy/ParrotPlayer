import { normalize } from "./format";

const LIMIT = 50;
const SHOWN = 8;

const clean = (text: string) => text.trim().replace(/\s+/g, " ");

/** Same search, no matter the case, the accents or the spacing. */
const same = (a: string, b: string) => normalize(clean(a)) === normalize(clean(b));

export const forget = (history: string[], text: string) =>
  history.filter((item) => !same(item, text));

/** Puts the search first, without repeating it. */
export function remember(history: string[], text: string): string[] {
  const search = clean(text);
  return search ? [search, ...forget(history, search)].slice(0, LIMIT) : history;
}

/** Most recent searches that contain what was typed, except that very text. */
export function suggest(history: string[], typed: string): string[] {
  const query = normalize(clean(typed));
  return history
    .filter((item) => normalize(item).includes(query) && !same(item, query))
    .slice(0, SHOWN);
}
