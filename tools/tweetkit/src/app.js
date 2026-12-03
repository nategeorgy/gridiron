// The review page: pickers, per-card controls, theme, export, the lightbox, and the solo
// mode render.mjs drives.

// Pools and defaults for the controls under a card.
const posOf = (pid) => DATA.players[pid]?.pos;
const playerName = (pid) => DATA.players[pid]?.name ?? pid;
const POS_OPTIONS = [["RB", "Running backs"], ["WR", "Receivers"], ["TE", "Tight ends"]];
const FINISH_OPTIONS = [["QB", "Quarterbacks"], ["RB", "Running backs"], ["WR", "Receivers"], ["TE", "Tight ends"]];
const teamPool = () => DATA.landscape.map((t) => ({ id: t.team, name: TEAMS[t.team]?.name || t.team }));
const rows = (list) => list.map((p) => ({ id: p.player_id, name: p.name, team: p.team_abbreviation ?? p.team }));
const CAP_OPTIONS = [["25", "Top 25 in points"], ["50", "Top 50 in points"], ["100", "Top 100 in points"], ["all", "Every qualified player"]];
/** One card per position for the app's Scatter page charts. */
const scatterCard = (pos, id) => ({
  id, name: `${pos} scatter plots`, fn: (_, opts) => cardScatter(pos, opts), wide: true, isNew: true,
  note: `Every ${pos} chart on the site's Scatter page, for any timeframe. Hover a dot to see who it is; click it to add or remove his face.`,
  controls: [
    { key: "chart", type: "select", label: "Chart", options: SCATTERS[pos].map((s) => [s.id, s.label]), defaults: () => SCATTERS[pos][0].id },
    tfControl(),
    { key: "cap", type: "select", label: "Players", options: CAP_OPTIONS, defaults: () => "50" },
    { key: "hl", type: "highlight", label: "Faces", pool: (_, o) => rows(scatterRows(pos, scatterPreset(pos, o.chart), o.cap, o.tf)), defaults: (_, o) => defaultScatterFaces(pos, o) },
  ],
});
const rivalControl = { key: "vs", type: "player", label: "Against", pool: (pid) => Object.values(DATA.players).filter((o) => o.pos === posOf(pid) && o.id !== pid).sort((a, b) => b.season.fantasy_points - a.season.fantasy_points), defaults: (pid) => defaultRival(pid) };
const gamePlayers = (g) => [...g.players].sort((a, b) => b.fantasy_points - a.fantasy_points).map((p) => ({ id: p.player_id, name: p.name, team: p.team }));
// B11 to B13 share these: who makes the grid, and whose faces are drawn.
const ENV_CONTROLS = [
  { key: "minPpg", type: "select", label: "Min PPG", options: ENV_MIN_PPG.map((m) => [String(m), m ? `${m}+` : "Any"]), defaults: () => "4" },
  { key: "minGames", type: "select", label: "Min games", options: ENV_MIN_GAMES.map((m) => [String(m), `${m}+`]), defaults: () => "2" },
  { key: "hl", type: "highlight", label: "Faces", pool: (pv, o) => envPoint(pv, o).map((p) => ({ id: p.player_id, name: p.name, team: p.team })), defaults: (pv, o) => defaultEnvFaces(pv, o) },
];
const COUNT = (list, fallback) => ({ key: "n", type: "select", label: "Players", options: list.map((n) => [String(n), `Top ${n}`]), defaults: () => String(fallback) });

const GROUPS = {
  recap: [
    { id: "A1", name: "Final", fn: cardFinal, pick: true, note: "Score, line, win probability and each team's top three scorers. The one to post after every game." },
    { id: "A2", name: "Fantasy box score", fn: cardBox, note: "Everyone who touched the ball: points against his average coming in, and the week's finish." },
    { id: "A3", name: "Win probability", fn: cardWp, wide: true, note: "The game's swings, numbered and described. For close or wild games." },
    { id: "A4", name: "Who got the ball", fn: cardTouches, wide: true, pick: true, note: "Every target and carry on the game clock. Shows a backfield split or a receiver taking over." },
    { id: "A5", name: "Team stats", fn: cardTeamStats, pick: true, note: "The team box with each number ranked against the week, and EPA per play by quarter." },
    { id: "A6", name: "Drive chart", fn: cardDrives, isNew: true, note: "Every possession from where it started toward the end zone, with how it ended." },
    { id: "A7", name: "Points against expected", fn: cardGameExpected, wide: true, isNew: true, note: "Every player in the game: what he scored against what his work was worth.",
      controls: [{ key: "hl", type: "highlight", label: "Faces", pool: (g) => rows(g.players.map((p) => ({ ...p, team_abbreviation: p.team }))), defaults: (g) => defaultGameExpected(g) }] },
    { id: "A8", name: "Score and scoring plays", fn: cardScoreFlow, wide: true, isNew: true, nfl: true, note: "Each team's score through the game as a step line, and every scoring play, numbered." },
    { id: "A9", name: "Box score", fn: cardBoxNfl, isNew: true, nfl: true, note: "Passing, rushing and receiving lines for both teams, with yards, first downs, third downs and possession under them." },
    { id: "A10", name: "Passing networks", fn: cardGameNetworks, wide: true, isNew: true, nfl: true, note: "Where each quarterback went with the ball: every receiver's share, depth and side of the field, coloured by EPA per target." },
    { id: "A11", name: "Passing charts", fn: cardGameThrows, wide: true, isNew: true, nfl: true, note: "Every targeted pass from both quarterbacks by depth and side: completions, incompletions, touchdowns and picks." },
    { id: "A12", name: "Standout", fn: cardStandout, wide: true, isNew: true, nfl: true, note: "One player's game: his line, then every touch on the game clock (a quarterback's throws on the field).",
      controls: [{ key: "who", type: "player", label: "Player", pool: (g) => gamePlayers(g), defaults: (g) => defaultStandout(g) }] },
    { id: "A13", name: "Every touchdown", fn: cardTdGame, wide: true, isNew: true, note: "Each touchdown as an arc from the yard line the play started on into the end zone, passes above the line and runs below, in team colours, with the scorer's face and every touchdown in order." },
  ],
  preview: [
    { id: "B1", name: "Matchup", fn: cardMatchup, note: "Line, implied totals, each team's last five, and both offenses' matchups at every position (reworked Oct 28)." },
    { id: "B2", name: "Fantasy matchup", fn: cardPreviewFantasy, pick: true, note: "Each skill player's PPG, expected PPG, weekly finishes and matchup grade." },
    { id: "B3", name: "Tale of the tape", fn: cardTape, wide: true, pick: true, nfl: true, note: "Offense against offense on the left, defense against defense on the right, rank against rank (reworked Oct 28)." },
    { id: "B4", name: "Usage by week", fn: cardPreviewUsage, wide: true, pick: true, note: "Target and carry share every week for each team's main pieces, with snap share under each." },
    { id: "B6", name: "EPA by game", fn: cardTrend, wide: true, isNew: true, note: "Both offenses and both defenses game by game this season, against the league's middle half." },
    { id: "B7", name: "Quarterback matchup", fn: cardQbMatchup, isNew: true, nfl: true, note: "Two quarterbacks side by side in real stats: the box score with ranks, then percentiles among quarterbacks. Opens on this game's starters; pick any two.",
      controls: [
        { key: "qb1", type: "player", label: "Quarterback", pool: () => qbPool(), defaults: (pv) => pvQbs(pv)[0] },
        { key: "qb2", type: "player", label: "Against", pool: () => qbPool(), defaults: (pv) => pvQbs(pv)[1] },
      ] },
    { id: "B8", name: "How they play", fn: cardStyle, wide: true, isNew: true, nfl: true, note: "Tendencies, not grades: pass rate, pace, motion and play action on offense; blitz, rushers and stacked boxes on defense." },
    { id: "B9", name: "Player matchup", fn: cardPlayerMatchup, isNew: true, note: "One player's spot: where the defense ranks in points allowed to his position, what it allows stat by stat, and every game against it.",
      controls: [{ key: "who", type: "player", label: "Player", pool: (pv) => previewPlayers(pv).map((p) => ({ id: p.player_id, name: p.name, team: p.team })), defaults: (pv) => defaultMatchupPlayer(pv) }] },
    { id: "B10", name: "Team matchup", fn: cardTeamMatchup, isNew: true, note: "One offense against the other defense: unit against unit with the edge, the matchup at every position, and each key player's spot. Key players default to the top six by PPG who played the latest game (or have 4+ games); add or remove up to eight.",
      controls: [
        { key: "side", type: "select", label: "Offense", options: (pv) => [["away", `${pv.header.away.abbreviation} offense`], ["home", `${pv.header.home.abbreviation} offense`]],
          defaults: (pv) => ((pv.header.home_implied ?? 0) > (pv.header.away_implied ?? 0) ? "home" : "away"), resets: ["who"] },
        { key: "who", type: "highlight", label: "Key players", pool: (pv, o) => (pv.players[matchupSide(pv, o.side)] || []).map((p) => ({ id: p.player_id, name: p.name, team: p.team })),
          defaults: (pv, o) => keyPlayers(pv, matchupSide(pv, o.side)).slice(0, 6).map((p) => p.player_id) },
      ] },
    { id: "B11", name: "Game environment", fn: cardGameEnvironment, wide: true, isNew: true, note: "The whole game ranked against the week's others (total, pace, pass rate, both defenses), then every player on both teams by his points and his matchup. Min PPG and Min games set who makes the grid; click a dot to add or remove a face.",
      controls: ENV_CONTROLS },
    { id: "B12", name: "Game environment, wide chart", fn: cardGameEnvironmentStrip, wide: true, isNew: true, note: "B11 with the game's ranks in one strip under the title, so the chart runs the full width.",
      controls: ENV_CONTROLS },
    { id: "B13", name: "Game environment, chart only", fn: cardGameEnvironmentChart, wide: true, isNew: true, note: "B11's chart on its own: every player on both teams by his points and his matchup.",
      controls: ENV_CONTROLS },
  ],
  weekly: [
    { id: "C1", name: "Team landscape", fn: cardLandscape, wide: true, pick: true, note: "Offense against defense EPA for all 32 teams. Hover a logo for the numbers; click it to highlight that team and fade the rest.",
      controls: [{ key: "hl", type: "highlight", label: "Highlight", pool: teamPool, defaults: () => [] }] },
    { id: "C2", name: "Implied team totals", fn: cardImplied, note: "Every offense on the slate ranked by its implied total. Thursday, once lines settle." },
    { id: "C3", name: "Matchups by position", fn: cardMatchupMap, pick: true, note: "Points each opponent allows to QB, RB, WR and TE, for every offense on the slate." },
    { id: "C4", name: "Top scorers", fn: cardWeekTop, pick: true, note: "The week's top ten at each position. Monday night or Tuesday morning." },
    { id: "C5", name: "Usage risers and fallers", fn: cardRisers, pick: true, note: "Biggest moves in expected points per game, last three weeks against the three before. Full games only." },
    { id: "C6", name: "Running back workload", fn: cardBackfield, wide: true, pick: true, note: "Carry share against target share for every back.",
      controls: [{ key: "hl", type: "highlight", label: "Faces", pool: () => rows(DATA.rb_work), defaults: () => defaultBackfield() }] },
    { id: "C7", name: "Who is earning targets", fn: cardRoutes, wide: true, isNew: true, note: "Route participation against targets per route run for every receiver with 50+ routes.",
      controls: [{ key: "hl", type: "highlight", label: "Faces", pool: () => rows(DATA.routes_pool), defaults: () => defaultRoutes() }] },
    { id: "C8", name: "Points against expected", fn: cardExpected, wide: true, isNew: true, note: "Points per game against expected points per game, by position. Above the line is running hot.",
      controls: [
        { key: "pos", type: "select", label: "Position", options: POS_OPTIONS, defaults: () => "WR", resets: ["hl"] },
        { key: "hl", type: "highlight", label: "Faces", pool: (_, o) => rows(DATA.xva_pool[o.pos]), defaults: (_, o) => defaultExpected(o.pos) },
      ] },
    { id: "C9", name: "Weekly finishes", fn: cardFinishes, isNew: true, note: "A position's top scorers and where each finished every week, in starting-lineup colours.",
      controls: [{ key: "pos", type: "select", label: "Position", options: FINISH_OPTIONS, defaults: () => "WR" }] },
    scatterCard("QB", "C10"), scatterCard("RB", "C11"), scatterCard("WR", "C12"), scatterCard("TE", "C13"),
    { id: "C14", name: "Every touchdown, the week", fn: cardTdWeek, wide: true, isNew: true, note: "All of the week's offensive touchdowns on one field, each from where the play started. Faces on everything from 30 yards out; the count from inside the 10 beside it." },
    { id: "C15", name: "Start map", fn: cardStartMap, wide: true, isNew: true, note: "Next week: each player's season PPG against what his opponent allows to the position. Top right is the place to be. Green rings are top-8 matchups, red bottom-8. A player who sat out the latest game is left off.",
      controls: [
        { key: "pos", type: "select", label: "Position", options: FINISH_OPTIONS, defaults: () => "WR", resets: ["hl"] },
        { key: "hl", type: "highlight", label: "Faces", pool: (_, o) => startRows(o.pos).rows.map((r) => ({ id: r.id, name: r.name, team: r.team })), defaults: (_, o) => defaultStartFaces(o.pos) },
      ] },
    { id: "C16", name: "Rank race", fn: cardRankRace, wide: true, isNew: true, note: "The position's leaders and where each ranked in season points after every week. Highlight any of them in colour, and spotlight one to fade the rest; the title follows the spotlight. Click a dot to highlight that player.",
      controls: [
        { key: "pos", type: "select", label: "Position", options: FINISH_OPTIONS, defaults: () => "WR", resets: ["hl", "spot"] },
        COUNT([10, 12, 15], 12),
        { key: "hl", type: "highlight", label: "Highlight", pool: (_, o) => raceRows(o).map((r) => ({ id: r.id, name: r.n, team: r.t })), defaults: (_, o) => defaultRaceHl(o) },
        { key: "spot", type: "player", label: "Spotlight", pool: (_, o) => [{ id: "", name: "No spotlight", team: "" }, ...raceRows(o).map((r) => ({ id: r.id, name: r.n, team: r.t }))], defaults: () => "" },
      ] },
    { id: "C17", name: "Shootout meter", fn: cardShootout, wide: true, isNew: true, note: "Next week's slate on one scale: each game a line between its two teams' implied totals, sorted by the total, with the five best spots and who plays in them. The home page's Shootout Meter." },
    { id: "C18", name: "Every game's win probability", fn: cardWpAll, wide: true, isNew: true, nfl: true, note: "Every game of the week as the winner's chance of winning, kickoff to final, in grey. Pick teams to colour their game from their side; click a line to add or remove its winner. Opens on the three closest calls.",
      controls: [{ key: "hl", type: "highlight", label: "Teams", pool: () => wpTeamPool(), defaults: () => defaultWpTeams() }] },
  ],
  player: [
    { id: "D1", name: "Player profile", fn: cardProfile, pick: true, note: "Stat tiles grouped by phase, percentiles among his position, every week's finish." },
    { id: "D6", name: "Head to head", fn: cardH2H, isNew: true, note: "Two players at one position, side by side: the same numbers and percentiles, the better one bold.", controls: [rivalControl] },
    { id: "D8", name: "Player card, real stats", fn: cardProfileNfl, isNew: true, nfl: true, note: "D1 with no fantasy points: the box score with ranks, percentiles in real-life stats, and yards game by game." },
    { id: "D9", name: "Head to head, real stats", fn: cardH2HNfl, isNew: true, nfl: true, note: "D6 with no fantasy points: the box score and real-life percentiles side by side, the better one bold.", controls: [rivalControl] },
    { id: "D10", name: "Game by game", fn: cardGameLogNfl, wide: true, isNew: true, nfl: true, note: "Yards every game with touchdowns, the opponent and the result, and his season line with ranks." },
    { id: "D2", name: "Week by week", fn: cardGameLog, wide: true, note: "Each week's points against expected points, with the finish and his usage." },
    { id: "D3", name: "Usage by week", fn: cardUsage, wide: true, pick: true, note: "Snap, route, target and air yards share (carry share for backs, volume for quarterbacks)." },
    { id: "D7", name: "Where the points come from", fn: cardSources, wide: true, isNew: true, note: "Each week's points split into yards, catches and touchdowns, with the season's split beside it." },
    { id: "D5", name: "Every target", fn: cardTargets, note: "Each target by depth and side. Quarterbacks get every throw, backs get every carry by gap." },
    // From the site's player page (November 2026), tab by tab.
    { id: "D11", name: "Percentile profile", fn: cardPercentileProfile, isNew: true, note: "Dashboard: the role, the percentile radar and the player card's percentile list side by side." },
    { id: "D12", name: "Game chart", fn: cardGameChart, wide: true, isNew: true, note: "Dashboard: every game hanging from the WR24 line (RB18, TE12, QB12, or the position average), with the season to date as a line.",
      controls: [statControl, { key: "line", type: "select", label: "Line", options: [["std", "Season to date"], ["l3", "Last 3 games"]], defaults: () => "std" }] },
    { id: "D13", name: "Next game", fn: cardNextGame, wide: true, isNew: true, note: "Dashboard: the next game and its line, then what that defense has allowed to the position in every game, with the offense's main players marked." },
    { id: "D14", name: "Usage by week, ranked", fn: cardUsageGrid, wide: true, isNew: true, note: "Opportunity: snap, route, target and air-yard shares each week, shaded by the rank among the position that week." },
    { id: "D15", name: "Every week, ranked", fn: cardRankedGrid, wide: true, isNew: true, note: "Stats: each game's points and box score, with the rank among the position that week under every number." },
    { id: "D16", name: "Running by lane", fn: cardRunFan, wide: true, isNew: true, note: "Opportunity (backs and quarterbacks): the run fan through the line, how runs end against every back, and every carry by yards gained." },
    { id: "D17", name: "By quarterback", fn: cardByQuarterback, wide: true, isNew: true, note: "Opportunity (receivers and backs): points, target share, YPRR, TPRR and EPA per target in each quarterback's starts, by season.",
      controls: [{ key: "scope", type: "select", label: "Seasons", options: () => [["three", `${DATA.season - 2} to ${DATA.season}`], ["one", String(DATA.season)]], defaults: () => "three" }] },
    { id: "D18", name: "By situation", fn: cardSituations, isNew: true, note: "Splits: points per target (touch, play) by down and distance, score, field position, play type and formation." },
    { id: "D19", name: "Game splits", fn: cardGameSplits, wide: true, isNew: true, note: "Splits: points per game at home and away, favoured or not, by implied total, roof, division and quarterback." },
    { id: "D20", name: "Career arc", fn: cardCareerArc, wide: true, isNew: true, note: "Career: every career game as a dot, a column per season, with the median game, the middle half and that season's WR24 line.",
      controls: [statControl] },
    { id: "D21", name: "Career profile", fn: cardCareerProfile, wide: true, isNew: true, note: "Career: the radar's stats every season, one small chart each, dots coloured by that season's percentile." },
    { id: "D22", name: "This season against last", fn: cardVsLastSeason, wide: true, isNew: true, note: "Career: both seasons on one radar, and each stat as an arrow from last season's percentile to this one's." },
    { id: "D23", name: "Compare lines", fn: cardCompareLines, wide: true, isNew: true, note: "Compare: two players on one stat, the season to date week by week or season by season.",
      controls: [rivalControl, statControl, { key: "range", type: "select", label: "Range", options: [["season", "This season"], ["career", "By season"]], defaults: () => "season" }] },
    { id: "D24", name: "Most similar", fn: cardMostSimilar, wide: true, isNew: true, note: "Compare: every qualified player at the position by how close the percentiles are, the five closest as faces, and their percentiles beside the player's." },
    // Pizza charts (November 2026).
    { id: "D25", name: "Pizza profile", fn: cardPizza, isNew: true, note: "The radar's stats as a pizza: one slice per stat grouped by category, its length the percentile, the percentile on a badge at its end and the number beside each label." },
    { id: "D26", name: "Back to back", fn: cardPizzaPair, isNew: true, note: "Two players at one position as half pizzas back to back: the same stats mirrored, percentiles on the slices, each number in that player's colour.", controls: [rivalControl] },
    // Up to three players at one position (November 2026): Player Comparison's three profile cards.
    { id: "D27", name: "Percentile pizzas", fn: cardTrioPizzas, wide: true, isNew: true, note: "One to three players at one position as D25's pizzas side by side, each headshot in the middle. Set a player to None to drop it.", controls: TRIO_CONTROLS },
    { id: "D28", name: "Percentile radar", fn: cardTrioRadar, wide: true, isNew: true, note: "One to three players on one radar, every number under each label in its player's colour, and how many stats each has the best percentile on.", controls: TRIO_CONTROLS },
    { id: "D29", name: "Percentile strips", fn: cardTrioStrips, isNew: true, note: "One to three players with each radar stat as a track from 0 to 100, every face at its percentile and the numbers at the end, the best bold.", controls: TRIO_CONTROLS },
  ],
  team: [
    { id: "E1", name: "Team profile", fn: cardTeamProfile, isNew: true, note: "Scoring, EPA, offense against defense, how they play and fantasy points by position, all ranked." },
    { id: "E2", name: "Opportunity by team", fn: cardTeamShare, wide: true, isNew: true, note: "Each week's share of the targets and carries, by player." },
    { id: "E3", name: "EPA game by game", fn: cardTeamTrend, wide: true, isNew: true, note: "Offense and defense EPA per play in every game, with the result." },
    { id: "E4", name: "Red zone pecking order", fn: cardTeamRedZone, wide: true, isNew: true, note: "Who gets the targets and carries inside the 20, and each player's share." },
    { id: "E5", name: "Every touchdown, the season", fn: cardTdTeam, wide: true, isNew: true, note: "Every offensive touchdown the team has scored this season, each from where the play started, coloured by who scored it (the top five; the rest in grey)." },
  ],
  league: [
    { id: "F1", name: "Passing network", fn: cardNetwork, wide: true, isNew: true, nfl: true, note: "The Explore tab's passing network for any quarterback, timeframe and situation. Hover a face for his numbers.",
      controls: [
        { key: "qb", type: "player", label: "Quarterback", pool: () => networkPassers(), defaults: () => networkPassers()[0].id },
        tfControl(),
        { key: "sit", type: "select", label: "Situation", options: SITUATION_OPTIONS, defaults: () => "all" },
        { key: "top", type: "select", label: "Receivers", options: [["6", "Top 6"], ["8", "Top 8"], ["10", "Top 10"]], defaults: () => "8" },
      ] },
    { id: "F2", name: "Target analysis", fn: cardTargetAnalysis, isNew: true, nfl: true, note: "The Explore tab's target analysis: where each player is targeted (depth mix) or his air-yard curve, against the position average.",
      controls: [
        { key: "grp", type: "select", label: "Position", options: TA_GROUPS, defaults: () => "WR" },
        tfControl(),
        { key: "min", type: "select", label: "Min targets", options: TA_MINIMUMS.map((m) => [String(m), `${m}+`]), defaults: (_, o) => taDefaultMin(o) },
        { key: "sort", type: "select", label: "Sort", options: Object.entries(TA_SORTS).map(([k, [label]]) => [k, label[0].toUpperCase() + label.slice(1)]), defaults: () => "adot" },
        { key: "view", type: "select", label: "View", options: [["bars", "Depth mix"], ["ridge", "Air-yard distribution"]], defaults: () => "bars" },
        COUNT([15, 20, 25], 20),
      ] },
    { id: "F3", name: "League leaders", fn: cardLeaders, isNew: true, nfl: true, note: "The top players in any box-score stat, for any timeframe and position, as a total or per game.",
      controls: [
        { key: "stat", type: "select", label: "Stat", options: LEADER_OPTIONS, defaults: () => "rec_yds" },
        { key: "pos", type: "select", label: "Position", options: POS_FILTER, defaults: () => "all" },
        tfControl(),
        { key: "per", type: "select", label: "Measure", options: [["total", "Total"], ["game", "Per game"]], defaults: () => "total" },
        COUNT([10, 15, 20], 15),
      ] },
    { id: "F4", name: "The race", fn: cardRace, wide: true, isNew: true, nfl: true, note: "Season totals after every week for the leaders in a stat: who is pulling away and who is closing.",
      controls: [
        { key: "stat", type: "select", label: "Stat", options: LEADER_OPTIONS.filter(([k]) => !LEADER_STATS[k].rate), defaults: () => "rec_yds" },
        { key: "pos", type: "select", label: "Position", options: POS_FILTER, defaults: () => "all" },
        COUNT([5, 8, 10], 8),
      ] },
    { id: "F5", name: "Team rankings", fn: cardTeamRankings, isNew: true, nfl: true, note: "All 32 teams in any team stat, best to worst, for any timeframe.",
      controls: [{ key: "m", type: "select", label: "Stat", options: TEAM_RANKINGS.map(([id, , , label]) => [id, label]), defaults: () => "epa-o" }, tfControl()] },
    { id: "F6", name: "Team scatter plots", fn: cardTeamScatter, wide: true, isNew: true, nfl: true, note: "Six team questions as logo scatters, for any timeframe. Hover a logo for the numbers; click it to highlight that team and fade the rest.",
      controls: [
        { key: "chart", type: "select", label: "Chart", options: TEAM_SCATTERS.map((c) => [c.id, c.label]), defaults: () => TEAM_SCATTERS[0].id },
        tfControl(),
        { key: "hl", type: "highlight", label: "Highlight", pool: teamPool, defaults: () => [] },
      ] },
    { id: "F7", name: "Target share ring", fn: cardShareRing, wide: true, isNew: true, nfl: true, note: "A quarterback's targets as a ring split by receiver, coloured by position, with each receiver's share, yards, touchdowns and EPA per target beside it.",
      controls: [
        { key: "qb", type: "player", label: "Quarterback", pool: () => networkPassers(), defaults: () => networkPassers()[0].id },
        tfControl(),
        { key: "top", type: "select", label: "Receivers", options: [["5", "Top 5"], ["6", "Top 6"], ["7", "Top 7"], ["8", "Top 8"]], defaults: () => "7" },
      ] },
    { id: "F8", name: "Lineup cards", fn: cardLineupCards, wide: true, isNew: true, nfl: true, note: "The quarterback and his top pass catchers as cards in the team's colours: share, line, EPA per target and a heat grid of where each is targeted.",
      controls: [
        { key: "qb", type: "player", label: "Quarterback", pool: () => networkPassers(), defaults: () => networkPassers()[0].id },
        tfControl(),
        { key: "top", type: "select", label: "Pass catchers", options: [["3", "Top 3"], ["4", "Top 4"], ["5", "Top 5"], ["6", "Top 6"], ["7", "Top 7"]], defaults: () => "6" },
      ] },
    { id: "F9", name: "Player swarm", fn: cardSwarm, wide: (o) => o.size === "wide", isNew: true, note: "The Explore tab's Swarm for any stat at any position: everyone as a dot at the height of his number on the percentile gradient. Name as many players as you like: click a dot, or pick who it starts with.",
      controls: [
        { key: "pos", type: "select", label: "Position", options: FINISH_OPTIONS, defaults: () => "WR", resets: ["hl"] },
        { key: "stat", type: "select", label: "Stat", options: (_, o) => swarmOptions(o), defaults: () => "fantasy_ppg" },
        tfControl(),
        { key: "who", type: "select", label: "Players", options: [["qualified", "Qualified only"], ["all", "Everyone"]], defaults: () => "qualified" },
        { key: "marks", type: "select", label: "Marks", options: [["dots", "Dots"], ["heads", "Headshots"]], defaults: () => "dots" },
        { key: "size", type: "select", label: "Size", options: [["tall", "Portrait"], ["wide", "Wide"]], defaults: () => "tall" },
        { key: "start", type: "select", label: "Start with", options: SWARM_STARTS, defaults: () => "points5", resets: ["hl"] },
        { key: "hl", type: "highlight", label: "Highlighted", pool: (_, o) => swarmPoints(o), defaults: (_, o) => defaultSwarmFaces(o) },
      ] },
    { id: "F10", name: "Player scatter", fn: cardPlayerScatter, wide: (o) => o.size !== "square", isNew: true, note: "The Explore tab's Scatter: everyone at a position between two stats, dots in team colours, the medians dashed and the named players as faces with both numbers. Start from one of the site's charts or pick any two stats. Click a dot to name him.",
      controls: [
        { key: "pos", type: "select", label: "Position", options: FINISH_OPTIONS, defaults: () => "WR", resets: ["chart", "x", "y", "hl"] },
        { key: "chart", type: "select", label: "Chart", options: (_, o) => playerScatterCharts(o).map((chart) => [chart.id, chart.label]), defaults: (_, o) => playerScatterCharts(o)[0].id, resets: ["x", "y", "hl"] },
        { key: "x", type: "select", label: "Across", options: (_, o) => playerScatterStatOptions(o), defaults: (_, o) => playerScatterChart(o).x, resets: ["hl"] },
        { key: "y", type: "select", label: "Up", options: (_, o) => playerScatterStatOptions(o), defaults: (_, o) => playerScatterChart(o).y, resets: ["hl"] },
        tfControl(),
        { key: "who", type: "select", label: "Players", options: [["qualified", "Qualified only"], ["all", "Everyone"]], defaults: () => "qualified" },
        { key: "marks", type: "select", label: "Marks", options: [["dots", "Dots"], ["heads", "Headshots"]], defaults: () => "dots" },
        { key: "size", type: "select", label: "Size", options: [["wide", "Wide"], ["square", "Square"]], defaults: () => "wide" },
        { key: "start", type: "select", label: "Start with", options: PLAYER_SCATTER_STARTS, defaults: () => "points5", resets: ["hl"] },
        { key: "hl", type: "highlight", label: "Highlighted", pool: (_, o) => playerScatterPoints(o), defaults: (_, o) => defaultPlayerScatterFaces(o) },
      ] },
  ],
};
const NOTES = {
  recap: "<b>My picks:</b> A1 after every game you post about. A4 when the story is who got the work. A7 when someone ran hot or cold against his usage.",
};

// Open on the newest week's highest-scoring game (Thursday's, once it is played), the
// preview with the highest total, and the team with the best point margin.
const topIndex = (list, value) => list.reduce((best, item, i) => (value(item) > value(list[best]) ? i : best), 0);
const newestRecapWeek = Math.max(...DATA.recaps.map((g) => g.week));
const state = {
  recap: topIndex(DATA.recaps, (g) => (g.week === newestRecapWeek ? 1000 : 0) + (g.header.away.score ?? 0) + (g.header.home.score ?? 0)),
  preview: topIndex(DATA.previews, (g) => g.header.total_line ?? 0),
  player: null,
  team: Object.values(DATA.teams_cards).sort((a, b) => (b.stats.pdiff?.o?.[0] ?? 0) - (a.stats.pdiff?.o?.[0] ?? 0))[0]?.team,
  opts: {},
};
/** A player by id or by name (any case), for ?player= in solo mode. */
function findPlayer(key) {
  if (!key) return null;
  if (DATA.players[key]) return key;
  const want = key.toLowerCase().replace(/[^a-z]/g, "");
  return Object.values(DATA.players).find((p) => p.name.toLowerCase().replace(/[^a-z]/g, "") === want)?.id ?? null;
}

// ------------------------------------------------------------- card controls
const argKey = (arg) => (arg == null ? "-" : typeof arg === "string" ? arg : arg.id);
/** A card's options for this game, player or team: what was picked, else the defaults. */
function optsFor(card, arg) {
  const saved = state.opts[`${card.id}|${argKey(arg)}`] || {};
  const out = {};
  for (const c of card.controls || []) out[c.key] = saved[c.key] !== undefined ? saved[c.key] : c.defaults(arg, out);
  return out;
}
function setOpt(card, arg, key, value) {
  const k = `${card.id}|${argKey(arg)}`;
  const saved = { ...(state.opts[k] || {}), [key]: value };
  for (const reset of card.controls.find((c) => c.key === key)?.resets || []) delete saved[reset];
  state.opts[k] = saved;
}
function controlsHtml(card, arg, opts) {
  return (card.controls || []).map((c) => {
    if (c.type === "select") {
      const options = typeof c.options === "function" ? c.options(arg, opts) : c.options;
      const item = ([v, label]) => `<option value="${v}"${opts[c.key] === v ? " selected" : ""}>${label}</option>`;
      // A third entry on an option is the heading it sits under (the swarm's stats).
      const heads = [...new Set(options.map((o) => o[2]))];
      const body = heads.length > 1 || heads[0] ? heads.map((head) => `<optgroup label="${esc(head)}">${options.filter((o) => o[2] === head).map(item).join("")}</optgroup>`).join("") : options.map(item).join("");
      return `<label class="ctrl"><span>${c.label}</span><select data-key="${c.key}">${body}</select></label>`;
    }
    if (c.type === "player") {
      return `<label class="ctrl"><span>${c.label}</span><select data-key="${c.key}">${c.pool(arg, opts).map((p) => `<option value="${p.id}"${opts[c.key] === p.id ? " selected" : ""}>${esc(p.name)}${p.team ? ` (${p.team})` : ""}</option>`).join("")}</select></label>`;
    }
    const pool = c.pool(arg, opts);
    const named = Object.fromEntries(pool.map((p) => [p.id, p]));
    const listId = `dl-${card.id}`;
    const chips = (opts[c.key] || []).filter((id) => named[id]).map((id) => `<span class="hchip">${esc(named[id].name)}<button type="button" data-remove="${esc(id)}" aria-label="Remove ${esc(named[id].name)}">×</button></span>`).join("");
    return `<div class="ctrl hl"><span>${c.label}</span><div class="chips">${chips || '<span class="none">None</span>'}</div>
      <input type="text" list="${listId}" data-add="${c.key}" placeholder="Add a name" aria-label="Add to ${c.label.toLowerCase()}">
      <datalist id="${listId}">${pool.filter((p) => !(opts[c.key] || []).includes(p.id)).map((p) => `<option value="${esc(p.name)}${p.team ? ` (${p.team})` : ""}"></option>`).join("")}</datalist>
      <button type="button" class="link" data-reset="${c.key}">Reset</button><button type="button" class="link" data-clear="${c.key}">Clear</button></div>`;
  }).join("");
}

// --------------------------------------------------------------------- render
const GROUP_ARG = { recap: () => DATA.recaps[state.recap], preview: () => DATA.previews[state.preview], weekly: () => null, player: () => state.player, team: () => state.team, league: () => null };
const GRID = { recap: "recap-grid", preview: "preview-grid", weekly: "weekly-grid", player: "player-grid", team: "team-grid", league: "league-grid" };
function drawCard(card, arg) {
  try { return card.fn(arg, optsFor(card, arg)); } catch (error) {
    console.error(card.id, error);
    return `<div style="padding:40px;color:var(--neg)">${card.id} failed: ${esc(error.message)}</div>`;
  }
}
function figure(card, arg) {
  const svg = drawCard(card, arg);
  const [w, h] = (svg.match(/viewBox="0 0 (\d+) (\d+)"/) || []).slice(1);
  const ctrls = card.controls ? `<div class="controls-row">${controlsHtml(card, arg, optsFor(card, arg))}</div>` : "";
  const wide = typeof card.wide === "function" ? card.wide(optsFor(card, arg)) : card.wide;
  return `<figure class="${wide ? "wide" : ""}" data-card="${card.id}"><div class="shot">${svg}</div>${ctrls}
    <figcaption><b>${card.id} · ${card.name}</b><span class="size">${w} × ${h}</span>${card.pick ? '<span class="badge">Pick</span>' : ""}${card.isNew ? '<span class="badge new">New</span>' : ""}${card.nfl ? '<span class="badge nfl">No fantasy</span>' : ""}
    <span class="actions"><button type="button" class="act" data-save>Save PNG</button><button type="button" class="act" data-copy>Copy image</button></span>
    <span class="note">${card.note}</span></figcaption></figure>`;
}
function renderGroup(group) {
  const arg = GROUP_ARG[group]();
  let html = GROUPS[group].map((card) => figure(card, arg)).join("");
  if (NOTES[group]) html += `<figure><div class="callout">${NOTES[group]}</div></figure>`;
  document.getElementById(GRID[group]).innerHTML = html;
}
function rerenderCard(group, card) {
  const el = document.querySelector(`figure[data-card="${card.id}"]`);
  if (el) el.outerHTML = figure(card, GROUP_ARG[group]());
}
function renderAll() {
  for (const group of Object.keys(GROUPS)) renderGroup(group);
  syncPlayerPickers();
}
function syncPlayerPickers() {
  for (const b of document.querySelectorAll("#quick button")) b.setAttribute("aria-pressed", String(b.dataset.pid === state.player));
  document.getElementById("player-pick").value = state.player;
  document.getElementById("team-pick").value = state.team;
}

// ---------------------------------------------------------------- export
// A card is an SVG drawn with CSS variables and the page's web fonts. Drawn as an image,
// it sees neither, so the export copies it, writes every colour out as a plain value,
// embeds the two fonts, and rasterises it at twice its size.
const probe = document.createElement("span");
probe.style.cssText = "position:absolute;left:-9999px;top:0";
const paintCache = new Map();
function plainColor(value) {
  const key = `${theme()}|${value}`;
  if (!paintCache.has(key)) {
    if (!probe.isConnected) document.body.appendChild(probe);
    probe.style.color = "";
    probe.style.color = value;
    let out = getComputedStyle(probe).color;
    const m = out.match(/^color\(srgb ([\d.e-]+) ([\d.e-]+) ([\d.e-]+)(?: \/ ([\d.e-]+))?\)$/);
    if (m) out = `rgba(${Math.round(m[1] * 255)}, ${Math.round(m[2] * 255)}, ${Math.round(m[3] * 255)}, ${m[4] ?? 1})`;
    paintCache.set(key, out);
  }
  return paintCache.get(key);
}
async function cardPng(svgEl, scale = 2) {
  const clone = svgEl.cloneNode(true);
  for (const el of [clone, ...clone.querySelectorAll("*")]) {
    for (const attr of ["fill", "stroke", "stop-color"]) {
      const v = el.getAttribute(attr);
      if (v && (v.includes("var(") || v.includes("color-mix("))) el.setAttribute(attr, plainColor(v));
    }
  }
  const style = document.createElementNS("http://www.w3.org/2000/svg", "style");
  style.textContent = window.FONT_FACES || "";
  clone.insertBefore(style, clone.firstChild);
  const W = Number(clone.getAttribute("width")), H = Number(clone.getAttribute("height"));
  const url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(clone)], { type: "image/svg+xml" }));
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const canvas = document.createElement("canvas");
    canvas.width = W * scale;
    canvas.height = H * scale;
    canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
    return await new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("The image is too large to draw."))), "image/png"));
  } finally {
    URL.revokeObjectURL(url);
  }
}
const slug = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
/** What a card shows, for its file name: the game, player, team or week, then its chosen chart or position. */
function subjectFor(group, card, arg) {
  const base = group === "player" ? playerName(arg) : group === "team" ? arg : arg?.id ?? `week-${DATA.recap_week}`;
  const o = optsFor(card, arg);
  const extra = (card.controls || []).filter((c) => c.type !== "highlight").map((c) => (c.type === "player"
    ? (o[c.key] === "" ? "" : `${c.key === "vs" ? "vs " : ""}${c.pool(arg, o).find((p) => p.id === o[c.key])?.name ?? playerName(o[c.key])}`) : o[c.key]));
  return [base, ...extra].join(" ");
}
function fileName(group, card) {
  return `${card.id}-${slug(subjectFor(group, card, GROUP_ARG[group]()))}-${theme()}.png`;
}
let toastTimer;
function toast(text) {
  const el = document.getElementById("toast");
  el.textContent = text;
  el.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove("show"), 3200);
}
/** Where a save cannot run (a local copy, a viewer without downloads), show the image to save by hand. */
function showForManualSave(blob, name) {
  const box = document.getElementById("lightbox");
  const url = URL.createObjectURL(blob);
  box.querySelector(".frame").innerHTML = `<img src="${url}" alt="${esc(name)}"><p class="hint">Right-click or long-press the image to save it.</p>`;
  box.classList.add("open");
}
async function saveCard(group, card, svgEl) {
  const name = fileName(group, card);
  let blob;
  try { blob = await cardPng(svgEl); } catch (error) { toast(`Could not draw the image: ${error.message}`); return; }
  const downloads = await window.claude?.use?.("downloads").catch(() => null);
  if (!downloads) { showForManualSave(blob, name); return; }
  try {
    await downloads.save({ filename: name, data: blob });
    toast(`Saved ${name}`);
  } catch (error) {
    if (error?.code === "declined") return;
    if (error?.code === "rate_limited") { toast("A save is already waiting for an answer."); return; }
    showForManualSave(blob, name);
  }
}
function copyCard(svgEl) {
  // The promise goes into the ClipboardItem so the write starts inside the click.
  const png = cardPng(svgEl);
  try {
    navigator.clipboard.write([new ClipboardItem({ "image/png": png })]).then(
      () => toast("Image copied. Paste it into a post."),
      () => toast("Copying images is blocked here. Use Save PNG."),
    );
  } catch (error) {
    toast("Copying images is blocked here. Use Save PNG.");
  }
}

// --------------------------------------------------------------------- setup
function cardFromEvent(e) {
  const fig = e.target.closest("figure[data-card]");
  if (!fig) return {};
  const group = Object.keys(GROUPS).find((g) => GROUPS[g].some((c) => c.id === fig.dataset.card));
  return { fig, group, card: GROUPS[group].find((c) => c.id === fig.dataset.card) };
}
function setup() {
  const early = DATA.recaps.filter((g) => g.week > DATA.recap_week).length;
  document.getElementById("lede-week").textContent = DATA.recap_week + (early ? `, plus ${early === 1 ? "the" : early} Week ${DATA.newest_week} game${early === 1 ? "" : "s"} already played` : "");
  const recapPick = document.getElementById("recap-pick");
  recapPick.setAttribute("aria-label", "Recap game");
  // Newest week first, so Thursday's game leads once it is in.
  const order = DATA.recaps.map((g, i) => i).sort((a, b) => DATA.recaps[b].week - DATA.recaps[a].week || a - b);
  recapPick.innerHTML = order.map((i) => { const g = DATA.recaps[i]; return `<option value="${i}">${early ? `W${g.week} · ` : ""}${g.header.away.abbreviation} ${g.header.away.score} @ ${g.header.home.abbreviation} ${g.header.home.score}</option>`; }).join("");
  recapPick.value = state.recap;
  recapPick.addEventListener("change", () => { state.recap = Number(recapPick.value); renderGroup("recap"); });

  const previewPick = document.getElementById("preview-pick");
  previewPick.setAttribute("aria-label", `Week ${DATA.preview_week} game`);
  previewPick.innerHTML = DATA.previews.map((g, i) => { const k = kickoff(g.header); return `<option value="${i}">${g.header.away.abbreviation} @ ${g.header.home.abbreviation} · ${k.day.slice(0, 3)} ${k.time}</option>`; }).join("");
  previewPick.value = state.preview;
  previewPick.addEventListener("change", () => { state.preview = Number(previewPick.value); renderGroup("preview"); });

  const byPos = { QB: [], RB: [], WR: [], TE: [] };
  for (const p of Object.values(DATA.players)) byPos[p.pos]?.push(p);
  for (const list of Object.values(byPos)) list.sort((a, b) => b.season.fantasy_points - a.season.fantasy_points);
  const playerPick = document.getElementById("player-pick");
  playerPick.innerHTML = Object.entries(byPos).map(([pos, list]) => `<optgroup label="${pos}">${list.map((p, i) => `<option value="${p.id}">${pos}${i + 1} · ${esc(p.name)} (${p.team})</option>`).join("")}</optgroup>`).join("");
  const quick = ["WR", "RB", "QB", "TE"].flatMap((pos) => byPos[pos].slice(0, 2));
  quick.push(...["Malik Nabers", "Ashton Jeanty", "Puka Nacua"].map((n) => Object.values(DATA.players).find((p) => p.name === n)).filter(Boolean));
  document.getElementById("quick").innerHTML = quick.map((p) => `<button type="button" data-pid="${p.id}">${esc(p.name)}</button>`).join("");
  state.player = byPos.WR[0].id;
  playerPick.addEventListener("change", () => { state.player = playerPick.value; renderGroup("player"); syncPlayerPickers(); });
  document.getElementById("quick").addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) { state.player = b.dataset.pid; renderGroup("player"); syncPlayerPickers(); } });

  const teamPick = document.getElementById("team-pick");
  teamPick.innerHTML = Object.keys(DATA.teams_cards).sort((a, b) => (TEAMS[a]?.name || a).localeCompare(TEAMS[b]?.name || b))
    .map((t) => `<option value="${t}">${esc(TEAMS[t]?.name || t)}</option>`).join("");
  teamPick.value = state.team;
  teamPick.addEventListener("change", () => { state.team = teamPick.value; renderGroup("team"); });

  for (const b of document.querySelectorAll("[data-theme-set]")) {
    b.addEventListener("click", () => {
      try { localStorage.setItem("tweet-theme", b.dataset.themeSet); } catch (e) { /* storage blocked */ }
      document.documentElement.setAttribute("data-theme", b.dataset.themeSet);
    });
  }
  try {
    const saved = localStorage.getItem("tweet-theme");
    if (saved === "light" || saved === "dark") document.documentElement.setAttribute("data-theme", saved);
  } catch (e) { /* storage blocked */ }
  const syncToggle = () => { for (const o of document.querySelectorAll("[data-theme-set]")) o.setAttribute("aria-pressed", String(o.dataset.themeSet === theme())); };
  syncToggle();
  // Logos swap between their light and dark files, so a theme change redraws the cards.
  window.matchMedia?.("(prefers-color-scheme: dark)").addEventListener?.("change", () => { syncToggle(); renderAll(); });
  new MutationObserver(() => { syncToggle(); renderAll(); }).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });

  // Card controls and actions, delegated.
  document.body.addEventListener("change", (e) => {
    const { group, card } = cardFromEvent(e);
    if (!card) return;
    const arg = GROUP_ARG[group]();
    if (e.target.matches("select[data-key]")) { setOpt(card, arg, e.target.dataset.key, e.target.value); rerenderCard(group, card); }
    if (e.target.matches("input[data-add]")) {
      const key = e.target.dataset.add;
      const control = card.controls.find((c) => c.key === key);
      const typed = e.target.value.replace(/\s*\([^)]*\)\s*$/, "").trim().toLowerCase();
      const hit = control.pool(arg, optsFor(card, arg)).find((p) => p.name.toLowerCase() === typed);
      if (!hit) return;
      const now = optsFor(card, arg)[key] || [];
      if (!now.includes(hit.id)) setOpt(card, arg, key, [...now, hit.id]);
      rerenderCard(group, card);
      document.querySelector(`figure[data-card="${card.id}"] input[data-add]`)?.focus();
    }
  });
  const box = document.getElementById("lightbox");
  document.body.addEventListener("click", (e) => {
    const { fig, group, card } = cardFromEvent(e);
    const dot = e.target.closest(".shot [data-pid]");
    const pick = card && dot && (card.controls || []).find((c) => c.type === "highlight");
    if (pick) {
      const arg = GROUP_ARG[group]();
      const now = optsFor(card, arg)[pick.key] || [];
      const id = dot.dataset.pid;
      setOpt(card, arg, pick.key, now.includes(id) ? now.filter((x) => x !== id) : [...now, id]);
      hideTip();
      return rerenderCard(group, card);
    }
    if (card) {
      const arg = GROUP_ARG[group]();
      const key = (attr) => e.target.closest(`[${attr}]`)?.getAttribute(attr);
      if (key("data-remove")) {
        const control = card.controls.find((c) => c.type === "highlight");
        setOpt(card, arg, control.key, (optsFor(card, arg)[control.key] || []).filter((id) => id !== key("data-remove")));
        return rerenderCard(group, card);
      }
      if (key("data-reset")) { const k = `${card.id}|${argKey(arg)}`; const saved = { ...(state.opts[k] || {}) }; delete saved[key("data-reset")]; state.opts[k] = saved; return rerenderCard(group, card); }
      if (key("data-clear")) { setOpt(card, arg, key("data-clear"), []); return rerenderCard(group, card); }
      if (e.target.closest("[data-save]")) return saveCard(group, card, fig.querySelector(".shot svg"));
      if (e.target.closest("[data-copy]")) return copyCard(fig.querySelector(".shot svg"));
    }
    const shot = e.target.closest(".shot");
    if (shot) { box.querySelector(".frame").innerHTML = shot.innerHTML; box.classList.add("open"); return; }
    if (e.target.closest("#lightbox")) box.classList.remove("open");
  });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") box.classList.remove("open"); });
  // Hover a point on a chart: who it is and his numbers.
  document.body.addEventListener("mousemove", (e) => {
    const hit = e.target.closest("[data-tip]");
    if (!hit) return hideTip();
    const lines = hit.dataset.tip.split("|");
    const inCard = cardFromEvent(e).card;
    const canPick = inCard && (inCard.controls || []).some((c) => c.type === "highlight");
    const tip = document.getElementById("tip");
    tip.innerHTML = `<b>${esc(lines[0])}</b>${lines.slice(1).map((l) => `<span>${esc(l)}</span>`).join("")}${canPick ? `<em>${TEAMS[hit.dataset.pid] ? "Click to highlight this team, or undo it" : "Click to add or remove his face"}</em>` : ""}`;
    tip.classList.add("show");
    const { innerWidth: vw, innerHeight: vh } = window;
    const r = tip.getBoundingClientRect();
    tip.style.left = `${Math.min(vw - r.width - 8, e.clientX + 14)}px`;
    tip.style.top = `${Math.min(vh - r.height - 8, e.clientY + 14)}px`;
  });
  document.body.addEventListener("mouseleave", hideTip);
}
function hideTip() { document.getElementById("tip")?.classList.remove("show"); }

const fontsReady = Promise.all([
  "500 20px Inter", "600 20px Inter", "700 20px Inter", "800 20px Inter", "500 20px 'JetBrains Mono'", "700 20px 'JetBrains Mono'", "800 20px 'JetBrains Mono'",
].map((f) => document.fonts.load(f).catch(() => null))).then(() => document.fonts.ready);

const params = new URLSearchParams(location.search);
if (params.get("card")) {
  // Solo mode for headless checks and PNG renders: one card at native size, nothing else.
  //   ?card=C8&theme=dark&opt.pos=RB&hl=Bijan Robinson,Jahmyr Gibbs&game=...&player=...&team=DET
  const id = params.get("card");
  if (params.get("theme")) document.documentElement.setAttribute("data-theme", params.get("theme"));
  const card = Object.values(GROUPS).flat().find((c) => c.id === id);
  const group = Object.keys(GROUPS).find((g) => GROUPS[g].includes(card));
  const game = params.get("game");
  if (group === "recap" && game) state.recap = Math.max(0, DATA.recaps.findIndex((g) => g.id === game));
  if (group === "preview" && game) state.preview = Math.max(0, DATA.previews.findIndex((g) => g.id === game));
  state.player = findPlayer(params.get("player")) || Object.values(DATA.players).filter((p) => p.pos === "WR").sort((a, b) => b.season.fantasy_points - a.season.fantasy_points)[0].id;
  if (params.get("team") && DATA.teams_cards[params.get("team").toUpperCase()]) state.team = params.get("team").toUpperCase();
  const arg = GROUP_ARG[group]();
  // A player control takes an id or a name, matched within that control's own pool.
  const squash = (x) => String(x).toLowerCase().replace(/[^a-z0-9]/g, "");
  for (const [k, v] of params) {
    if (!k.startsWith("opt.")) continue;
    const control = (card.controls || []).find((c) => c.key === k.slice(4));
    const value = control?.type === "player" ? control.pool(arg, optsFor(card, arg)).find((p) => p.id === v || squash(p.name) === squash(v))?.id ?? v : v;
    setOpt(card, arg, k.slice(4), value);
  }
  if (params.get("hl") != null) {
    const control = (card.controls || []).find((c) => c.type === "highlight");
    if (control) {
      const pool = control.pool(arg, optsFor(card, arg));
      const want = params.get("hl").split(",").map((s) => s.trim().toLowerCase()).filter(Boolean);
      setOpt(card, arg, control.key, want.map((w) => pool.find((p) => p.id.toLowerCase() === w || p.name.toLowerCase() === w)?.id).filter(Boolean));
    }
  }
  fontsReady.then(() => {
    // Keep the page's <style> (it lives in the body now): drop only the review chrome.
    document.querySelector(".wrap")?.remove();
    document.getElementById("lightbox")?.remove();
    const holder = document.createElement("div");
    holder.style.cssText = "line-height:0";
    holder.innerHTML = drawCard(card, arg);
    document.body.appendChild(holder);
    document.body.style.cssText = "margin:0;background:var(--card)";
    document.body.setAttribute("data-subject", subjectFor(group, card, arg));
    document.body.setAttribute("data-ready", "1");
  });
} else {
  setup();
  fontsReady.then(renderAll, renderAll);
}
