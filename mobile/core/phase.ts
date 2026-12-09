// Regular season vs postseason. Pure — unit tested in phase.test.ts.
//
// A season's numbers come in two books that are never added together: the
// regular season (what standings, leaders and awards are about) and the
// postseason (play-in plus playoffs). A play-in game is a bracket game like
// any other — `games.is_playoff` is true for it — so one flag splits both.

export type StatPhase = "regular" | "playoffs";

export const PHASES: { value: StatPhase; label: string }[] = [
  { value: "regular", label: "Regular season" },
  { value: "playoffs", label: "Playoffs" },
];

export function phaseLabel(phase: StatPhase): string {
  return phase === "playoffs" ? "Playoffs" : "Regular season";
}

export function phaseOf(game: { is_playoff: boolean }): StatPhase {
  return game.is_playoff ? "playoffs" : "regular";
}

/** Reads a `?phase=` search param. Anything unrecognised is the regular
    season — the default every stat view opens on. */
export function parsePhase(value: string | string[] | undefined | null): StatPhase {
  const v = Array.isArray(value) ? value[0] : value;
  return v === "playoffs" ? "playoffs" : "regular";
}

/** Splits rows that carry their game into the two books, keeping order. */
export function splitByPhase<T extends { game: { is_playoff: boolean } }>(
  rows: T[],
): Record<StatPhase, T[]> {
  const out: Record<StatPhase, T[]> = { regular: [], playoffs: [] };
  for (const r of rows) out[phaseOf(r.game)].push(r);
  return out;
}
