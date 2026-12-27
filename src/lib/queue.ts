import type { Track } from "./types";

export type Repeat = "off" | "all" | "one";

export interface QueueItem {
  /** Unique per entry: the same track may be queued twice. */
  key: string;
  track: Track;
  /** Position in the unshuffled order. */
  order: number;
}

export interface Queue {
  items: QueueItem[];
  index: number;
}

let counter = 0;
const newKey = () => `${Date.now().toString(36)}-${counter++}`;

const nextOrder = (items: QueueItem[]) =>
  items.reduce((max, item) => Math.max(max, item.order), -1) + 1;

export function createQueue(tracks: Track[], index: number): Queue {
  return {
    items: tracks.map((track, order) => ({ key: newKey(), track, order })),
    index,
  };
}

/** Keeps the current item first and shuffles everything else. */
export function shuffle(queue: Queue, random = Math.random): Queue {
  const current = queue.items[queue.index];
  if (!current) return queue;
  const rest = queue.items.filter((item) => item !== current);
  for (let i = rest.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [rest[i], rest[j]] = [rest[j], rest[i]];
  }
  return { items: [current, ...rest], index: 0 };
}

export function unshuffle(queue: Queue): Queue {
  const current = queue.items[queue.index];
  const items = [...queue.items].sort((a, b) => a.order - b.order);
  return { items, index: current ? items.indexOf(current) : queue.index };
}

export function append(queue: Queue, track: Track): Queue {
  const item = { key: newKey(), track, order: nextOrder(queue.items) };
  return { ...queue, items: [...queue.items, item] };
}

export function insertNext(queue: Queue, track: Track): Queue {
  const current = queue.items[queue.index];
  if (!current) return append(queue, track);
  const following = queue.items
    .map((item) => item.order)
    .filter((order) => order > current.order);
  const order = following.length
    ? (current.order + Math.min(...following)) / 2
    : current.order + 1;
  const items = [...queue.items];
  items.splice(queue.index + 1, 0, { key: newKey(), track, order });
  return { ...queue, items };
}

/** Removes an entry other than the current one. */
export function removeItem(queue: Queue, key: string): Queue {
  const at = queue.items.findIndex((item) => item.key === key);
  if (at < 0 || at === queue.index) return queue;
  return {
    items: queue.items.filter((item) => item.key !== key),
    index: at < queue.index ? queue.index - 1 : queue.index,
  };
}

/**
 * Closest playable position in the given direction, or -1 when there is none.
 * With `wrap`, the search goes around the queue and may return to the start.
 */
export function step(
  queue: Queue,
  direction: 1 | -1,
  wrap: boolean,
  isPlayable: (track: Track) => boolean,
): number {
  const { items, index } = queue;
  for (let distance = 1; distance <= items.length; distance++) {
    let at = index + distance * direction;
    if (at < 0 || at >= items.length) {
      if (!wrap) return -1;
      at = (at + items.length) % items.length;
    }
    if (isPlayable(items[at].track)) return at;
  }
  return -1;
}
