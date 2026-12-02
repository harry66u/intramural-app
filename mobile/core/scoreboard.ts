// Scoreboard selection — which games deserve the spotlight. Pure, no I/O,
// unit tested in scoreboard.test.ts (BRIEF §7: logic separate from UI).
//
// Two shelves: what is happening right now, and what just happened. Live
// games are the most exciting thing in the app, so they are never capped;
// results are capped and time-boxed so a stale final never squats on the
// front page of a league that hasn't played in a month.

export interface ScoreboardGame {
  id: string;
  status: string;
  scheduled_date: string | null;
  period: number;
  home_score: number;
  away_score: number;
  is_playoff: boolean;
  week: number;
}

export interface ScoreboardOptions {
  /** Results older than this many days drop off the strip. */
  recentDays?: number;
  /** At most this many results. Live games are never capped. */
  recentLimit?: number;
}

const DEFAULTS: Required<ScoreboardOptions> = { recentDays: 14, recentLimit: 8 };

const FINISHED = new Set(["final", "forfeit"]);

/** Days between a game date (local midnight) and today. Null when undated. */
export function daysAgo(date: string | null, now: Date): number | null {
  if (!date) return null;
  const then = new Date(`${date}T00:00:00`);
  if (Number.isNaN(then.getTime())) return null;
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((today.getTime() - then.getTime()) / 86_400_000);
}

export function pickScoreboard<T extends ScoreboardGame>(
  games: T[],
  now: Date = new Date(),
  opts: ScoreboardOptions = {},
): { live: T[]; recent: T[] } {
  const { recentDays, recentLimit } = { ...DEFAULTS, ...opts };

  // Playoffs first, then the later period (closer to a finish), so the game
  // with the most on the line sits in the biggest slot.
  const live = games
    .filter((g) => g.status === "live")
    .sort(
      (a, b) =>
        Number(b.is_playoff) - Number(a.is_playoff) ||
        b.period - a.period ||
        a.id.localeCompare(b.id),
    );

  const recent = games
    .filter((g) => {
      if (!FINISHED.has(g.status)) return false;
      const d = daysAgo(g.scheduled_date, now);
      // An undated final (a pickup game) still counts as recent — it has
      // nowhere else to show up. A future-dated final is a data slip; keep it.
      return d === null || d <= recentDays;
    })
    .sort((a, b) => {
      const da = daysAgo(a.scheduled_date, now) ?? 0;
      const db = daysAgo(b.scheduled_date, now) ?? 0;
      return da - db || b.week - a.week || a.id.localeCompare(b.id);
    })
    .slice(0, recentLimit);

  return { live, recent };
}

export type Side = "home" | "away";

/** Who is winning (live) or won (final). Null for a tie. */
export function leader(game: Pick<ScoreboardGame, "home_score" | "away_score">): Side | null {
  if (game.home_score === game.away_score) return null;
  return game.home_score > game.away_score ? "home" : "away";
}

/** "Lunch A · Today", "Yesterday", "Tue", "Nov 18" — how a result is dated
    on the strip. Recent enough to say in words, otherwise a short date. */
export function resultWhen(date: string | null, now: Date = new Date()): string {
  const d = daysAgo(date, now);
  if (d === null) return "Pickup";
  if (d === 0) return "Today";
  if (d === 1) return "Yesterday";
  const then = new Date(`${date}T00:00:00`);
  if (d > 1 && d < 7) return then.toLocaleDateString("en-US", { weekday: "short" });
  return then.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

/** One-line story for a live game, e.g. "WAR up 6" or "Tied". */
export function liveStory(
  game: Pick<ScoreboardGame, "home_score" | "away_score">,
  homeAbbrev: string,
  awayAbbrev: string,
): string {
  const side = leader(game);
  if (!side) return game.home_score === 0 ? "Tip-off" : "Tied";
  const margin = Math.abs(game.home_score - game.away_score);
  return `${side === "home" ? homeAbbrev : awayAbbrev} up ${margin}`;
}

/** "P2", "OT", "OT2" — period label for a scoreboard. Overtime starts after
    the regulation period count. */
export function periodLabel(period: number, regulationPeriods = 4): string {
  if (period <= 0) return "Pre";
  if (period <= regulationPeriods) return `P${period}`;
  const ot = period - regulationPeriods;
  return ot === 1 ? "OT" : `OT${ot}`;
}
