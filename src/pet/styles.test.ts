import { describe, expect, it } from "vitest";
import type { Track } from "@/lib/types";
import { styleOf } from "./styles";

const style = (track: Partial<Track>) =>
  styleOf({ id: "audius:1", source: "audius", title: "x", artist: "y", duration: 1, ...track });

describe("styleOf", () => {
  it("reads the genres that the sources use", () => {
    const genres = {
      "Hip-Hop/Rap": "rap",
      "Hip Hop": "rap",
      "Hip-Hop/Rap, melodictrapbeat": "trap",
      "Trap, funk": "funk",
      "Baile Funk": "funk",
      "Deep House": "electronic",
      Techno: "electronic",
      "Lo-Fi": "calm",
      "R&B/Soul": "calm",
      "indie rock, pop": "rock",
      Pagode: "samba",
      "Forró": "forro",
      "sertanejo universitário": "forro",
    };
    for (const [genre, expected] of Object.entries(genres)) expect(style({ genre }), genre).toBe(expected);
    expect(style({ genre: "Pop" })).toBeNull();
    expect(style({ genre: "" })).toBeNull();
  });

  it("falls back to the title and the artist", () => {
    expect(style({ title: "Trap do Bom" })).toBe("trap");
    expect(style({ title: "LOUCO NO PIÃO - MC Negão Original" })).toBe("funk");
    expect(style({ artist: "MC Ryan SP" })).toBe("funk");
    expect(style({ artist: "Racionais MC's" })).toBeNull();
    expect(style({ artist: "MC Ryan SP", genre: "Trap" })).toBe("trap");
  });

  it("is not fooled by common words", () => {
    expect(style({ title: "House of the Rising Sun" })).toBeNull();
    expect(style({ genre: "house of the rising sun" })).toBeNull();
    expect(style({ title: "Trapped" })).toBeNull();
    expect(style({ title: "We Will Rock You" })).toBeNull();
  });
});
