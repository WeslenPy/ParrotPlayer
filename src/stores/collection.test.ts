import { expect, test } from "vitest";
import type { PlaylistCover } from "@/lib/types";
import { entriesOf, useCollection } from "./collection";

const { createPlaylist, editPlaylist } = useCollection.getState();
const find = (id: string) => useCollection.getState().playlists.find((p) => p.id === id)!;

test("the cover of a playlist can be chosen and taken away", () => {
  const cover: PlaylistCover = { kind: "drawing", tone: "blue", figure: "party" };
  const id = createPlaylist("Festa", [], cover);
  const other = createPlaylist("Outra");
  expect(find(id).cover).toEqual(cover);
  editPlaylist(id, "Festão", undefined);
  expect(find(id)).toMatchObject({ name: "Festão", tracks: [] });
  expect(find(id).cover).toBeUndefined();
  expect(find(other).name).toBe("Outra");
});

test("the order of a screen applies to the whole library", () => {
  useCollection.setState({ playlists: [], order: [] });
  const [a, b] = [createPlaylist("a"), createPlaylist("b")];
  const { reorder } = useCollection.getState();
  const entries = () => entriesOf(useCollection.getState());
  expect(entries()).toEqual(["favorites", "library", "downloads", a, b]);
  reorder([b, "favorites", "library", "downloads", a]);
  expect(useCollection.getState().playlists.map((p) => p.id)).toEqual([b, a]);
  // The playlists screen of phones, without local music and downloads.
  reorder(["favorites", a, b]);
  expect(entries()).toEqual(["favorites", a, "library", "downloads", b]);
  const c = createPlaylist("c");
  expect(entries().at(-1)).toBe(c);
});
