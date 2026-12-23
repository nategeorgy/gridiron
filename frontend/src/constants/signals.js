// The hand-picked players on the Command Center (M10).
//
// ⚠️ **The player selection is hand-picked, not computed.** The M3 engine has
// positive-regression and sell-high indices, and a later pass will decide whether
// these cards should be driven by them or by something new — so the lists below are a
// deliberate placeholder with a known expiry, not a shortcut that got left in.
//
// Only the *selection* is hardcoded. Every number the cards show is fetched live in
// the reader's own scoring, so nothing here goes stale in the way a pasted stat line
// would; when the picks are replaced by a query, the cards do not change.
//
// **The cards read the season the picks were chosen from.** Every number is live, but
// pointing a 2025 pick at 2026 showed a Week 1 line beside a note about the previous
// season. The picks below are from 2026.
export const SIGNALS_SEASON = 2026;

/**
 * The head-to-head's opening pair. A reader can swap either player from the card, and
 * the pick rides in the URL (`?h2h=`), so this is only what the card shows first.
 *
 * `weeks` narrows the featured pair to the games they shared, percentile pools
 * included; a pair the reader picks gets the whole season again.
 */
export const FEATURED_MATCHUP = {
  players: ["00-0040124", "00-0036900"], // Tetairoa McMillan, Ja'Marr Chase
  caption: `${SIGNALS_SEASON} season`,
};

/**
 * The featured game (October 2026): a game just played, drawn as who got the ball and
 * every possession in the row under the Highlighted Viz. Game ids as /games names them.
 *
 * The pick only shows while its game is in the week the scoreboard calls last. Otherwise
 * the page takes the closest finish, so the week flipping before this is re-picked never
 * shows last week's game. (A `preview` pick drew the tale of the tape in the Week N
 * Preview until November 2026, when the Shootout Meter took its place.)
 */
export const FEATURED_GAMES = {
  recap: "2026_13_PHI_ARI", // Eagles 38 at Cardinals 39
};

/**
 * Highlighted Viz of the Week (October 2026): one Explore chart, large, at the top of the
 * page. `kind` names the chart so a later week can feature something other than a
 * passing network; today "network" is the only kind the card draws. As with the picks
 * above, only the selection is written here: every number in the headline is read live.
 */
export const HIGHLIGHTED_VIZ = {
  kind: "network",
  season: 2026,
  // One week. Leave `weeks` out to feature the season so far instead.
  weeks: "13",
  passerId: "00-0029604", // Kirk Cousins: 19 of his 39 targets to Justin Jefferson
  team: "MIN",
};

/**
 * Record Book entries: a week's standout line set against every season since 2009,
 * answered live by the Query Builder (`/explore/query`).
 *
 * - `leaders`: a seasons search cut at `lastWeek`, drawn as a ranked list (the query's
 *   `limit`) with the featured player's season highlighted. It ranks by fantasy points
 *   unless the entry names a `stat` (and its `format`).
 * - `count`: how many games since 2009 match `where`, and how many of them this season;
 *   `playerId`/`week` pick the featured game out of the same search for its line.
 *   `seasonCount: false` leaves the "this season" clause off.
 */
export const RECORD_BOOK = {
  season: 2026,
  week: 13,
  entries: [
    {
      // 1,377 yards, fourth through Week 13 since 2009 behind Tyreek Hill's 1,481 (2023),
      // Calvin Johnson's 1,428 (2012) and Hill's 1,379 (2022). CeeDee Lamb is sixth with 1,341.
      kind: "leaders",
      playerId: "00-0038543", // Jaxon Smith-Njigba
      title: "Most receiving yards by a receiver through Week 13",
      stat: "receiving_yards",
      format: 0,
      query: { grain: "seasons", positions: "WR", last_week: 13, where: "receiving_yards::", sort: "receiving_yards", order: "desc", limit: 6 },
    },
    {
      // 23 targets (12 catches, 172 yards) at Cleveland. Eight games since 2009 reach 23,
      // and two are Chase's: he had 23 against Pittsburgh in Week 7 of 2025. Brandon
      // Marshall's 28 (2009) is the most. Puka Nacua's 24 in Week 5 is the other this season.
      kind: "count",
      playerId: "00-0036900", // Ja'Marr Chase
      title: "23+ targets in a game",
      query: { grain: "games", positions: "RB,WR,TE", where: "targets:23:,receptions::,receiving_yards::", sort: "targets", order: "desc", limit: 50 },
      line: (row) => `${row.targets} targets, ${row.receptions} rec, ${row.receiving_yards} yds`,
    },
    {
      // 2 catches, 114 yards, 2 touchdowns against Philadelphia. The others are Pierre
      // Garcon (2011), Tavon Austin (2013) and Ted Ginn (2015).
      kind: "count",
      playerId: "00-0041070", // Reggie Virgil
      title: "110+ receiving yards and 2+ touchdowns on 2 or fewer catches",
      query: { grain: "games", positions: "RB,WR,TE", where: "receptions::2,receiving_yards:110:,receiving_tds:2:", sort: "receiving_yards", order: "desc", limit: 50 },
      line: (row) => `${row.receptions} rec, ${row.receiving_yards} yds, ${row.receiving_tds} TD`,
    },
  ],
};
