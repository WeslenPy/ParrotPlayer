/** Puts what is in `order` first, in that order; the rest follows as it came. */
export function arrange<T>(items: T[], order: readonly string[], idOf: (item: T) => string): T[] {
  const place = new Map(order.map((id, index) => [id, index]));
  const at = (item: T) => place.get(idOf(item)) ?? Infinity;
  return items
    .map((item, index) => ({ item, index }))
    .sort((a, b) => (at(a.item) === at(b.item) ? a.index - b.index : at(a.item) - at(b.item)))
    .map(({ item }) => item);
}

/** Moves one entry to another position. */
export function move<T>(items: readonly T[], from: number, to: number): T[] {
  const moved = [...items];
  moved.splice(to, 0, ...moved.splice(from, 1));
  return moved;
}

/** Applies the order of a screen that shows only some of the entries to all of them. */
export function merge(all: readonly string[], shown: readonly string[]): string[] {
  const members = new Set(shown);
  const next = shown.filter((id) => all.includes(id)).values();
  return all.map((id) => (members.has(id) ? next.next().value! : id));
}
