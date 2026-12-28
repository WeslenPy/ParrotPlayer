import { describe, expect, it } from "vitest";
import { notMusic } from "./not-music";
import type { Track } from "./types";

const reason = (path: string, rest: Partial<Track> = {}) =>
  notMusic({ id: path, source: "local", title: "x", artist: "y", duration: 200, path, ...rest });

describe("notMusic", () => {
  it("leaves songs alone", () => {
    expect(reason("/storage/emulated/0/Music/Queen/Bohemian Rhapsody.mp3")).toBeNull();
    expect(reason("C:\\Músicas\\Recordações.mp3")).toBeNull();
    expect(reason("/Music/Call Me Maybe.mp3")).toBeNull();
    expect(reason("/Music/Voice.mp3", { album: "Songs" })).toBeNull();
    expect(reason("/Music/Interlude.mp3", { duration: 30, album: "Songs" })).toBeNull();
    // Unknown length.
    expect(reason("/Music/a.mp3", { duration: 0 })).toBeNull();
  });

  it("knows the folders of phones, in either kind of path", () => {
    expect(reason("/sdcard/WhatsApp/Media/WhatsApp Voice Notes/202401/PTT-20240101-WA0001.opus")).toBe("Mensagem de voz");
    expect(reason("/sdcard/Ringtones/beep.ogg")).toBe("Toque ou alerta");
    expect(reason("C:\\Users\\a\\Gravações de voz\\aula.m4a")).toBe("Gravação");
    expect(reason("/sdcard/Recordings/Call/x.m4a")).toBe("Gravação");
    expect(reason("/sdcard/Podcasts/ep 1.mp3")).toBe("Podcast ou audiolivro");
  });

  it("knows names, genres and what is too short", () => {
    expect(reason("/Music/Gravação 12.m4a")).toBe("Gravação");
    expect(reason("/Music/AUD-20240101-WA0003.mp3")).toBe("Áudio do WhatsApp");
    expect(reason("/Music/AUD-20240101-WA0003.mp3", { album: "Songs" })).toBeNull();
    expect(reason("/Music/a.mp3", { genre: "Podcast" })).toBe("Podcast ou audiolivro");
    expect(reason("/Music/a.wav", { duration: 5 })).toBe("Menos de 1 minuto");
  });
});
