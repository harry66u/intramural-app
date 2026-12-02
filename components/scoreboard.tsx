import Link from "next/link";
import { IconArrowRight } from "@/components/icons";
import { TeamBadge } from "@/components/ui";
import type { GameRow } from "@core/types";
import { leader, liveStory, periodLabel, resultWhen } from "@core/scoreboard";

/* The scoreboard: the two shelves that make a league feel alive.

   LiveNow     — a Night Court panel (DESIGN.md: "dark panels") with scores
                 set big in mono. It is the loudest thing on the page on
                 purpose: a game happening right now beats every other card.
   LatestResults — finals as real scorecards on a swipeable strip, winner in
                 ink, loser muted, so a glance tells you who won.

   Server components; ScoreboardRefresher keeps them current. */

type Game = GameRow & { league_slug?: string; league_name?: string };

function href(game: Game, slug?: string) {
  return `/league/${game.league_slug ?? slug}/game/${game.id}`;
}

function LiveDot({ size = 10 }: { size?: number }) {
  return (
    <span className="relative flex shrink-0" style={{ width: size, height: size }} aria-hidden>
      <span className="absolute h-full w-full animate-ping rounded-full bg-accent opacity-70" />
      <span className="relative h-full w-full rounded-full bg-accent" />
    </span>
  );
}

/* ---------------------------------------------------------------- live now */

function LiveTeam({
  name,
  abbrev,
  color,
  score,
  ahead,
  big,
}: {
  name: string;
  abbrev: string;
  color: string;
  score: number;
  ahead: boolean;
  big: boolean;
}) {
  return (
    <div className="flex items-center gap-3">
      <TeamBadge abbrev={abbrev} color={color} size={big ? 40 : 32} />
      <span
        className={`min-w-0 flex-1 truncate ${big ? "text-[22px]" : "text-[18px]"} ${
          ahead ? "font-semibold text-white" : "font-medium text-white/70"
        }`}
      >
        {name}
      </span>
      <span
        className={`num leading-none tracking-tight ${big ? "text-[56px]" : "text-[40px]"} ${
          ahead ? "text-white" : "text-white/60"
        }`}
      >
        {score}
      </span>
    </div>
  );
}

export function LiveNow({
  games,
  slug,
  showLeague = false,
  regulationPeriods = 4,
}: {
  games: Game[];
  slug?: string;
  showLeague?: boolean;
  regulationPeriods?: number;
}) {
  if (games.length === 0) return null;
  const solo = games.length === 1;

  return (
    <section aria-label="Live games" className="rounded-card bg-ink p-5 text-white sm:p-6">
      <div className="mb-4 flex items-center gap-2.5">
        <LiveDot />
        <h2 className="label !text-white">
          Live now{games.length > 1 ? ` · ${games.length} games` : ""}
        </h2>
        <span className="ml-auto hidden text-[13px] text-white/60 sm:inline">
          Scores update on their own
        </span>
      </div>

      <div className={solo ? "" : "grid gap-3 md:grid-cols-2"}>
        {games.map((game) => {
          const side = leader(game);
          const home = game.home_team;
          const away = game.away_team;
          return (
            <Link
              key={game.id}
              href={href(game, slug)}
              className="group block rounded-panel bg-white/[0.07] p-4 transition-colors hover:bg-white/[0.12] sm:p-5"
            >
              <div className="mb-3 flex items-center gap-2">
                <span className="label !text-blush">
                  {periodLabel(game.period, regulationPeriods)}
                  {game.is_playoff ? " · Playoff" : ""}
                </span>
                <span className="label truncate !text-white/60">
                  {[
                    showLeague ? game.league_name : null,
                    game.time_slot?.label,
                    game.venue?.name,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </span>
              </div>
              <div className={solo ? "space-y-2" : "space-y-1.5"}>
                <LiveTeam
                  name={home?.name ?? "Home"}
                  abbrev={home?.abbrev ?? "?"}
                  color={home?.color ?? "#4E7CA8"}
                  score={game.home_score}
                  ahead={side !== "away"}
                  big={solo}
                />
                <LiveTeam
                  name={away?.name ?? "Away"}
                  abbrev={away?.abbrev ?? "?"}
                  color={away?.color ?? "#4E7CA8"}
                  score={game.away_score}
                  ahead={side !== "home"}
                  big={solo}
                />
              </div>
              <div className="mt-4 flex items-center justify-between gap-3 border-t border-white/10 pt-3">
                <span className="text-[15px] font-medium text-white/80">
                  {liveStory(game, home?.abbrev ?? "HOME", away?.abbrev ?? "AWAY")}
                </span>
                <span className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-white px-4 text-sm font-semibold text-ink transition-transform group-hover:translate-x-0.5">
                  Watch live <IconArrowRight size={15} />
                </span>
              </div>
            </Link>
          );
        })}
      </div>
    </section>
  );
}

/* ---------------------------------------------------------- latest results */

function ResultLine({
  name,
  abbrev,
  color,
  score,
  won,
}: {
  name: string;
  abbrev: string;
  color: string;
  score: number;
  won: boolean;
}) {
  return (
    <div className="flex items-center gap-2.5">
      <TeamBadge abbrev={abbrev} color={color} size={28} />
      <span
        className={`min-w-0 flex-1 truncate text-[16px] ${
          won ? "font-semibold text-ink" : "font-medium text-ink-muted"
        }`}
      >
        {name}
      </span>
      <span className={`num text-[26px] leading-none ${won ? "text-ink" : "text-ink-faint"}`}>
        {score}
      </span>
    </div>
  );
}

export function LatestResults({
  games,
  slug,
  showLeague = false,
  moreHref,
}: {
  games: Game[];
  slug?: string;
  showLeague?: boolean;
  moreHref?: string;
}) {
  if (games.length === 0) return null;

  return (
    <section aria-label="Latest results" className="card p-5 sm:p-6">
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="text-lg font-semibold tracking-tight">Latest results</h2>
        {moreHref ? (
          <Link
            href={moreHref}
            className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-ink-body hover:text-ink"
          >
            All games <IconArrowRight size={16} />
          </Link>
        ) : null}
      </div>

      <ul className="scroll-x -mx-1 flex gap-3 px-1 pb-1">
        {games.map((game) => {
          const side = leader(game);
          const margin = Math.abs(game.home_score - game.away_score);
          const winner = side === "home" ? game.home_team : side === "away" ? game.away_team : null;
          return (
            <li key={game.id} className="w-[16.5rem] shrink-0">
              <Link
                href={href(game, slug)}
                className="row block h-full p-4 transition-colors hover:bg-tint"
              >
                <div className="mb-3 flex items-center gap-2">
                  <span className="label !text-ink">
                    {game.status === "forfeit" ? "Forfeit" : "Final"}
                  </span>
                  <span className="label truncate">
                    {[resultWhen(game.scheduled_date), showLeague ? game.league_name : null]
                      .filter(Boolean)
                      .join(" · ")}
                  </span>
                  {game.is_playoff ? (
                    <span className="label ml-auto !text-bench">Playoff</span>
                  ) : null}
                </div>
                <div className="space-y-2">
                  <ResultLine
                    name={game.home_team?.name ?? "Home"}
                    abbrev={game.home_team?.abbrev ?? "?"}
                    color={game.home_team?.color ?? "#4E7CA8"}
                    score={game.home_score}
                    won={side === "home"}
                  />
                  <ResultLine
                    name={game.away_team?.name ?? "Away"}
                    abbrev={game.away_team?.abbrev ?? "?"}
                    color={game.away_team?.color ?? "#4E7CA8"}
                    score={game.away_score}
                    won={side === "away"}
                  />
                </div>
                <p className="mt-3 text-[13px] text-ink-muted">
                  {winner ? `${winner.abbrev} by ${margin}` : "Ended level"}
                  <span className="text-ink-faint"> · Box score</span>
                </p>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/* ------------------------------------------------------------ header pill --
   Rides in the league header on every tab: you cannot miss a live game no
   matter where in the league you are. One game links straight to it; more
   link to the overview, where LiveNow lays them all out. */

export function LivePill({ games, slug }: { games: Game[]; slug: string }) {
  if (games.length === 0) return null;
  const one = games.length === 1 ? games[0] : null;
  return (
    <Link
      href={one ? href(one, slug) : `/league/${slug}`}
      className="inline-flex min-h-11 items-center gap-2.5 rounded-full bg-ink px-4 text-white transition-colors hover:bg-black"
    >
      <LiveDot size={9} />
      <span className="label !text-white">Live</span>
      {one ? (
        <span className="num text-[15px]">
          {one.home_team?.abbrev ?? "?"} {one.home_score}–{one.away_score}{" "}
          {one.away_team?.abbrev ?? "?"}
        </span>
      ) : (
        <span className="text-[15px] font-medium">{games.length} games</span>
      )}
    </Link>
  );
}
