import { describe, expect, it } from "vitest";
import { IDLE_HABITS, REACTIONS, accepts, attempt, danceOf, loadOf, lookOf, mayAskForMusic, moodOf, enraged, perform, pickIdle, stow, weigh } from "./habits";
import type { Situation } from "./habits";

const calm: Situation = {
  held: false,
  inBed: false,
  waiting: false,
  searching: false,
  condition: "fed",
  exhausted: false,
  hearing: false,
  scanning: false,
  downloading: false,
  quietFor: 0,
  hour: 15,
};
const music = { trackId: "audius:1", style: null, radio: false, volume: 0.8, muted: false };

describe("moodOf", () => {
  it("follows the order of priority", () => {
    const all = {
      ...calm,
      held: true,
      waiting: true,
      searching: true,
      hearing: true,
      scanning: true,
      downloading: true,
      quietFor: Infinity,
    };
    expect(moodOf(all)).toBe("held");
    expect(moodOf({ ...all, held: false })).toBe("waiting");
    expect(moodOf({ ...all, held: false, waiting: false })).toBe("searching");
    expect(moodOf({ ...calm, hearing: true, downloading: true, quietFor: Infinity })).toBe("dancing");
    expect(moodOf({ ...calm, downloading: true, quietFor: Infinity })).toBe("downloading");
  });

  it("sleeps through anything once in bed, except being carried", () => {
    const inBed = { ...calm, inBed: true, waiting: true, searching: true, hearing: true };
    expect(moodOf(inBed)).toBe("asleep");
    expect(moodOf({ ...inBed, held: true })).toBe("held");
  });

  it("falls asleep in two steps, twice as fast at night", () => {
    expect(moodOf({ ...calm, quietFor: 59_000 })).toBe("idle");
    expect(moodOf({ ...calm, quietFor: 60_000 })).toBe("sleepy");
    expect(moodOf({ ...calm, quietFor: 120_000 })).toBe("asleep");
    expect(moodOf({ ...calm, quietFor: 60_000, hour: 23 })).toBe("asleep");
    expect(moodOf({ ...calm, quietFor: 30_000, hour: 5 })).toBe("sleepy");
  });
});

describe("dances", () => {
  it("gives a track the same dance every time, and uses all of them", () => {
    expect(danceOf("audius:abc")).toBe(danceOf("audius:abc"));
    const used = new Set(Array.from({ length: 50 }, (_, i) => danceOf(`audius:${i}`)));
    expect(used.size).toBe(4);
  });

  it("has different moves for each style, also when loud", () => {
    const styles = ["funk", "trap", "rap", "samba", "forro", "rock", "electronic", "calm"] as const;
    const looks = styles.map((style) => lookOf("dancing", { ...music, style }));
    expect(new Set(looks.map((l) => l.body)).size).toBe(styles.length);
    expect(lookOf("dancing", { ...music, style: "funk", volume: 1 })).toEqual(looks[0]);
    expect(looks[1].props).toBe("shades notes");
    expect(lookOf("dancing", { ...music, style: "trap", radio: true })).toMatchObject({
      body: "lean-back",
      wings: "hold",
      props: "shades notes antenna",
    });
  });

  it("follows the volume", () => {
    expect(lookOf("dancing", { ...music, volume: 1 }).head).toBe("bang");
    expect(lookOf("dancing", { ...music, volume: 0.1 }).body).toBe("tiptoe");
    expect(lookOf("dancing", { ...music, muted: true })).toEqual({ body: "sway", phones: "neck" });
    expect(lookOf("dancing", { ...music, radio: true }).props).toContain("antenna");
  });
});

describe("weight", () => {
  const dance = lookOf("dancing", { ...music, style: "electronic" });

  it("does not bother a slim parrot", () => {
    expect(weigh(dance, "slim", true)).toBe(dance);
    expect(attempt("repeat", "slim")).toBe("repeat");
  });

  it("slows the dance down and grounds the jumps, more and more", () => {
    const beats = (["slim", "chubby", "fat", "round"] as const).map((b) => weigh(dance, b, true).beat!);
    expect(beats).toEqual([...beats].sort((a, b) => a - b));
    expect(new Set(beats).size).toBe(4);
    expect(weigh(dance, "chubby", true).body).toBe("jump");
    expect(weigh(dance, "fat", true).body).toBe("bounce");
    expect(weigh(REACTIONS.favorite, "fat", false)).toMatchObject({ body: "heave", props: "heart" });
    expect(weigh(REACTIONS.favorite, "fat", false).beat).toBeUndefined();
    expect(loadOf("round").drag).toBeGreaterThan(loadOf("fat").drag);
  });

  it("dances slower out of breath, slim too", () => {
    for (const build of ["slim", "round"] as const) {
      expect(weigh(dance, build, true, true).beat).toBeGreaterThan(weigh(dance, build, true).beat!);
    }
  });

  it("rests while the music plays when exhausted, unless sick", () => {
    const worn = { ...calm, exhausted: true, hearing: true };
    expect(moodOf(worn)).toBe("tired");
    expect(moodOf({ ...worn, condition: "sick" })).toBe("sick");
    expect(moodOf({ ...worn, inBed: true })).toBe("asleep");
  });

  it("reacts slower and with less strength when tired", () => {
    expect(perform("pat", false)).toBe(REACTIONS.pat);
    const pat = perform("pat", true);
    expect(pat).toMatchObject({ weary: true, eyes: "half", props: "heart sweat" });
    expect(pat.ms).toBeGreaterThan(REACTIONS.pat.ms);
    expect(perform("favorite", true).body).toBe("strain");
    expect(attempt("repeat", "slim", true)).toBe("tumble");
    // The clips of these have a timeline of their own.
    for (const kind of ["death", "goodnight", "wake-up", "pant", "peck-play"] as const) {
      expect(perform(kind, true)).toEqual(REACTIONS[kind]);
    }
    expect(perform("eat-apple", true)).toMatchObject({ body: "still", eyes: "half", ms: REACTIONS["eat-apple"].ms });
  });

  it("does not smile while it is angry, tired or not", () => {
    for (const kind of ["pat", "favorite", "greet", "tickle"] as const) {
      for (const weary of [false, true]) {
        const look = perform(kind, weary, true);
        expect(look.eyes).toBe("angry");
        expect(look.props ?? "").not.toContain("heart");
      }
    }
    expect(perform("death", false, true)).toEqual(REACTIONS.death);
  });

  it("swears when it loses a feather, even sick, but not while eating", () => {
    expect(REACTIONS.plucked.props).toContain("swear");
    expect(perform("plucked", true, true).props).toContain("swear");
    expect(accepts("plucked", 0, "sick", null, null)).toBe(true);
    expect(accepts("plucked", 0, "idle", "angry", null)).toBe(true);
    expect(accepts("plucked", 0, "idle", "eat-apple", null)).toBe(false);
  });

  it("is red in the air too when furious", () => {
    expect(enraged({ body: "fly", wings: "flap" })).toEqual({ body: "fly", wings: "flap", props: "steam rage" });
    expect(enraged(REACTIONS.furious).props).toBe("steam rage");
    expect(enraged(REACTIONS.death)).toBe(REACTIONS.death);
  });

  it("turns flips into falls and lets it rest while the music plays", () => {
    expect(attempt("repeat-one", "round")).toBe("tumble");
    expect(attempt("next", "round")).toBe("next");
    expect(accepts("pant", 0, "dancing", null, null)).toBe(true);
    expect(accepts("pant", 0, "sick", null, null)).toBe(false);
  });
});

it("keeps the headphones in the pocket until they are needed", () => {
  expect(stow({ body: "still" }).phones).toBe("stowed");
  expect(stow(REACTIONS.unmute).phones).toBe("stowed");
  expect(stow(REACTIONS["phones-off"]).phones).toBe("doff");
  expect(stow(REACTIONS.death).phones).toBe("fall-stowed");
});

describe("accepts", () => {
  it("only lets go for the same or a higher priority", () => {
    expect(accepts("favorite", 0, "dancing", "next", null)).toBe(true);
    expect(accepts("view", 0, "dancing", "next", null)).toBe(false);
    expect(accepts("cut", 0, "idle", "failed", null)).toBe(false);
  });

  it("lets nothing interrupt its death", () => {
    expect(accepts("death", 0, "dancing", "angry", null)).toBe(true);
    expect(accepts("angry", 0, "idle", "death", null)).toBe(false);
  });

  it("does not repeat itself at once", () => {
    const last = { kind: "favorite", at: 1000 } as const;
    expect(accepts("favorite", 2000, "idle", null, last)).toBe(false);
    expect(accepts("favorite", 2500, "idle", null, last)).toBe(true);
    expect(accepts("unfavorite", 1100, "idle", null, last)).toBe(true);
  });

  it("keeps small habits for when it rests, and none while held", () => {
    expect(accepts("hop", 0, "dancing", null, null)).toBe(false);
    expect(accepts("hop", 0, "idle", null, null)).toBe(true);
    expect(accepts("pat", 0, "held", null, null)).toBe(false);
  });
});

it("never picks the same idle habit twice in a row", () => {
  for (const previous of IDLE_HABITS) {
    for (let i = 0; i < 10; i++) expect(pickIdle(previous, i / 10)).not.toBe(previous);
  }
});

describe("hunger", () => {
  const sick: Situation = { ...calm, condition: "sick" };

  it("keeps a sick parrot from dancing, waiting for music and sleeping", () => {
    expect(moodOf(sick)).toBe("sick");
    expect(moodOf({ ...sick, waiting: true })).toBe("sick");
    expect(moodOf({ ...sick, hearing: true })).toBe("sick");
    expect(moodOf({ ...sick, quietFor: Infinity })).toBe("sick");
    expect(moodOf({ ...sick, searching: true })).toBe("searching");
    expect(moodOf({ ...sick, held: true })).toBe("held");
  });

  it("only shows when a hungry one has nothing else to do", () => {
    const hungry: Situation = { ...calm, condition: "hungry" };
    expect(moodOf(hungry)).toBe("hungry");
    expect(moodOf({ ...hungry, hearing: true })).toBe("dancing");
    expect(moodOf({ ...hungry, quietFor: Infinity })).toBe("asleep");
    expect(pickIdle("rub", 0, true)).toBe("beg");
  });

  it("lets a sick one eat but not put the headphones on", () => {
    expect(accepts("eat-apple", 0, "sick", null, null)).toBe(true);
    expect(accepts("phones-off", 0, "sick", null, null)).toBe(true);
    expect(accepts("death", 0, "sick", null, null)).toBe(true);
    expect(accepts("phones-on", 0, "sick", null, null)).toBe(false);
    expect(accepts("favorite", 0, "sick", null, null)).toBe(false);
  });

  it("asks for music, even sick, when nothing else is going on", () => {
    expect((["idle", "hungry", "sleepy", "sick"] as const).every(mayAskForMusic)).toBe(true);
    expect((["dancing", "waiting", "searching", "asleep", "held"] as const).some(mayAskForMusic)).toBe(false);
    expect(accepts("peck-play", 0, "sick", null, null)).toBe(true);
    // The music that it asked for comes first.
    expect(accepts("phones-on", 0, "waiting", "peck-play", null)).toBe(true);
  });

  it("is not interrupted while eating, except to be turned off", () => {
    expect(accepts("pat", 0, "idle", "eat-apple", null)).toBe(false);
    expect(accepts("failed", 0, "idle", "eat-apple", null)).toBe(false);
    expect(accepts("death", 0, "idle", "eat-apple", null)).toBe(true);
  });
});

it("puts the headphones on only after getting out of bed", () => {
  expect(accepts("phones-on", 0, "waiting", "wake-up", null)).toBe(false);
  // From a nap, whatever woke it matters more.
  expect(accepts("phones-on", 0, "waiting", "wake", null)).toBe(true);
});
