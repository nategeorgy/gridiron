# The Explore tab (September 2026)

Five tools under **Explore ▾**, after Teams, replacing the two M4 builders that were
hidden for launch. Chosen over three rounds of mockups with real data (v3:
https://claude.ai/artifact/NL7fLhH9VMw4YytbZDwdcT). Names and subheadings are Nate's.

| Page | Path | Subheading |
| --- | --- | --- |
| Scatter | `/explore/scatter` | Visualize how players rank between two stats |
| Swarm (November 2026) | `/explore/swarm` | Visualize how players rank on a single stat |
| Passing Network | `/explore/network` | Where each quarterback's targets go |
| Player Comparison | `/explore/compare` | Compare up to five players side by side |
| Target Analysis | `/explore/targets` | Where and how deep players are targeted |
| Query Builder | `/explore/query` | Search for games and seasons by any stat |

Every chart exports a branded PNG, and every page keeps its state in the URL.

## What each page decided

**Scatter.** Pre-canned charts per position (QB, RB, WR, TE), never free axes. The
presets are `frontend/src/constants/scatters.js`. Cut on review: QB pressure rate vs EPA,
QB inside-5 carries vs rushing TDs, WR/TE separation vs YAC over expected, and every M4
preset. **Parked, not rejected:** a checkbox drawing where each player was last season. The
data is `/stats/intelligence`, so a timeframe re-aggregates exactly as the leaderboards do
(verified against the mockup's own recomputation for 140 players).

December 2026: rebuilt on the Swarm's layout at Nate's ask (position, chart dropdown, dots or
headshots, highlighted players, image export, watermarks). What a second stat changed:

- **The background is plain**, unlike the swarm's. It launched with a percentile gradient per
  axis laid over each other, and Nate dropped it after seeing the charts both ways: a dot's
  place already says how good it is at both, the mixed corners went muddy, team-colour dots
  sank into the red and dark ends, and on expected vs actual it was green almost everywhere
  while the question is the line. The percentile colour stays on the highlighted players'
  numbers. No percentile marks along the edges either (also his call): the medians are the
  only lines labelled there.
- **A dot never moves.** A swarm can slide a dot along its row; here both directions mean
  something. Players tied on both stats share the point out, and a highlighted face that
  would cover another moves with a line back to its spot.
- **The dashed lines are the median of the qualified players shown**, not the 50th
  percentile. They are the same for a rate, but a count's percentile pool includes everyone
  with enough games, and that 50th percentile sits in the corner of the chart.
- **Highlighting replaced three things**: pinning a player, "Name the outliers" (now a "Top 5
  outliers" shortcut, measured from the diagonal on expected vs actual) and the search box.
- The bubble size, corner captions, the table and the CSV stayed. The "how many players"
  limit went too: the chart is everyone, or everyone at the minimum with the Qualified chip.
- The tweet deck's F10 is the same chart: `build.py` inlines `utils/scatter.js` and
  `constants/scatters.js`, so it starts from the site's charts, and it also takes any two
  stats at any position and any number of names.

**Swarm** (November 2026, mockup
https://claude.ai/artifact/RRUZTFjqdRYYbGq5TyT6aT, Nate's picks: the side rail, the smooth
gradient, dots filled in the team colour and ringed in its second, corner watermarks). Every
player at a position on one stat as a vertical bee swarm: the height is his number, the
background is the percentile of that number, and better is always up. Pre-built swarms per
position in `frontend/src/constants/swarms.js` (Nate's list). Dots by default with the top
five fantasy scorers named; up to ten can be, and everyone can be drawn as a headshot. The
Qualified chip is the leaderboards' own. One `/stats/intelligence` request holds every player
and every one of the position's stats, so nothing but the season, weeks, scoring and position
refetches. **The two watermarks are part of the chart, never optional**: top left and bottom
right, each pulled in far enough that cropping it out also cuts off the best or worst player,
and the export dialog has no switch for them. The geometry (`utils/swarm.js`) is
import-free because the tweet deck's F9 inlines it. F9 takes any stat at any position and any
number of named players.

**Passing Network.** The spread-out field (height is aDOT to scale, left to right is
which side a receiver is targeted on more) and a radial layout. A field with each
receiver at his average target spot was mocked and passed on. Top 6 receivers by
default, 9 or 12 on request, the rest as "others". Situations: all, red zone, third
and fourth down. Two quarterbacks from the same team sit side by side over that team's
games only, with each receiver's change in target share.

**Player Comparison.** A table only (percentile tracks were cut): the leaderboard's five
tabs filtered to stats every compared position shares, a leader pill in the leader's
colour, the winning cell tinted. Column headers are a colour dot, the headshot, the
name and the season. Charts by position: receivers get the scatter, the target maps and
depth mix with overlaid air-yard curves; backs get the scatter, run lanes and how each
carry ended; quarterbacks get the scatter, where they throw, and **EPA per attempt by
depth as a dot plot** (grouped bars were rejected; the dot plot beat field tiles).

**Target Analysis.** Positions in the order WR, TE, RB, WR/TE, WR/TE/RB. The list is a
depth mix or an air-yard distribution; one player gets zones, a heatmap or every
target. The heatmap runs green (less often) through amber to red (more often); against
the position average, red is more and green fewer. **Every target is exact in depth but
only one of three thirds in side**, because that is all play-by-play records, and every
chart says so.

**Query Builder.** The screener only. Games or seasons (combined was cut). No location,
result, betting line, opponent or team total filters. "Every game" or "Count of games
by player". Sorting only by columns the table shows.

October 2026 (mockup: https://claude.ai/artifact/8qYQTaqqGwvAZs9YyFAHfk, Option A
picked): the filtered stats lead the table, locked, and every column after them is the
reader's, edited in the leaderboard's Edit Columns slide-out (`cols=`). **Top** 5 / 10 /
25 / 50 / 100 / All (`top=`), which CSV follows too. **Export image** draws the table as
it reads on screen, sorted column shaded, at most **100 rows** (with All, the first 100,
and the dialog says "Top 100 of N"). Its title starts from the search ("Rookie seasons
by Target Share", or the example's name) and can be rewritten in the dialog; the
subtitle is always the search itself. A count of games keeps its own columns.

## Data

Two tables from play-by-play, 2009 on (`backend/app/models/plays.py`,
`pipeline/ingest_plays.py`, migration `311908bb9b96`):

- `play_targets`, one row per targeted pass. `receiver_id` has **no foreign key**: a
  target to a fullback or a two-way player is still one of the quarterback's targets.
- `player_run_lanes`, one row per player, game and run lane, with how each designed
  carry ended.

Both are replaced per game. The full backfill is ~310,000 and ~100,000 rows, about
90 MB with indexes (Supabase free tier is 500 MB). The Wednesday job refreshes the
current season; **history is a one-off**:

```bash
cd pipeline
DATABASE_URL=<production> .venv/bin/python ingest_plays.py --seasons $(seq 2009 2026)
```

The Query Builder reads no new table. It searches an in-memory numpy copy of
`player_stats`, loaded once per data version (`backend/app/query_builder.py`), because
an interactive screener asking Postgres would read the whole table on every change.

## Export

`frontend/src/utils/exportImage.js` renders the chart offscreen in the theme asked for,
inlines computed paint and remote images, and frames it: title, subtitle, the 2L mark,
a faint mark inside the plot (not on a table, where it would sit on the numbers), and a
footer with the wordmark, the URL and `@SecondLevelFF`. The URL is `constants/brand.js`,
`secondlevel.app`. Every export dialog has **Copy image** beside Download PNG, shown only
where the browser has the async clipboard and `ClipboardItem`.
