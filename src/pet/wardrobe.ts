/** What the parrot can wear, what it costs and in which colors it is drawn. */

export type Slot = "feathers" | "head" | "eyes" | "neck" | "phones" | "pocket";
export type Outfit = Record<Slot, string>;

export interface Item {
  id: string;
  name: string;
  /** In seeds. Zero is available from the start. */
  price: number;
  /** CSS variables of src/components/pet/pet.css. */
  colors?: Record<`--pet-${string}`, string>;
}

const feathers = (
  body: string,
  wing: string,
  farWing: string,
  tips: string,
  crest: string,
  tail: string,
  tailLight: string,
  belly: string,
  lid: string,
  brow: string,
) => ({
  "--pet-body": body,
  "--pet-wing": wing,
  "--pet-wing-far": farWing,
  "--pet-tips": tips,
  "--pet-crest": crest,
  "--pet-tail": tail,
  "--pet-tail-light": tailLight,
  "--pet-belly": belly,
  "--pet-lid": lid,
  "--pet-brow": brow,
});

const phones = (band: string, pad: string, outline = "#93a7af") => ({
  "--pet-band": band,
  "--pet-pad": pad,
  "--pet-band-outline": outline,
});

const pocket = (cloth: string, hem: string, stitch: string) => ({
  "--pet-pocket": cloth,
  "--pet-hem": hem,
  "--pet-stitch": stitch,
});

const NOTHING: Item = { id: "none", name: "Nenhum", price: 0 };

/** The first of each group is what it wears unless told otherwise. */
export const WARDROBE: Record<Slot, Item[]> = {
  feathers: [
    { id: "original", name: "Original", price: 0, colors: feathers("#12b886", "#0b8f6a", "#0a8462", "#ffb81c", "#ffd43b", "#e8264f", "#ff6a2b", "#7fe0ba", "#0fa477", "#0b6b50") },
    { id: "blue-macaw", name: "Arara-azul", price: 0, colors: feathers("#2277e8", "#1759bd", "#144c9f", "#ffd43b", "#4fa3ff", "#1546a0", "#2f8cf0", "#ffc531", "#1c67cc", "#103f85") },
    { id: "red-macaw", name: "Arara-vermelha", price: 0, colors: feathers("#e5383b", "#ba2030", "#9f1b2b", "#ffc531", "#ff6b57", "#1c63cf", "#2f9bf0", "#ff8e75", "#c92b34", "#7d1222") },
    { id: "cockatiel", name: "Calopsita", price: 60, colors: feathers("#98a3b0", "#727e8d", "#667180", "#f1f4f7", "#ffe066", "#6b7685", "#f3d95b", "#c6ced7", "#838f9d", "#4b5563") },
    { id: "cockatoo", name: "Cacatua", price: 80, colors: { ...feathers("#f7f5ef", "#e0dccf", "#d3cebf", "#ffe48a", "#ffd43b", "#e6e2d5", "#f3efe2", "#ffffff", "#dcd7c8", "#a39c88"), "--pet-outline": "#7d8b92" } },
    { id: "night", name: "Noturno", price: 100, colors: { ...feathers("#363b6e", "#272b54", "#202447", "#8f7bff", "#8f7bff", "#5a3fc0", "#7d5cff", "#585fa3", "#2c3060", "#14162f"), "--pet-outline": "#8f9ae0" } },
    { id: "rainbow", name: "Arco-íris", price: 200, colors: feathers("url(#pet-rainbow)", "#1f9bf0", "#1478c4", "#ffd43b", "#ff4d6d", "#8a4dff", "#ff5fa8", "#fff3c4", "#ff9f45", "#a8325a") },
  ],
  head: [
    NOTHING,
    { id: "cap", name: "Boné", price: 40 },
    { id: "beanie", name: "Gorro", price: 50 },
    { id: "top-hat", name: "Cartola", price: 90 },
    { id: "crown", name: "Coroa", price: 250 },
  ],
  eyes: [
    NOTHING,
    { id: "round", name: "Óculos redondos", price: 40 },
    { id: "shades", name: "Óculos escuros", price: 60 },
    { id: "patch", name: "Tapa-olho", price: 70 },
  ],
  neck: [
    NOTHING,
    { id: "bandana", name: "Bandana", price: 30 },
    { id: "bow", name: "Gravata-borboleta", price: 50 },
    { id: "scarf", name: "Cachecol", price: 60 },
    { id: "chain", name: "Corrente", price: 150 },
  ],
  phones: [
    { id: "white", name: "Branco", price: 0, colors: phones("#ffffff", "#1b1d2a") },
    { id: "black", name: "Preto", price: 0, colors: phones("#1b1d2a", "#454a63") },
    { id: "orange", name: "Laranja", price: 30, colors: phones("#ff8a3d", "#5c2708", "#b85513") },
    { id: "pink", name: "Rosa", price: 30, colors: phones("#ff7ab8", "#6e1f47", "#c44682") },
    { id: "neon", name: "Neon", price: 80, colors: phones("#20232f", "#39ff9c", "#39ff9c") },
    { id: "gold", name: "Dourado", price: 200, colors: phones("#ffcb3d", "#7a4b00", "#a86f00") },
  ],
  pocket: [
    { id: "orange", name: "Laranja", price: 0, colors: pocket("#ff8a3d", "#e0651c", "#ffd0a8") },
    { id: "blue", name: "Azul", price: 0, colors: pocket("#3f8cff", "#2464cc", "#cfe2ff") },
    { id: "denim", name: "Jeans", price: 30, colors: pocket("#3d5a80", "#2b4162", "#f0a850") },
    { id: "plaid", name: "Xadrez", price: 50, colors: pocket("#d63a3a", "#8e1f26", "#ffe3d6") },
    { id: "starry", name: "Estrelado", price: 80, colors: pocket("#2a2f63", "#1a1d42", "#ffd43b") },
  ],
};

export const SLOTS = Object.keys(WARDROBE) as Slot[];

export const PLAIN = Object.fromEntries(
  SLOTS.map((slot) => [slot, WARDROBE[slot][0].id]),
) as Outfit;

/** Falls back to the first one, as when an older version meets a newer item. */
export const itemOf = (slot: Slot, id: string): Item =>
  WARDROBE[slot].find((item) => item.id === id) ?? WARDROBE[slot][0];

/** How a bought item is recorded. */
const tag = (slot: Slot, id: string) => `${slot}/${id}`;

export const owns = (owned: readonly string[], slot: Slot, item: Item) =>
  item.price === 0 || owned.includes(tag(slot, item.id));

export interface Closet {
  seeds: number;
  owned: string[];
  outfit: Outfit;
}

/** Buys and puts it on. Changes nothing if it is already bought or too dear. */
export function buy<T extends Closet>(closet: T, slot: Slot, id: string): T {
  const item = WARDROBE[slot].find((it) => it.id === id);
  if (!item || owns(closet.owned, slot, item) || closet.seeds < item.price) return closet;
  return {
    ...closet,
    seeds: closet.seeds - item.price,
    owned: [...closet.owned, tag(slot, id)],
    outfit: { ...closet.outfit, [slot]: id },
  };
}

/** Puts on something that it has. */
export function wear<T extends Closet>(closet: T, slot: Slot, id: string): T {
  const item = WARDROBE[slot].find((it) => it.id === id);
  if (!item || !owns(closet.owned, slot, item) || closet.outfit[slot] === id) return closet;
  return { ...closet, outfit: { ...closet.outfit, [slot]: id } };
}

/** The CSS variables of a whole outfit. */
export const colorsOf = (outfit: Outfit): Record<string, string> =>
  Object.assign({}, ...SLOTS.map((slot) => itemOf(slot, outfit[slot]).colors));
