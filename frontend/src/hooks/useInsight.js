// React Query hooks for the fantasy-intelligence endpoints (M3).
import { useMemo } from "react";
import { useQuery, keepPreviousData } from "@tanstack/react-query";
import { getIntelligence, getPlayerIntelligence } from "../services/insight";

export function useIntelligence(params, options = {}) {
  return useQuery({
    queryKey: ["intelligence", params],
    queryFn: () => getIntelligence(params),
    placeholderData: keepPreviousData,
    ...options,
  });
}

const PAGE = 200;

/**
 * Every row of a scored window rather than one page of it. The endpoint caps a page at
 * 200, and a position can hold more early in a season, when one game is enough to be
 * listed. The second page is asked for only when there is one.
 */
export function useIntelligenceRows(params) {
  const first = useIntelligence({ ...params, limit: PAGE, offset: 0 });
  const more = !first.isPlaceholderData && (first.data?.total ?? 0) > PAGE;
  const second = useIntelligence({ ...params, limit: PAGE, offset: PAGE }, { enabled: more });
  const rest = more && !second.isPlaceholderData ? second.data?.data : null;
  const rows = useMemo(() => [...(first.data?.data ?? []), ...(rest ?? [])], [first.data, rest]);
  return { ...first, rows };
}

/** One player's scores. Disabled until a season is known (the game log resolves it). */
export function usePlayerIntelligence(playerId, params) {
  return useQuery({
    queryKey: ["player-intelligence", playerId, params],
    queryFn: () => getPlayerIntelligence(playerId, params),
    enabled: Boolean(playerId && params?.season),
    // A player with no stats in the window is a 404, not a transient failure.
    retry: false,
  });
}
