"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

/** Keeps a scoreboard current. The live console mirrors every basket onto the
    `games` row, and `games` is in the realtime publication (0006), so a
    change there is the signal. Refreshes are debounced — a fast run of
    baskets becomes one re-render, not ten. While anything is live it also
    polls, so a dropped socket never leaves a stale score on screen. */
export function ScoreboardRefresher({
  seasonId,
  live,
}: {
  /** Narrow the subscription to one season; omit for every game I can see. */
  seasonId?: string;
  live: boolean;
}) {
  const router = useRouter();
  const pending = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const refresh = () => {
      if (pending.current) return;
      pending.current = setTimeout(() => {
        pending.current = null;
        router.refresh();
      }, 1200);
    };

    const supabase = createClient();
    const channel = supabase
      .channel(`scoreboard:${seasonId ?? "all"}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "games",
          ...(seasonId ? { filter: `season_id=eq.${seasonId}` } : {}),
        },
        refresh,
      )
      .subscribe();

    const poll = live ? setInterval(() => router.refresh(), 15_000) : undefined;
    return () => {
      supabase.removeChannel(channel);
      if (poll) clearInterval(poll);
      if (pending.current) clearTimeout(pending.current);
      pending.current = null;
    };
  }, [seasonId, live, router]);

  return null;
}
