import { describe, expect, it } from "vitest";
import {
  daysAgo,
  leader,
  liveStory,
  periodLabel,
  pickScoreboard,
  resultWhen,
  type ScoreboardGame,
} from "./scoreboard";

const NOW = new Date(2026, 11, 2, 15, 0); // Wed 2 Dec 2026, 3pm local

const g = (id: string, over: Partial<ScoreboardGame> = {}): ScoreboardGame => ({
  id,
  status: "final",
  scheduled_date: "2026-12-01",
  period: 4,
  home_score: 40,
  away_score: 35,
  is_playoff: false,
  week: 3,
  ...over,
});

describe("pickScoreboard", () => {
  it("splits live games from recent finals and ignores everything else", () => {
    const { live, recent } = pickScoreboard(
      [
        g("live", { status: "live" }),
        g("done"),
        g("upcoming", { status: "scheduled", scheduled_date: "2026-12-05" }),
        g("pp", { status: "postponed" }),
        g("cut", { status: "abandoned" }),
      ],
      NOW,
    );
    expect(live.map((x) => x.id)).toEqual(["live"]);
    expect(recent.map((x) => x.id)).toEqual(["done"]);
  });

  it("counts forfeits as results", () => {
    expect(pickScoreboard([g("ff", { status: "forfeit" })], NOW).recent).toHaveLength(1);
  });

  it("never caps live games", () => {
    const many = Array.from({ length: 12 }, (_, i) => g(`l${i}`, { status: "live" }));
    expect(pickScoreboard(many, NOW, { recentLimit: 2 }).live).toHaveLength(12);
  });

  it("puts playoff games, then later periods, in the biggest live slot", () => {
    const { live } = pickScoreboard(
      [
        g("reg-p1", { status: "live", period: 1 }),
        g("reg-p4", { status: "live", period: 4 }),
        g("playoff-p1", { status: "live", period: 1, is_playoff: true }),
      ],
      NOW,
    );
    expect(live.map((x) => x.id)).toEqual(["playoff-p1", "reg-p4", "reg-p1"]);
  });

  it("orders results newest first and drops stale ones", () => {
    const { recent } = pickScoreboard(
      [
        g("old", { scheduled_date: "2026-10-01" }),
        g("lastweek", { scheduled_date: "2026-11-25" }),
        g("yesterday", { scheduled_date: "2026-12-01" }),
        g("today", { scheduled_date: "2026-12-02" }),
      ],
      NOW,
    );
    expect(recent.map((x) => x.id)).toEqual(["today", "yesterday", "lastweek"]);
  });

  it("caps the results strip", () => {
    const many = Array.from({ length: 20 }, (_, i) => g(`r${i}`));
    expect(pickScoreboard(many, NOW, { recentLimit: 5 }).recent).toHaveLength(5);
  });

  it("keeps an undated pickup final — it has nowhere else to show", () => {
    expect(
      pickScoreboard([g("pickup", { scheduled_date: null })], NOW).recent,
    ).toHaveLength(1);
  });

  it("does not mutate its input", () => {
    const input = [g("b", { scheduled_date: "2026-11-30" }), g("a")];
    pickScoreboard(input, NOW);
    expect(input.map((x) => x.id)).toEqual(["b", "a"]);
  });
});

describe("daysAgo", () => {
  it("counts calendar days from local midnight", () => {
    expect(daysAgo("2026-12-02", NOW)).toBe(0);
    expect(daysAgo("2026-12-01", NOW)).toBe(1);
    expect(daysAgo("2026-11-25", NOW)).toBe(7);
  });

  it("returns null for undated or malformed dates", () => {
    expect(daysAgo(null, NOW)).toBeNull();
    expect(daysAgo("not-a-date", NOW)).toBeNull();
  });
});

describe("result labels", () => {
  it("says today and yesterday in words", () => {
    expect(resultWhen("2026-12-02", NOW)).toBe("Today");
    expect(resultWhen("2026-12-01", NOW)).toBe("Yesterday");
  });

  it("uses the weekday inside a week and a short date beyond it", () => {
    expect(resultWhen("2026-11-29", NOW)).toBe("Sun");
    expect(resultWhen("2026-11-18", NOW)).toBe("Nov 18");
  });

  it("labels an undated game as a pickup", () => {
    expect(resultWhen(null, NOW)).toBe("Pickup");
  });
});

describe("live story", () => {
  it("names the leader and the margin", () => {
    expect(liveStory({ home_score: 30, away_score: 24 }, "WAR", "HWK")).toBe("WAR up 6");
    expect(liveStory({ home_score: 10, away_score: 13 }, "WAR", "HWK")).toBe("HWK up 3");
  });

  it("knows the difference between tip-off and a tie", () => {
    expect(liveStory({ home_score: 0, away_score: 0 }, "WAR", "HWK")).toBe("Tip-off");
    expect(liveStory({ home_score: 22, away_score: 22 }, "WAR", "HWK")).toBe("Tied");
  });

  it("reports the leader, or null for a tie", () => {
    expect(leader({ home_score: 5, away_score: 2 })).toBe("home");
    expect(leader({ home_score: 2, away_score: 5 })).toBe("away");
    expect(leader({ home_score: 3, away_score: 3 })).toBeNull();
  });
});

describe("periodLabel", () => {
  it("labels regulation, overtime, and pre-game", () => {
    expect(periodLabel(0)).toBe("Pre");
    expect(periodLabel(2)).toBe("P2");
    expect(periodLabel(5)).toBe("OT");
    expect(periodLabel(6)).toBe("OT2");
    expect(periodLabel(3, 2)).toBe("OT");
  });
});
