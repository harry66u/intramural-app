import type { Metadata } from "next";
import Link from "next/link";
import { Lockup } from "@/components/mark";
import { LatestResults, LiveNow, LivePill } from "@/components/scoreboard";
import { pickScoreboard } from "@core/scoreboard";
import type { GameRow } from "@core/types";

export const metadata: Metadata = { title: "Scoreboard — design reference" };

/* Fixture games, dated relative to today so the strip's "Today / Yesterday"
   labels always read right. Every prop is static: no backend needed. */

const TEAMS = {
  WAR: { name: "Warriors", abbrev: "WAR", color: "#3f5a7c" },
  HWK: { name: "Hawks", abbrev: "HWK", color: "#c8232c" },
  OWL: { name: "Night Owls", abbrev: "OWL", color: "#191c1f" },
  FOX: { name: "Foxes", abbrev: "FOX", color: "#dfa04f" },
  ELK: { name: "Elks", abbrev: "ELK", color: "#6d8c5e" },
  RAM: { name: "Rams", abbrev: "RAM", color: "#54749b" },
};
type Abbrev = keyof typeof TEAMS;

function ago(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() - days);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function game(
  id: string,
  home: Abbrev,
  away: Abbrev,
  hs: number,
  as: number,
  over: Partial<GameRow> = {},
): GameRow {
  return {
    id,
    season_id: "demo",
    week: 4,
    home_team_id: home,
    away_team_id: away,
    venue_id: null,
    time_slot_id: null,
    scheduled_date: ago(0),
    status: "final",
    home_score: hs,
    away_score: as,
    period: 4,
    clock_ms: null,
    scorekeeper_id: null,
    is_playoff: false,
    is_adhoc: false,
    counts_for_standings: true,
    rules_override: {},
    bracket_node_id: null,
    home_team: TEAMS[home],
    away_team: TEAMS[away],
    time_slot: { label: "Lunch A" },
    venue: { name: "Main Gym" },
    ...over,
  };
}

const GAMES: GameRow[] = [
  game("l1", "WAR", "HWK", 38, 32, { status: "live", period: 3 }),
  game("l2", "OWL", "FOX", 21, 21, {
    status: "live",
    period: 2,
    venue: { name: "Gym 2" },
    time_slot: { label: "Lunch B" },
  }),
  game("r1", "ELK", "RAM", 44, 39),
  game("r2", "HWK", "OWL", 30, 41, { scheduled_date: ago(1) }),
  game("r3", "FOX", "WAR", 52, 50, { scheduled_date: ago(2), is_playoff: true }),
  game("r4", "RAM", "HWK", 0, 20, { scheduled_date: ago(5), status: "forfeit" }),
];

export default function ScoreboardDesignPage() {
  const board = pickScoreboard(GAMES);

  return (
    <main className="mx-auto w-full max-w-6xl space-y-6 px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link href="/design">
          <Lockup size={34} tone="white-red" />
        </Link>
        <LivePill games={board.live} slug="demo" />
      </div>

      <h1 className="text-[36px] font-semibold leading-[1.05] tracking-[-0.025em] text-white">
        Scoreboard.
      </h1>

      <p className="label !text-white">One live game — the hero size</p>
      <LiveNow games={board.live.slice(0, 1)} slug="demo" />

      <p className="label !text-white">Several live games</p>
      <LiveNow games={board.live} slug="demo" />

      <p className="label !text-white">Latest results</p>
      <LatestResults games={board.recent} slug="demo" moreHref="/design" />
    </main>
  );
}
