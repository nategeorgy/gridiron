// Every player at a position with every stat a page offers, and the ones highlighted on it.
// Shared by Explore's Swarm and Scatter.
//
// The data is the leaderboard's own (/stats/intelligence), so a timeframe re-aggregates
// exactly as the boards do and a percentile here is the one printed there. One request
// holds every player and every stat the position has on the page: changing the chart, the
// marks, the Qualified chip or a highlight never goes back to the server.
import { useCallback, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { DEFAULT_HIGHLIGHTS, MAX_HIGHLIGHTS } from "../constants/swarms";
import { usePlayersById } from "./useExplore";
import { useIntelligenceRows } from "./useInsight";
import { useLeague } from "./useLeague";
import { useUrlState } from "./useUrlState";
import { getTeams } from "../services/teams";
import { sizedHeadshot } from "../utils/headshot";
import { belowMinimum } from "../utils/qualifiers";

// Written to the URL when every highlight has been removed: an absent `hl` means the
// default five, which is a different thing from none.
const NO_ONE = "none";
const HEADSHOT_WIDTH = 216;

/**
 * @param statIds  every stat the page can show for this position
 * @returns the request's state, plus:
 *   `pool`  the players the Qualified chip allows, most fantasy points first
 *   `person(row)`  a row as a chart point without its stat values
 *   `highlights`  { ids, full, add, remove, toggle, set, reset, clear }: the highlighted
 *     players, the five top scorers until someone is picked
 */
export function usePlayerField({ position, season, weeks, scoring, statIds }) {
  const [league] = useLeague();
  const [minimum, setMinimum] = useUrlState("minimum", "", ["off"]);
  const [picked, setPicked] = useUrlState("hl", "");
  const qualifiedOnly = minimum !== "off";

  const percentiles = statIds.join(",");
  const params = useMemo(() => ({
    season: Number(season),
    ...(weeks ? { weeks } : {}),
    season_type: "REG",
    positions: position,
    metric: "fantasy_points",
    order: "desc",
    scoring,
    league,
    percentiles,
  }), [season, weeks, position, scoring, league, percentiles]);
  const { data, rows, isLoading, isError, isPlaceholderData } = useIntelligenceRows(params);

  const { data: teamsData } = useQuery({ queryKey: ["teams"], queryFn: getTeams, staleTime: Infinity });
  const teams = useMemo(() => Object.fromEntries((teamsData?.data ?? teamsData ?? []).map((team) => [team.abbreviation, team])), [teamsData]);
  const pickedIds = useMemo(() => (picked && picked !== NO_ONE ? picked.split(",").filter(Boolean).slice(0, MAX_HIGHLIGHTS) : []), [picked]);
  // Whoever is picked first, so a long list never pushes a named player past the id cap.
  const faceIds = useMemo(() => [...pickedIds, ...rows.map((row) => row.player_id)], [pickedIds, rows]);
  const players = usePlayersById(faceIds.slice(0, 200));

  const pool = useMemo(() => (qualifiedOnly ? rows.filter((row) => !belowMinimum(row)) : rows), [rows, qualifiedOnly]);
  const person = useCallback((row) => ({
    id: row.player_id,
    name: row.name,
    team: row.team_abbreviation,
    color: teams[row.team_abbreviation]?.color,
    color2: teams[row.team_abbreviation]?.color2,
    headshot_url: sizedHeadshot(players[row.player_id]?.headshot_url, HEADSHOT_WIDTH),
    games: row.games_played,
  }), [teams, players]);

  const topScorers = useMemo(
    () => rows.filter((row) => !belowMinimum(row)).slice(0, DEFAULT_HIGHLIGHTS).map((row) => row.player_id),
    [rows],
  );
  const ids = useMemo(() => (picked === NO_ONE ? [] : pickedIds.length ? pickedIds : topScorers), [picked, pickedIds, topScorers]);
  const full = ids.length >= MAX_HIGHLIGHTS;
  const set = (next) => setPicked(next.length ? next.join(",") : NO_ONE);
  const add = (id) => { if (!full && !ids.includes(id)) set([...ids, id]); };
  const remove = (id) => set(ids.filter((entry) => entry !== id));

  return {
    data, rows, pool, players, person, isLoading, isError, isPlaceholderData,
    qualifiedOnly,
    setQualifiedOnly: (on) => setMinimum(on ? "" : "off"),
    highlights: {
      ids, full, add, remove, set,
      toggle: (id) => (ids.includes(id) ? remove(id) : add(id)),
      reset: () => setPicked(""),
      clear: () => setPicked(NO_ONE),
    },
  };
}
