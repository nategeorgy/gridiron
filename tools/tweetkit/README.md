# Tweet kit

Branded tweet images for @SecondLevelFF, drawn from the local API. Every card is a
template: give it a game, player or team and it draws that one. The frame (green bar,
2L mark, footer with the URL, handle and data credit) is the same one the site's chart
exports use (`frontend/src/utils/exportImage.js`).

## Every week

The cards are a snapshot: the page holds the data it was built with, so it moves to a new
week only when it is rebuilt and published again.

1. Once your local database has the new week (Tuesday, after Monday night's game is loaded),
   start the backend from the main checkout: `cd backend && .venv/bin/uvicorn app.main:app --port 8000`.
2. Run `tools/tweetkit/refresh.sh`. It pulls the newest fully played week (recaps) and the
   week after it (previews), rebuilds the page and checks every card. To refresh before
   Monday night is in, name the week (`refresh.sh --week 7`): games not yet played are left
   out of the recap picker.

   **Friday, after Thursday night.** Run `refresh.sh` again once the Thursday game is in
   your database. That game moves from the previews to the recaps and opens selected. Its
   week has barely started, so its finishes and team ranks are against a typical week (the
   median of where the number would have ranked in each full week) instead of against one
   other team, and the cards say so. Both Thursday teams' player and team cards run a week
   further; the weekly series (C) stay on the last full week.
3. Ask Claude to publish `tools/tweetkit/index.html` to the review page below with
   `capabilities: {downloads: true}` and `files: {"img.js": "tools/tweetkit/img.js", "swarm.js":
   "tools/tweetkit/swarm.js"}` (the headshots and logos, and every stat for the player swarm,
   which would take the page past its 16 MB cap). Publishing to the same link keeps it; publishing
   without the link makes a new page.

For a change to the cards themselves, ask Claude in any session; the code is here and
this README is the catalog.

## Two ways to make an image

**The page.** https://claude.ai/artifact/4L9cX5h9qxcWZnysXjVTG4 (private; publish `index.html`
with `img.js` and `swarm.js` beside it and `capabilities: {downloads: true}` to update it). Pick the game, player or team, set the
card's controls (the faces on a chart, a position, an opponent), then **Save PNG** (the viewer
asks you to confirm the file) or **Copy image** (paste straight into a post). The image is the
theme you are viewing, at 2x. Where saving is not available, Save PNG shows the image to save
by hand.

**The command line**, for a batch. Needs the backend on `localhost:8000` and Google Chrome.
No npm or pip installs.

```bash
cd tools/tweetkit
python3 pull.py            # newest fully played week; --week 6 to pick one
python3 build_data.py
python3 fetch_img.py       # headshots, logos and the two fonts, cached in img/ and fonts/
python3 build.py           # index.html, img.js and swarm.js (to publish) and preview.html (to render)
node check.mjs             # every card x every game, player, team and option: no errors, no NaN
```

Then render the cards you want. Both themes at 2x by default, into the repo's
`tweets/<season>-w<week>/` folder, which `.git/info/exclude` keeps out of git:

```bash
node render.mjs A4,A5 --game 2026_06_BUF_LV
node render.mjs B3,B4 --game 2026_07_GB_DET
node render.mjs B9 --game 2026_08_BAL_BUF --opt who="Derrick Henry"
node render.mjs B7 --game 2026_08_BAL_BUF --opt qb1="Drake Maye" --opt qb2="Matthew Stafford"
node render.mjs C1,C3,C4,C5,C6
node render.mjs C8 --opt pos=RB --highlight "Bijan Robinson,Jahmyr Gibbs"
node render.mjs D1,D3 --player "Jaxon Smith-Njigba"
node render.mjs D6 --player "Puka Nacua" --opt vs="Jaxon Smith-Njigba"
node render.mjs D12,D20 --player "Jahmyr Gibbs" --opt stat=epa
node render.mjs D23 --player "Puka Nacua" --opt vs="Jaxon Smith-Njigba" --opt range=career
node render.mjs D25 --player "Puka Nacua"
node render.mjs D26 --player "Jahmyr Gibbs" --opt vs="Christian McCaffrey"
node render.mjs D27,D28,D29 --player "Puka Nacua" --opt vs="Jaxon Smith-Njigba" --opt vs2="Ja'Marr Chase"
node render.mjs E1,E2,E3,E4 --team DET
node render.mjs A12 --game 2026_07_GB_DET --opt who="Jahmyr Gibbs"
node render.mjs F1 --opt qb="Jared Goff" --opt tf=last4 --opt sit=red_zone
node render.mjs F2 --opt grp=TE --opt view=ridge --opt tf=last3
node render.mjs F3 --opt stat=rush_yds --opt pos=RB --opt per=game
node render.mjs C12 --opt chart=wr-yprr --opt tf=last1
node render.mjs F9 --opt pos=RB --opt stat=opportunity_share --opt size=wide --opt start=stat10
node render.mjs F9 --opt pos=WR --opt stat=ngs_rec_separation --highlight "Puka Nacua,Ja'Marr Chase"
node render.mjs F10 --opt pos=QB --opt chart=qb-cpoe --opt size=square
node render.mjs F10 --opt pos=TE --opt x=route_participation --opt y=fantasy_ppg --opt start=outliers
```

A player control (`who`, `vs`, `qb`) takes a name or an id. Timeframes are `season`, `last4`, `last3`,
`last2` and `last1` (the newest week).

`--themes dark` renders one theme, `--scale 1` a quick small copy, `--out DIR` somewhere
else. A player can be named or given by id. `--highlight ""` clears a chart's faces. Files are
`<card>-<game, player, team or week>-<chart or position>-<theme>.png`, so a batch of charts never overwrites itself.

## The cards

Sizes are the image in points; renders are twice that. Portrait is 1200x1500, wide is
1600x900; a card with a long list grows taller instead of shrinking its type. **Picked**
means Nate chose it to post. **Controls** are what the page and `render.mjs` let you set.

### A. Game recaps (Week N, `--game`)

| Card | Name | Size | What it shows | Controls | Status |
|---|---|---|---|---|---|
| A1 | Final | 1200x1500 | Score, quarters, line result, win probability, each team's top 3 scorers | | |
| A2 | Fantasy box score | 1200x1500 | Everyone who touched the ball: points against his average coming in, finish | | |
| A3 | Win probability | 1600x900 | Win probability with the five biggest swings numbered and described | | |
| A4 | Who got the ball | 1600x900 | Every target and carry for both teams on the game clock. Titled with the matchup ("Bills at Raiders") | | Picked Oct 20 |
| A5 | Team stats | 1200x1500 | Team box, each number ranked against the week, plus EPA per play by quarter | | Picked Oct 20 |
| A6 | Drive chart | 1200x1500 | Every possession from where it started toward the end zone, with how it ended | | Added Oct 21 |
| A7 | Points against expected | 1600x900 | Every player in the game: points against what his targets and carries were worth | Faces | Added Oct 21 |
| A8 | Score and scoring plays | 1600x900 | Each team's score through the game as a step line, every scoring play numbered and listed | | Added Oct 28, no fantasy |
| A9 | Box score | 1200x1500 | Passing, rushing and receiving lines for both teams, then yards, first downs, third downs, turnovers, sacks and possession | | Added Oct 28, no fantasy |
| A10 | Passing networks | 1600x900 | Titled "Away at Home: targets distribution". Both quarterbacks' networks for the game: each receiver's depth and side, coloured by EPA per target, with his targets, share and EPA per target written under him | | Added Oct 28, no fantasy |
| A11 | Passing charts | 1600x900 | Every targeted pass from both quarterbacks by depth and side, with completions, touchdowns and picks, under each quarterback's face | | Added Oct 28, no fantasy |
| A12 | Standout | 1600x900 | One player's line, then every touch on the game clock (a quarterback's throws on the field) | Player | Added Oct 28, no fantasy |
| A13 | Every touchdown | 1600x900 | The game's offensive touchdowns as arcs from the yard line each play started on into the end zone (passes above the line, runs below), in team colours, the scorer's face on each, and every touchdown in order | | Added Nov 12 |

On every chart, hovering a dot on the page shows who it is and his numbers, and clicking it
adds or removes his face (on C1, highlights the team). The hover targets draw nothing in a PNG.

### B. Game previews (Week N+1, `--game`)

| Card | Name | Size | What it shows | Controls | Status |
|---|---|---|---|---|---|
| B1 | Matchup | 1200x1500 | Line, implied totals, each team's last five results, both offenses' matchups at every position (PPR points allowed, rank of 32), and passing and running unit against unit (reworked Oct 28: no ATS lines, no last meeting, no players to watch) | | |
| B2 | Fantasy matchup | 1200x1500 | PPG, expected PPG, weekly finishes, soft or tough matchup tag | | |
| B3 | Tale of the tape | 1600x900 | Offense against offense on the left, defense against defense on the right: both teams on one rank track per stat, 32nd on the left and 1st on the right (reworked Oct 28). Titled with the matchup only | | Picked Oct 20 |
| B4 | Usage by week | 1600x900 | Target share (receivers) or carry share (backs) every week, snap share under it | | Picked Oct 20 |
| B6 | EPA by game | 1600x900 | Both offenses and both defenses game by game, against the league's middle half | | Added Oct 21 |
| B7 | Quarterback matchup | 1200x1500 | Two quarterbacks as D9 without the rushing totals, with its own percentile rows (`QB_MATCHUP_PCT`: yards per completion added, passing first downs dropped): passing box score with ranks, then percentiles (EPA total, EPA per play, CPOE first; Sack % from sacks over dropbacks, derived in `build_data.py`), the better one bold | Quarterback, Against (this game's starters by default; any two) | Added Oct 28, no fantasy |
| B8 | How they play | 1600x900 | Tendencies on rank tracks (the most on the right): pass rate, pace, motion, play action and more on offense; blitz, rushers, stacked boxes and what opponents do against them on defense | | Added Oct 28, no fantasy |
| B9 | Player matchup | 1200x1500 | One player's spot: where the defense ranks in PPR points allowed to his position (and in expected points), nine stats it allows to the position on rank tracks (toughest left, softest right), and every game against it with the top scorer | Player | Added Oct 28 |
| B10 | Team matchup | 1200x1500 | One offense against the other defense: eight unit-against-unit rows with the edge to the better ranked, the four position matchups, and each key player's matchup tag. Key players default to the top six by PPG among those who played the team's latest game or have 4+ games, so a fill-in drops out once the starter is back; pick up to eight | Offense, Key players | Added Oct 28 |
| B11 | Game environment | 1600x900 | Titled with the matchup only. The game ranked 1st to last against the week's others (total, plays, neutral pass rate, EPA, both defenses' points and explosive plays allowed), and every player on both teams by PPG against his matchup (4+ PPG in 2+ games unless changed; the kicker states the minimum) | Min PPG, Min games, Faces | Added Oct 28 |
| B12 | Game environment, wide chart | 1600x900 | B11 with the six ranks in one strip of tiles under the title, so the chart runs the full width | Min PPG, Min games, Faces | Added Oct 29 |
| B13 | Game environment, chart only | 1600x900 | B11's chart on its own | Min PPG, Min games, Faces | Added Oct 29 |

B9 to B13 read `DATA.allowed`: every QB, RB, WR and TE stat line against each defense, summed
by week and position in `build_data.py` (it matches the site's matchup ranks exactly). Every
rank on them is for the offense: 1st is the softest matchup.

### C. Weekly series (no argument)

| Card | Name | Size | What it shows | Controls | Status |
|---|---|---|---|---|---|
| C1 | Team landscape | 1600x900 | Offensive EPA per play versus defensive EPA per play for all 32 teams, as logos | Highlight teams (the rest fade) | Picked Oct 20 |
| C2 | Implied team totals | 1200x1500 | Every offense on next week's slate ranked by implied total, with line and total | | |
| C3 | Matchups by position | 1200x1500 | Points each opponent allows to QB, RB, WR and TE, for every offense on the slate | | Picked Oct 20 |
| C4 | Top scorers | 1200x1500 | The week's top ten at each position | | Picked Oct 20 |
| C5 | Usage risers and fallers | 1200x1500 | Biggest moves in expected points per game, last three weeks against the three before | | Picked Oct 20 |
| C6 | Running back workload | 1600x900 | Carry share against target share; faces default to the top 20 in expected points | Faces | Picked Oct 20 |
| C7 | Who is earning targets | 1600x900 | Route participation against targets per route run, receivers with 50+ routes and 50%+ participation | Faces | Added Oct 21 |
| C8 | Points against expected | 1600x900 | Points per game against expected points per game, by position | Position, faces | Added Oct 21 |
| C9 | Weekly finishes | 1200x1500 and up | A position's top scorers (QB 20, RB 30, WR 36, TE 20) and every week's finish | Position | Added Oct 21 |
| C10 | QB scatter plots | 1600x900 | The site's Scatter page, quarterbacks: CPOE vs EPA, expected vs actual, depth vs CPOE | Chart, timeframe, players, faces | Added Oct 21 |
| C11 | RB scatter plots | 1600x900 | Carry share vs route %, expected vs actual, inside-5 carries vs TDs, yards after contact vs RYOE, target share vs YPRR | Chart, timeframe, players, faces | Added Oct 21 |
| C12 | WR scatter plots | 1600x900 | aDOT vs target share, expected vs actual, target share vs YPRR, TPRR vs YPRR, red zone targets vs TDs, route % vs TPRR | Chart, timeframe, players, faces | Added Oct 21 |
| C13 | TE scatter plots | 1600x900 | The same six charts as C12, for tight ends | Chart, timeframe, players, faces | Added Oct 21 |
| C14 | Every touchdown, the week | 1600x900 | All of the week's offensive touchdowns on one field (A13's arcs, passes blue and runs orange), faces on the eight longest from 30+, and how many came from inside the 10 | | Added Nov 12 |
| C15 | Start map | 1600x900 | Next week: every startable player's season PPG against what his opponent allows to the position per game, above or below the league average. Rings green for a top-8 matchup, red for bottom-8. Leaves off a player who sat out his team's latest game | Position, faces | Added Nov 12 |
| C16 | Rank race | 1600x900 | The position's top 10, 12 or 15 in season points and where each ranked after every week (everyone at the position counted). Highlighted names get a colour each; a spotlit one turns accent green, fades the rest and sets the title | Position, players, highlight, spotlight | Added Nov 12 |
| C17 | Shootout meter | 1600x900 | Next week's slate on one scale: each game a line between its two teams' implied totals (team-coloured rings, the favourite's bigger), sorted by the total, with the five highest implied totals and their top three players. The home page's Shootout Meter | | Added Nov 12 |
| C18 | Every game's win probability | 1600x900 | Every game of the recap week as the winner's chance from kickoff to final, in grey; each picked team's game drawn from its side in its colour, with its logo at the end and a winner's lowest point marked. Beside it, the games by how close the winner came to losing | Teams | Added Nov 12, no fantasy |

C14 to C18 and E5 are options from the home page's Highlighted Viz mockups
(https://claude.ai/artifact/JwXNiAPFvEZK37dUiuG4gY). The touchdowns come from the API's
`/explore/touchdowns` (2025 on, like the game pages) and the race from `/stats/rank-race`, which also
draws the home page's Rank Race card, so a tweet and the site agree. C15 reads `DATA.allowed`, the same
sums as B9 to B13.

C10 to C13 are the presets in `frontend/src/constants/scatters.js`, mirrored in `SCATTERS` in
`src/weekly.js`: add a chart to the site and it needs adding here too. Each plots the top 50
qualified players in points by default (25, 100 or all; qualified includes the rate minimum), titled with the chart's question,
dashed medians (or the scoring-as-expected diagonal) and the site's corner names. Quarterbacks
also need 15+ pass attempts a game, since games played alone qualifies a backup with one throw.
The timeframe (Oct 28) re-reads the qualified players for those weeks, as the site's timeframe filter does.

### D. Player reply cards (`--player`)

| Card | Name | Size | What it shows | Controls | Status |
|---|---|---|---|---|---|
| D1 | Player profile | 1200x1500 (backs 1200x1550) | Stat tiles grouped by phase with positional ranks (backs: Fantasy points, Rushing, Receiving), percentile rows set per position on Oct 21 (`TILE_GROUPS` and `PCT_LIST` in `src/player.js`), every week's finish | | Picked Oct 20 |
| D2 | Week by week | 1600x900 | Each week's points against expected points, finish and usage | | |
| D3 | Usage by week | 1600x900 | Snap, route, target and air yards share (backs: carries; QBs: attempts and carries), with his headshot | | Picked Oct 20 |
| D5 | Every target | 1200x1500 | Every target by depth and side. QBs get every targeted pass, backs every carry by gap | | |
| D6 | Head to head | 1200x1500 and up | Two players at one position: D1's numbers and percentiles side by side, the better one bold | Opponent | Added Oct 21 |
| D7 | Where the points come from | 1600x900 | Each week's points split into yards, catches, touchdowns and turnovers, with the season's split | | Added Oct 21 |
| D8 | Player card, real stats | 1200x1500 and up | D1 with no fantasy points: the box score as tiles with ranks, real-life percentile rows (`NFL_TILES`, `NFL_PCT_LIST` in `src/player.js`, `NFL_PERCENTILES` in `pull.py`), and yards game by game | | Added Oct 28, no fantasy |
| D9 | Head to head, real stats | 1200x1500 and up | D6 with D8's numbers | Opponent | Added Oct 28, no fantasy |
| D10 | Game by game | 1600x900 | Yards every game (backs split rushing and receiving) with touchdowns, the opponent and the result, and the season line with ranks | | Added Oct 28, no fantasy |

**From the player page (added Nov 5).** D11 to D24 are the site's six-tab player page as reply cards, tab by
tab. Each mirrors a component in `frontend/src/components/player/page/` and its lists in
`frontend/src/constants/playerTabs.js` and `similarity.js` (`RADAR`, `WEEK_GRID`, `SIMILAR` and `GAME_LINES` in
`pull.py`, and the matching tables in `src/playerpage.js`): change a list on the site and change it here.

| Card | Name | Size | What it shows | Controls | Status |
|---|---|---|---|---|---|
| D11 | Percentile profile | 1600x900 | Dashboard: the role label (the site's role rules), the percentile radar, and D1's percentile list beside it | | Added Nov 5 |
| D12 | Game chart | 1600x900 | Dashboard: every game this season hanging from the position's dashed line (WR24, TE12, RB18, QB12, or the position average for a rate), with the season to date (or last three) as a smooth line. A game past the axis is an arrow; a missed game an X | Stat, line | Added Nov 5 |
| D13 | Next game | 1600x900 | Dashboard: the next game (records, kickoff, line, total, implied total, consensus rank), then what that defense has allowed to the position in every game, the offense's most-used players marked with faces, the defense's average dashed and his PPG solid | | Added Nov 5 |
| D14 | Usage by week, ranked | 1600x900 | Opportunity: the usage rows each week, shaded by the rank among everyone at the position that week, and the season shaded by its percentile | | Added Nov 5 |
| D15 | Every week, ranked | 1600x900 | Stats: points and the box score each week with the rank under every number | | Added Nov 5 |
| D16 | Running by lane | 1600x900 | Opportunity, backs and quarterbacks: the run fan through the line (width = share of runs, colour = yards a carry against every back in that lane), how runs end against every back, and every carry by yards gained | | Added Nov 5 |
| D17 | By quarterback | 1600x900 | Opportunity, receivers and backs: PPG, target share, YPRR, TPRR and EPA per target in each quarterback's starts, by season, against the overall | Seasons | Added Nov 5 |
| D18 | By situation | 1200x1500 and up | Splits: points per target (touch, play) and EPA by down and distance, score, field position, and FTN's play type and formation, against the overall rate | | Added Nov 5 |
| D19 | Game splits | 1600x900 | Splits: PPG at home and away, in wins and losses, favoured or not, by implied total, roof, division and quarterback | | Added Nov 5 |
| D20 | Career arc | 1600x900 | Career: every career game as a dot, a column per season (last ten), with the median, the middle half and that season's dashed line | Stat | Added Nov 5 |
| D21 | Career profile | 1600x900 | Career: the radar's stats every season, a small chart each, dots coloured by that season's percentile | | Added Nov 5 |
| D22 | This season against last | 1600x900 | Career: both seasons on one radar (each season's number under every label since Nov 17, like the site), and each stat as an arrow from last season's percentile to this one's | | Added Nov 5 |
| D23 | Compare lines | 1600x900 | Compare: two players on one game chart stat, season to date week by week or season by season | Opponent, stat, range | Added Nov 5 |
| D24 | Most similar | 1600x900 | Compare: every qualified player at the position by closeness (the site's placeholder formula), the five closest as faces, and a heat table of their percentiles beside his | | Added Nov 5 |

**Pizza charts (added Nov 17).** From the radar and pizza mockups
(https://claude.ai/artifact/DHznB1dxof45Z2zR7SJ3Q1). The slices are the radar's stats grouped by
category, `PIZZA_DEF` in `src/pizza.js`, mirroring `PIZZA_STATS` in `frontend/src/constants/playerTabs.js`:
change both together.

| Card | Name | Size | What it shows | Controls | Status |
|---|---|---|---|---|---|
| D25 | Pizza profile | 1200x1500 | One slice per stat, its length the percentile, in category colours on tinted quadrants with the team logo in the middle (NFL.com's identity chart, option P4), labelled like The Athletic's pizza (P1): the percentile on a badge at each slice's end, the stat and its number outside. The categories are tinted pills in the header rather than a key under the chart | | Picked Nov 17 |
| D26 | Back to back | 1200x1500 | Two players at one position as half pizzas back to back (P8): the same stats mirrored, percentiles on the slices, each number in that player's colour, and how many stats each has the better percentile on | Opponent | Picked Nov 17 |
| D27 | Percentile pizzas | 1600x900 | One to three players at one position as D25's pizzas side by side, each headshot in the middle ringed in that player's colour, the categories as pills under the header | Second player, third player (either can be None) | Added Nov 17 |
| D28 | Percentile radar | 1600x900 | One to three players on one radar, every number under each label in its player's colour, and a card per player with how many of the radar's stats they have the best percentile on | Second player, third player | Added Nov 17 |
| D29 | Percentile strips | 1200x1500 | One to three players, each radar stat a track from 0 to 100 with every face at its percentile (faces on the same spot step above and below the track), the numbers at the end of the row with the best bold | Second player, third player | Added Nov 17 |

D27 to D29 are Player Comparison's three profile cards (`frontend/src/components/compare/CompareProfiles.jsx`)
as tweets, in `src/trio.js`. Each player draws in a team colour; a team whose colour is too close to one
already used takes its second colour, then a series colour.

D1 and D6 are also on the site (Oct 21): the player page's player card and head-to-head, and the
home page's Head to Head (`frontend/src/components/player/PlayerCard.jsx` and `HeadToHead.jsx`).
Their stats are `CARD_TILES` and `CARD_PERCENTILES` in `frontend/src/constants/playerPage.js`, which
mirror `TILE_GROUPS`, `PCT_LIST` and `STAT` here: change a card's stats in both places. The site's
quarterback rushing yards per game is a registry metric (`rushing_yards_per_game`), so `build_data.py`'s
derived copy could read it from the API instead.

D4 (season by season) was removed on Oct 21. The reply-card pool is the top 36 QBs, 64 RBs,
90 WRs and 36 TEs by points (`CARD_DEPTH` in `pull.py`), plus anyone else with 15 or more PPR
points (`CARD_FLOOR`), so a starter who missed games, like A.J. Brown, can still be picked.

### E. Teams (`--team`)

| Card | Name | Size | What it shows | Controls | Status |
|---|---|---|---|---|---|
| E1 | Team profile | 1200x1530 | Points and EPA, offense against defense, how they play, fantasy points by position scored and allowed, top scorers. All ranked of 32 | | Added Oct 21 |
| E2 | Who gets the work | 1600x900 | Each week's share of the targets and carries, by player | | Added Oct 21 |
| E3 | EPA game by game | 1600x900 | Offense and defense EPA per play in every game, with the result | | Added Oct 21 |
| E4 | Red zone pecking order | 1600x900 | Targets and carries inside the 20 by player, and each one's share | | Added Oct 21 |
| E5 | Every touchdown, the season | 1600x900 | Every offensive touchdown the team has scored this season on A13's field, coloured by who scored (the top five, the rest grey), with each scorer's receiving and rushing split | | Added Nov 12 |

### F. League and Explore (no argument)

None of these but F9 and F10 use fantasy points. Each takes a timeframe: the season, the last 4, 3 or 2 weeks, or the newest week.

| Card | Name | Size | What it shows | Controls | Status |
|---|---|---|---|---|---|
| F1 | Passing network | 1600x900 | The Explore tab's network for one quarterback: each receiver by depth (height) and side, line width targets, colour EPA per target, with a table of every receiver | Quarterback, timeframe, situation, receivers | Added Oct 28 |
| F2 | Target analysis | 1200x1500 and up | The Explore tab's target analysis: each player's depth mix, or his air-yard curve, against the position average | Position, timeframe, min targets, sort, view, players | Added Oct 28 |
| F3 | League leaders | 1200x1500 | The top 10 to 20 in any box-score stat or rate, as a total or per game | Stat, position, timeframe, measure, players | Added Oct 28 |
| F4 | The race | 1600x900 | Season totals after every week for the leaders in a stat | Stat, position, players | Added Oct 28 |
| F5 | Team rankings | 1200x1500 | All 32 teams in one team stat, as bars in team colours | Stat, timeframe | Added Oct 28 |
| F6 | Team scatter plots | 1600x900 | Six team questions as logo scatters: passing vs running, pass vs run defense, PROE vs EPA, points for vs against, success vs explosive, pace vs pass rate | Chart, timeframe, highlight | Added Oct 28 |
| F7 | Target share ring | 1600x900 | A quarterback's targets as a ring split by receiver (coloured by position, faces on the slices, his face in the middle), beside every receiver's share bar, yards, touchdowns and EPA per target | Quarterback, timeframe, receivers | Added Nov 13, no fantasy |
| F8 | Lineup cards | 1600x900 | The quarterback and his top six receivers as cards in the team's colours: share of targets, the line, a 4x3 heat grid of where each is targeted (deep at the top, left to right as he sees it), aDOT and EPA per target | Quarterback, timeframe | Added Nov 13, no fantasy |
| F9 | Player swarm | 1200x1500 or 1600x900 | The Explore tab's Swarm: everyone at a position on one stat, the height his number, the background the percentile of it, dots in team colours and the named players as faces with their number and percentile. Any stat at any position (every registry stat but the VORP family), and as many names as you like. The two corner watermarks are part of the chart | Position, stat, timeframe, qualified or everyone, dots or headshots, size, who it starts with, highlighted | Added Nov 30 |
| F10 | Player scatter | 1600x900 or 1200x1200 | The Explore tab's Scatter: everyone at a position between two stats on a plain plot, dots in team colours, the medians dashed (or the diagonal on expected vs actual), the site's corner captions, and the named players as faces with both numbers in their percentile colours. One of the site's charts (`constants/scatters.js`) or any two stats at any position, and as many names as you like. The two corner watermarks are part of the chart | Position, chart, across, up, timeframe, qualified or everyone, dots or headshots, size, who it starts with, highlighted | Added Dec 2 |

## Rules the cards follow

- **Copy:** no em dashes, short plain titles. Show the scoring preset (PPR), never "your scoring".
- **Finish chips** use the site's five bands, set per position by Nate on Oct 22 (QB 1-6,
  7-12, 13-18, 19-24, 25+; RB 8/14/20/26; WR 12/24/32/38; TE 5/10/15/20): `BANDS` in
  `src/core.js` mirrors `FINISH_BANDS` in `components/player/FinishChip.jsx`, so change both
  together. Never a pool percentile. Team ranks of 32 are tinted
  green toward 1st, as on the team pages; for a tendency 1st means "does this the most".
- **Two teams on one card** get the game page's colours (`components/game/colors.js`), so
  two blue teams never draw in the same blue. On D6 the better number is bold, not coloured:
  a red team colour would read as the worse value.
- **Risers and fallers (C5) count only full games.** A game where a player played under
  60% of his own median snap share is left out, and each window needs two full games.
  Without that, the fallers were all injuries (a 10% snap game reads as lost work).
  Same rule as an on/off split in CLAUDE.md.
- **In-season routes** (route participation, TPRR, YPRR on C7, D1 and D3) come from the
  hand-loaded charting export. Nate has OK'd them on tweets; the credit stays
  "Data: nflverse", as on the site.
- **No 2026 personnel groupings** (11, 12, 13). That file is Sharp Football's and is not
  cleared for production; E1 uses the free numbers only.
- **Ranks and percentiles** come from the API (`ranks=` and `percentiles=` on `/stats/intelligence`), so
  they match the site. A quarterback's rushing yards per game has no registry metric; `build_data.py`
  derives it with the API's own rule (the qualified players at the position; rank = players strictly
  better + 1; percentile = mid-rank), which reproduces the API exactly on rushing yards (129 backs).
- **Rate minimums** (Nov 11): a rate, and a few shares per position, is ranked only among players at the
  position's minimum per team game (QB 7 dropbacks, RB 3 carries + targets, WR 12 routes, TE 2 targets;
  backend `app/qualifiers.py`). A player below it still gets his percentile, as if qualified, drawn as an
  **open bubble** (dashed, unfilled: `pctMark` in `src/core.js`) with a line under the card saying how far
  short he is. The API names those percentiles (`as_if`, kept as `asif` on each player); the two QB stats
  `build_data.py` derives use the same rule. The scatters, Most similar and the "qualified" counts use the
  minimum too. The league leaders card (F3) keeps its own NFL minimums, which it states.
- **Timeframes** add weeks up where the numbers are sums (the network, target analysis, leaders and the race:
  `pull.py` asks the Explore endpoints one week at a time), and read a window the API computed where they are not
  (the scatters and team cards: one `/stats/intelligence` and `/teams/stats` request per window). A rate leader needs
  the NFL's kind of minimum, per team game in the window (6.25 carries, 5 targets, 14 attempts).
- **Cards marked No fantasy** carry no fantasy points, finishes or expected points anywhere on them.
- **Consensus ranks** for the coming week usually post Tuesday or Wednesday. Before that,
  B2 has no rank column.
- Fact-check any card that names a reason (C5's target and carry share lines) against
  the game logs before posting.

## How it is built

| File | Does |
|---|---|
| `refresh.sh` | The weekly rebuild: checks the backend is up, then runs the five steps below in order |
| `pull.py` | Calls the local API for the week's recaps, previews, team stats and breakdowns, every week's player board, Insight boards and the reply-card players (with the player page's endpoints: career detail, weekly ranks, splits, next game, by quarterback, carries), each timeframe window, and the Explore target boards and passing networks one week at a time. Writes `raw/*.json` |
| `build_data.py` | Trims `raw/` into `data.json`: risers and fallers, bye weeks, team cards, scatter pools, weekly finishes, and the images needed |
| `fetch_img.py` | Downloads headshots (220px WebP from the NFL CDN), both ESPN logo variants and the Inter and JetBrains Mono fonts |
| `build.py` | Inlines the brand mark (from `components/Brand.jsx`), the fonts, data and `src/` into `index.html` and `preview.html`, and writes the images to `img.js` and the swarm's stats to `swarm.js` beside them |
| `src/core.js` | Frame, text, faces, logos, chips, grouped tiles, the shared scatter plot, team colours, formats |
| `src/swarm.js` | F9. The geometry and the site's own swarms are `frontend/src/utils/swarm.js` and `constants/swarms.js`, which `build.py` inlines (so both must stay import-free); this file draws them and reads `window.KIT_SWARM` from the built `swarm.js` |
| `src/playerscatter.js` | F10. The geometry and the site's charts are `frontend/src/utils/scatter.js` and `constants/scatters.js`, which `build.py` inlines (`scatters.js` import-free, `scatter.js` importing only from `swarm.js`); its numbers are F9's `window.KIT_SWARM`. The older C10 to C13 in `weekly.js` are separate and keep their look |
| `src/recap.js`, `preview.js`, `weekly.js`, `player.js`, `playerpage.js`, `pizza.js`, `trio.js`, `team.js`, `explore.js` | One function per card, each returning an SVG string. `explore.js` also holds the timeframe windows and the network and target sums |
| `src/app.js` | The page: pickers, each card's controls (`GROUPS`), theme, Save PNG and Copy image, the lightbox, and the solo mode `render.mjs` uses (`?card=C8&theme=dark&opt.pos=RB&hl=...`) |
| `render.mjs` | Headless Chrome over its DevTools protocol: one PNG per card and theme, and warns about text outside the card |
| `check.mjs` | Runs every card against every game, player, team and option |

To add a card: write a `cardX(arg, opts)` function in the right `src/` file, add it to
`GROUPS` in `src/app.js` with an id, a one-line note and any `controls`, rebuild, and add a
row above. A chart with faces should draw through `scatterPlot` in `core.js` and take a
`highlight` control, so every chart lets you pick who gets a face the same way.
