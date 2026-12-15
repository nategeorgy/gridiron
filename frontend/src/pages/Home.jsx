// The home page (December 2026: Nate's round 3 layout in the Mix look, refined in rounds 7 and 8).
//
// Eight sections, top to bottom (constants/homeLayout.js): a moving score ticker, "Find a
// player", four leader cards under "Season leaders", the watchlist when signed in, the
// week's leaders as headshot cards, Head to Head beside Weekly Finishes, the coming week's
// preview (Matchups beside the Shootout Meter), and a card per Explore tool.
//
// Every request here is one another page already makes (the leaderboards' season rows, the
// team leaderboard, the Player Dashboard's week leaders, the strength of schedule boards),
// so whatever a reader opens from here is mostly a cache hit.
//
// **Two seasons are in play from January to September.** The fantasy cards describe the
// last season *played*; the ticker and the preview describe the schedule, which runs a
// year ahead. Every card names its own week rather than the page claiming one.
import { useMemo, useState } from "react";
import { MotionConfig } from "motion/react";

import { useScoreboard } from "../hooks/useGames";
import { useIntelligence } from "../hooks/useInsight";
import { usePlayersById } from "../hooks/useExplore";
import { usePlayerSeason } from "../hooks/usePlayer";
import { useSos } from "../hooks/useDraftBoard";
import { useUrlState } from "../hooks/useUrlState";
import { useWeeklyFinishes } from "../hooks/useWeeklyFinishes";
import { useTrending } from "../hooks/useTrending";
import { useWeekLeaders } from "../hooks/useWeekLeaders";
import { useTeamsList } from "../hooks/useTeamStats";
import { useAuth } from "../hooks/useAuth";
import { useFavorites } from "../hooks/useAccount";
import { useScoring } from "../hooks/useScoring";
import { useLeague } from "../hooks/useLeague";
import { useMetrics } from "../hooks/useMetrics";
import { useSeasons } from "../hooks/useSeasons";
import { scaledMinGames, weeksPlayed } from "../utils/qualify";
import { FEATURED_MATCHUP, SIGNALS_SEASON } from "../constants/signals";
import { cardPercentileColumns, cardRankColumns } from "../constants/playerPage";
import { HOME_LAYOUT } from "../constants/homeLayout";

import { ScoringPill } from "../components/ScoringPill";
import { SectionHead } from "../components/home/HubParts";
import { Band, Chapter } from "../components/home/primitives";
import { ScoreMarquee } from "../components/home/ScoreMarquee";
import { PlayerSearchHero } from "../components/home/PlayerSearchHero";
import {
  FantasyLeadersCard, ReceivingLeadersCard, RushingLeadersCard, TeamLeadersCard,
} from "../components/home/LeaderCards";
import { WeekLeadersRail } from "../components/home/WeekLeadersRail";
import { HeadToHeadDuel } from "../components/home/HeadToHeadDuel";
import { FinishesTracker } from "../components/home/FinishesTracker";
import { FINISH_FETCH } from "../components/home/WeeklyFinishesCard";
import { MATCHUP_POSITIONS, MatchupsCard } from "../components/home/MatchupsCard";
import { ShootoutLeaderboard } from "../components/home/ShootoutLeaderboard";
import { ExploreTools } from "../components/home/ExploreTools";
import { MyPlayersCard } from "../components/home/BoardCards";
import { dateParts } from "../components/schedule/kickoff";

// The same fixed-PPR fallback the leaderboard uses when the backend cannot score yet.
const FANTASY_FALLBACK = { fantasy_points: "fantasy_points_ppr", fantasy_ppg: "fantasy_ppg_ppr" };

// The watchlist card's seven stat columns, ranked within each player's own position for
// the season (M12's `percentiles=`). The pool is the whole league at that position, not
// the starred players: "84th percentile" has to mean the same thing here as on a board.
const MY_PLAYERS_PERCENTILES = [
  "fantasy_points",
  "fantasy_ppg",
  "fantasy_opportunity_rating",
  "opportunity_share",
  "target_share",
  "route_participation",
  "rush_attempt_share",
].join(",");

// The space above each section. The search's own padding separates it from the ticker
// above and the leader cards below.
const SECTION_GAP = { myPlayers: "mt-8", leaders: "mt-14", season: "mt-14", preview: "mt-14", explore: "mt-14" };

const WEEKDAY_NAMES = { Sun: "Sunday", Mon: "Monday", Tue: "Tuesday", Wed: "Wednesday", Thu: "Thursday", Fri: "Friday", Sat: "Saturday" };

/** "Thursday Dec 10 through Monday Dec 14. Byes: ...", the line under the preview heading. */
function previewSub(games, teams) {
  const dates = (games ?? []).map((game) => game.game_date).filter(Boolean).sort();
  if (!dates.length) return "";
  const day = (iso) => {
    const parts = dateParts(iso);
    return `${WEEKDAY_NAMES[parts.dow]} ${parts.mon} ${parts.day}`;
  };
  const span = dates.length > 1 && dates[0] !== dates[dates.length - 1] ? `${day(dates[0])} through ${day(dates[dates.length - 1])}` : day(dates[0]);
  if (!teams?.length) return span;
  const playing = new Set(games.flatMap((game) => [game.home_abbreviation, game.away_abbreviation]));
  const byes = teams.map((team) => team.abbreviation).filter((abbreviation) => !playing.has(abbreviation)).sort();
  return `${span}. ${byes.length ? `Byes: ${byes.join(", ")}` : "No byes"}`;
}

/** A player as the search box lists one. */
const asPerson = (row, team) => ({
  player_id: row.player_id,
  name: row.name,
  position: row.position,
  team: team ?? row.team_abbreviation ?? row.team,
  headshot_url: row.headshot_url,
});

export function Home() {
  const [scoring, setScoring] = useScoring();
  const [league] = useLeague();
  const { currentSeason: season } = useSeasons();
  const { supportsScoring } = useMetrics();
  const pointsKey = supportsScoring ? "fantasy_points" : FANTASY_FALLBACK.fantasy_points;
  const ppgKey = supportsScoring ? "fantasy_ppg" : FANTASY_FALLBACK.fantasy_ppg;

  // --- The scoreboard: the ticker and the week ahead. Which two weeks those are is the
  //     server's call. ---
  const scoreboard = useScoreboard();
  const lastPlayed = scoreboard.data?.last;
  const upcoming = scoreboard.data?.next;

  // Team colours and logos. The header's Teams menu loads this list already.
  const teamsList = useTeamsList();
  const teams = useMemo(
    () => Object.fromEntries((teamsList.data ?? []).map((team) => [team.abbreviation, team])),
    [teamsList.data],
  );
  const logos = useMemo(
    () => Object.fromEntries((teamsList.data ?? []).map((team) => [team.abbreviation, team.logo_url])),
    [teamsList.data],
  );

  // --- The week's leaders: the Player Dashboard's request. ---
  const weekLeaders = useWeekLeaders(scoring);

  // --- Gaining work, for the search's suggestions. ---
  const trending = useTrending(useMemo(() => ({ direction: "up", season_type: "REG", scoring, limit: 4 }), [scoring]));

  // --- Weekly finishes: a position's top scorers week by week. The games floor is stated
  //     for a full season (9 of 18) and scaled to the weeks played. ---
  const [finishPosition, setFinishPosition] = useState("RB");
  const minFinishGames = scaledMinGames(9, weeksPlayed(season, lastPlayed));
  const finishes = useWeeklyFinishes(
    useMemo(
      () => ({ season, position: finishPosition, scoring, min_games: minFinishGames, limit: FINISH_FETCH, sort: "total" }),
      [season, finishPosition, scoring, minFinishGames],
    ),
    { enabled: Boolean(season) },
  );

  // --- Head to Head: the reader's pair rides in the URL, so a matchup is shareable. Its
  //     rows follow the first player's position, which the request has to know first. ---
  const [pairText, setPairText] = useUrlState("h2h", FEATURED_MATCHUP.players.join(","));
  const pair = useMemo(() => {
    const [first = "", second = ""] = pairText.split(",").map((id) => id.trim());
    return [first, second];
  }, [pairText]);
  const pairPeople = usePlayersById(pair.filter(Boolean));
  const pairPosition = pairPeople[pair[0]]?.position;
  const featuredPair = pair.join(",") === FEATURED_MATCHUP.players.join(",");
  const matchup = usePlayerSeason({
    playerIds: pairPosition ? pair : [],
    season: SIGNALS_SEASON,
    scoring,
    league,
    percentiles: pairPosition ? cardPercentileColumns(pairPosition) : [],
    ranks: pairPosition ? cardRankColumns(pairPosition) : [],
    weeks: featuredPair ? FEATURED_MATCHUP.weeks : undefined,
  });

  // --- Matchups: one strength-of-schedule board per position, read for the coming week. ---
  const sosParams = (position) => ({ season: upcoming?.season, position, window: "full", scoring });
  const sosBoards = {
    QB: useSos(sosParams("QB"), { enabled: Boolean(upcoming) }),
    RB: useSos(sosParams("RB"), { enabled: Boolean(upcoming) }),
    WR: useSos(sosParams("WR"), { enabled: Boolean(upcoming) }),
    TE: useSos(sosParams("TE"), { enabled: Boolean(upcoming) }),
  };
  const sosData = Object.fromEntries(MATCHUP_POSITIONS.map((position) => [position, sosBoards[position].data]));
  const sosLoading = scoreboard.isLoading || MATCHUP_POSITIONS.some((position) => sosBoards[position].isLoading);

  // --- Watchlist. Rendered only once signed in *and* something is starred: an empty
  //     card here would be a permanent advert for a feature rather than a useful panel. ---
  const { isSignedIn } = useAuth();
  const { favorites } = useFavorites();
  const favoriteIds = favorites.map((favorite) => favorite.player.player_id).join(",");
  // `include_unqualified` keeps a starred player who has missed games on his own card.
  const watchlist = useIntelligence(
    useMemo(
      () => ({
        season, season_type: "REG", metric: pointsKey, scoring, league, order: "desc", limit: 6,
        include_unqualified: true, player_ids: favoriteIds, percentiles: MY_PLAYERS_PERCENTILES,
      }),
      [season, pointsKey, scoring, league, favoriteIds],
    ),
    { enabled: isSignedIn && favoriteIds.length > 0 },
  );

  // --- Trending: the week's best at each position and the biggest riser, as chips under the
  //     search and as what the empty search box suggests. ---
  const weekTop = useMemo(
    () => ["QB", "RB", "WR", "TE"].flatMap((position) =>
      (weekLeaders.data?.leaders?.[position] ?? []).slice(0, 3).map((row) => ({ ...row, position }))),
    [weekLeaders.data],
  );
  const risers = trending.data?.data ?? [];
  const trendingPlayers = useMemo(() => {
    const picks = [
      ...["QB", "RB", "WR", "TE"].map((position) => weekTop.find((row) => row.position === position)).filter(Boolean)
        .map((row) => asPerson(row, row.team)),
      ...risers.slice(0, 1).map((row) => asPerson(row)),
    ];
    return picks.filter((player, index) => picks.findIndex((other) => other.player_id === player.player_id) === index);
  }, [weekTop, risers]);

  // --- The four leader cards. Each fetches its own rows, for the tab it shows. ---
  const leaderProps = { season, scoring, league };
  const glanceCards = {
    fantasyLeaders: <FantasyLeadersCard {...leaderProps} pointsKey={pointsKey} ppgKey={ppgKey} />,
    receivingLeaders: <ReceivingLeadersCard {...leaderProps} />,
    rushingLeaders: <RushingLeadersCard {...leaderProps} />,
    teamLeaders: <TeamLeadersCard {...leaderProps} />,
  };

  const sections = {
    ticker: <ScoreMarquee scoreboard={scoreboard.data} isLoading={scoreboard.isLoading} />,
    search: <PlayerSearchHero trending={trendingPlayers} />,
    glance: (
      <section>
        <SectionHead title="Season leaders">
          <ScoringPill scoring={scoring} onChange={setScoring} />
        </SectionHead>
        <div className="grid gap-4 md:grid-cols-2 min-[1280px]:grid-cols-4">
          {HOME_LAYOUT.glance.map((key) => <div key={key} className="grid min-w-0">{glanceCards[key]}</div>)}
        </div>
      </section>
    ),
    myPlayers:
      isSignedIn && favorites.length > 0 ? (
        <MyPlayersCard season={season} count={favorites.length} result={watchlist.data}
          isLoading={watchlist.isLoading} isError={watchlist.isError} />
      ) : null,
    leaders: <WeekLeadersRail data={weekLeaders.data} teams={teams} isLoading={weekLeaders.isLoading} />,
    season: (
      <Band template="minmax(0,1fr) minmax(0,1.45fr)" columns={[
        [
          <HeadToHeadDuel key="h2h" caption={featuredPair ? FEATURED_MATCHUP.caption : String(SIGNALS_SEASON)} ids={pair}
            position={pairPosition} result={matchup.data} people={pairPeople} teams={teams} season={SIGNALS_SEASON}
            scoring={scoring} league={league} isLoading={!pairPosition || matchup.isLoading} isError={matchup.isError}
            onChange={(next) => setPairText(next.join(","))} />,
        ],
        [
          <FinishesTracker key="finishes" season={finishes.data?.season ?? season} scoring={scoring} position={finishPosition}
            onPositionChange={setFinishPosition} minGames={minFinishGames} result={finishes.data}
            isLoading={finishes.isLoading} isError={finishes.isError} />,
        ],
      ]} />
    ),
    preview: (
      <section>
        <Chapter title={upcoming?.label ? `${upcoming.label} preview` : "The week ahead"} sub={previewSub(upcoming?.games, teamsList.data)} />
        <Band template="1.5fr 1fr" columns={[
          [
            <MatchupsCard key="matchups" week={upcoming?.week} season={upcoming?.season} boards={sosData} logos={logos}
              isLoading={sosLoading} isError={MATCHUP_POSITIONS.every((position) => sosBoards[position].isError)} />,
          ],
          [<ShootoutLeaderboard key="meter" upcoming={upcoming} teams={teams} isLoading={scoreboard.isLoading} />],
        ]} />
      </section>
    ),
    explore: <ExploreTools />,
  };

  return (
    <MotionConfig reducedMotion="user">
      <div className="pb-6">
        {HOME_LAYOUT.sections.map((key) => (sections[key] ? <div key={key} className={SECTION_GAP[key] ?? ""}>{sections[key]}</div> : null))}
      </div>
    </MotionConfig>
  );
}
