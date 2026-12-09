import { describe, expect, it } from "vitest";
import { parsePhase, phaseLabel, phaseOf, splitByPhase } from "./phase";

describe("phaseOf", () => {
  it("puts play-in and playoff games in the postseason book", () => {
    expect(phaseOf({ is_playoff: true })).toBe("playoffs");
    expect(phaseOf({ is_playoff: false })).toBe("regular");
  });
});

describe("parsePhase", () => {
  it("reads the search param", () => {
    expect(parsePhase("playoffs")).toBe("playoffs");
    expect(parsePhase("regular")).toBe("regular");
  });

  it("defaults anything else to the regular season", () => {
    expect(parsePhase(undefined)).toBe("regular");
    expect(parsePhase(null)).toBe("regular");
    expect(parsePhase("")).toBe("regular");
    expect(parsePhase("PLAYOFFS")).toBe("regular");
    expect(parsePhase("garbage")).toBe("regular");
  });

  it("takes the first value of a repeated param", () => {
    expect(parsePhase(["playoffs", "regular"])).toBe("playoffs");
  });
});

describe("splitByPhase", () => {
  it("splits rows by their game and keeps their order", () => {
    const rows = [
      { id: 1, game: { is_playoff: false } },
      { id: 2, game: { is_playoff: true } },
      { id: 3, game: { is_playoff: false } },
    ];
    const { regular, playoffs } = splitByPhase(rows);
    expect(regular.map((r) => r.id)).toEqual([1, 3]);
    expect(playoffs.map((r) => r.id)).toEqual([2]);
  });

  it("returns two empty books for no rows", () => {
    expect(splitByPhase([])).toEqual({ regular: [], playoffs: [] });
  });
});

describe("phaseLabel", () => {
  it("names each book", () => {
    expect(phaseLabel("regular")).toBe("Regular season");
    expect(phaseLabel("playoffs")).toBe("Playoffs");
  });
});
