# Second Level — Claude Code Project Instructions

## Project Overview

Second Level is a **fantasy-first** NFL analytics web application. The goal is a clean, fast,
beautifully designed public-facing platform where fantasy managers come first: every stat is
framed around what it means for fantasy value, and the app answers fantasy questions (who to
start, who's earning opportunity, who's due to regress) as its primary job.

Advanced stats and general NFL data are still first-class — the depth is a core differentiator —
but they exist in service of the fantasy lens rather than alongside it. Think ESPN meets
nflfastR, led by fantasy: accessible enough for a casual fantasy player, deep enough for an
analytics nerd.

The product philosophy: free, fantasy-first advanced stats with fantasy-relevant framing baked
in from day one. Most NFL stats sites treat fantasy as an afterthought; we make it the default
view and the reason to come back.

**Long-term vision:** A platform as significant as Sleeper or Databallr, eventually
monetized through premium fantasy tools (league import, trade analyzer, waiver ranker),
B2B data licensing, and/or DFS tooling. With fun football knowledge games. None of that is in scope yet.

> **Key documents:** This file is the spec, scope, and conventions.
> [`ARCHITECTURE.md`](ARCHITECTURE.md) is the living map of *where everything lives* —
> every file and folder and what it controls, how the layers fit together, and a
> "where do I change…?" cheat sheet. Read it to orient in the codebase, and **keep it
> updated** as the project's structure changes (see the rule in "Notes for Claude Code").
> [`docs/ROADMAP.md`](docs/ROADMAP.md) holds the vision and milestone plan.

---

## Tech Stack

### Frontend
- **Framework:** React (Vite)
- **Styling:** Tailwind CSS
- **Charts/Visualizations:** Recharts (primary), D3.js (for custom visuals)
- **Routing:** React Router v6
- **State management:** React Query (server state), useState/useContext (UI state)
- **Package manager:** npm

### Backend
- **Framework:** FastAPI (Python)
- **ORM:** SQLAlchemy
- **Migrations:** Alembic
- **Package manager:** pip with requirements.txt (or uv if available)
- **Python version:** 3.11+

### Database
- **Primary:** PostgreSQL
- **Local:** PostgreSQL running locally
- **Hosted:** Supabase

### Data Pipeline
- **Primary library:** `nfl_data_py`
- **Language:** Python (standalone scripts in /pipeline)
- **Schedule:** Manual runs to start

### Hosting
- **Frontend:** Vercel
- **Backend:** Render or Railway
- **Database:** Supabase

---

## Project Structure

```
gridiron/
├── CLAUDE.md                  ← this file, always read first
├── README.md
├── .env.example               ← env var template, never commit .env
│
├── frontend/                  ← React app (completely standalone)
│   ├── public/
│   ├── src/
│   │   ├── components/        ← reusable UI components
│   │   │   ├── ui/            ← base components (buttons, inputs, tables)
│   │   │   └── charts/        ← reusable chart components
│   │   ├── pages/             ← top-level route pages
│   │   ├── hooks/             ← custom React hooks
│   │   ├── services/          ← API call functions (axios or fetch)
│   │   ├── utils/             ← formatters, helpers
│   │   ├── constants/         ← positions, seasons, metric definitions
│   │   └── App.jsx
│   ├── package.json
│   └── vite.config.js
│
├── backend/                   ← FastAPI app (completely standalone)
│   ├── app/
│   │   ├── main.py            ← FastAPI app entry point
│   │   ├── database.py        ← PostgreSQL connection, session management
│   │   ├── models/            ← SQLAlchemy ORM models
│   │   ├── schemas/           ← Pydantic request/response schemas
│   │   ├── routers/           ← API route handlers
│   │   │   ├── players.py
│   │   │   ├── teams.py
│   │   │   └── stats.py
│   │   └── utils/             ← shared backend utilities
│   ├── alembic/               ← database migrations
│   ├── requirements.txt
│   └── .env
│
└── pipeline/                  ← data ingestion scripts (standalone)
    ├── ingest_players.py
    ├── ingest_stats.py
    ├── ingest_schedules.py
    └── README.md              ← how to run the pipeline
```

---

## Database Schema

### Core Tables

> **Account tables (M5)** — `users`, `league_profiles`, `favorites`, `saved_views` —
> are defined in `backend/app/models/account.py` and documented in
> [`docs/design/M5-accounts-saved-state.md`](docs/design/M5-accounts-saved-state.md).
> They are a separate island: they reference `players`, nothing references them, and
> the pipeline never touches them. `users.user_id` is the Supabase Auth subject.

```sql
-- Teams
teams (
  team_id       SERIAL PRIMARY KEY,
  name          VARCHAR(100),        -- e.g. "Kansas City Chiefs"
  abbreviation  VARCHAR(5),          -- e.g. "KC"
  conference    VARCHAR(10),         -- "AFC" / "NFC"
  division      VARCHAR(20),         -- e.g. "AFC West"
  logo_url      VARCHAR(255),        -- nflverse's ESPN logo, hotlinked like headshots
  color         VARCHAR(7),          -- primary colour, tints the team page header
  color2        VARCHAR(7)           -- second colour: a game page draws one team in it when
                                     -- both share a primary (Bills and Rams are both blue)
)

-- Players
players (
  player_id     VARCHAR(50) PRIMARY KEY,  -- nfl_data_py player id
  name          VARCHAR(100),
  position      VARCHAR(5),               -- QB, RB, WR, TE
  team_id       INT REFERENCES teams(team_id),
  jersey_number INT,
  status        VARCHAR(20),              -- active, inactive, etc.
  headshot_url  VARCHAR(255),

  -- Roster bio (M6). load_players publishes 39 columns; these are the ones worth
  -- storing. Age is DERIVED from birth_date in the API, never stored.
  birth_date          DATE,
  height              INT,          -- inches
  weight              INT,          -- pounds
  college_name        VARCHAR(100),
  college_conference  VARCHAR(100),
  draft_year          INT,
  draft_round         INT,
  draft_pick          INT,
  draft_team          VARCHAR(10),  -- deliberately NOT a FK: may name a defunct code
  rookie_season       INT,
  years_of_experience INT
)

-- Games
games (
  game_id       VARCHAR(50) PRIMARY KEY,  -- nfl_data_py game id
  season        INT,
  week          INT,
  season_type   VARCHAR(20),              -- REG, POST
  home_team_id  INT REFERENCES teams(team_id),
  away_team_id  INT REFERENCES teams(team_id),
  home_score    INT,                      -- NULL until played
  away_score    INT,
  game_date     DATE,
  -- Kickoff as the league quotes it (M10): a naive time that ALWAYS means Eastern.
  -- Surfaces render it with an explicit "ET". The weekday is deliberately NOT stored —
  -- it is a pure function of game_date, and a second representation is a second way to
  -- be wrong. Present from 2000; the feed carries no kickoff for 1999.
  kickoff_time  TIME,

  -- Betting market (M6). Same load_schedules feed, populated for finished games
  -- (closing lines) AND upcoming ones — which is why the Vegas board needs no odds
  -- API. NULL past ~13 weeks out: unpriced, not missing. Implied team totals are
  -- DERIVED at query time (total/2 ± spread/2), never stored.
  spread_line    FLOAT,   -- home team's perspective: positive = home favoured
  total_line     FLOAT,
  home_moneyline INT,
  away_moneyline INT,
  over_odds      INT,
  under_odds     INT,

  -- Game context (M6)
  stadium       VARCHAR(100),        -- October 2026, for the game pages
  roof          VARCHAR(20),
  surface       VARCHAR(20),
  div_game      BOOLEAN
)

-- Player Stats (one row per player per game)
player_stats (
  stat_id           SERIAL PRIMARY KEY,
  player_id         VARCHAR(50) REFERENCES players(player_id),
  game_id           VARCHAR(50) REFERENCES games(game_id),
  team_id           INT REFERENCES teams(team_id),
  season            INT,
  week              INT,
  season_type       VARCHAR(20),

  -- General Stats
  passing_yards     INT,
  passing_tds       INT,
  interceptions     INT,
  completions       INT,
  attempts          INT,
  rushing_yards     INT,
  rushing_tds       INT,
  carries           INT,
  receiving_yards   INT,
  receiving_tds     INT,
  receptions        INT,
  targets           INT,
  fumbles           INT,
  fumbles_lost      INT,

  -- Advanced Stats
  epa                       FLOAT,   -- Expected Points Added
  cpoe                      FLOAT,   -- Completion % Over Expected (QB)
  air_yards                 FLOAT,   -- Total air yards on targets
  air_yards_share           FLOAT,   -- Share of team air yards
  target_share              FLOAT,   -- Share of team targets
  racr                      FLOAT,   -- Receiver Air Conversion Ratio
  wopr                      FLOAT,   -- Weighted Opportunity Rating
  snap_count                INT,
  snap_share                FLOAT,   -- % of team snaps played
  yards_after_catch         FLOAT,   -- YAC
  adot                      FLOAT,   -- Average Depth of Target
  passer_rating             FLOAT,
  rushing_epa               FLOAT,
  receiving_epa             FLOAT,
  red_zone_rush_share       FLOAT,   -- Share of team red zone rushing attempts
  red_zone_rush_attempts    INT,     -- Red zone rushing attempts
  red_zone_targets          INT,     -- Targets inside the red zone
  rush_att_inside_10        INT,     -- Rushing attempts inside the opponent's 10
  rush_att_inside_5         INT,     -- Rushing attempts inside the opponent's 5
  rush_att_inside_2         INT,     -- Rushing attempts inside the opponent's 2
  rush_attempt_share        FLOAT,   -- Share of team rushing attempts
  opportunity_share         FLOAT,   -- Share of team (carries + targets)
  market_share              FLOAT,   -- Share of team yards from scrimmage
  targets_per_route_run     FLOAT,   -- Targets divided by routes run
  slot_snaps                INT,     -- Snaps from slot alignment (always NULL — no free source)
  routes_run                INT,     -- Pass-play participation (see M2 design doc); the
                                     -- season in progress is CHARTED routes, hand-loaded
                                     -- by ingest_routes.py
  route_participation       FLOAT,   -- % of team pass plays player ran a route
  unrealized_air_yards      FLOAT,   -- Air yards on incompletions (lost opportunity)
  yards_per_route_run       FLOAT,   -- Receiving yards divided by routes run
  yards_per_target          FLOAT,   -- Receiving yards divided by targets
  yards_per_reception       FLOAT,   -- Receiving yards divided by receptions

  -- Expected Stat Components (model estimates from nflverse ffopportunity)
  -- NOTE: store expected *components*, never expected fantasy points. Expected
  -- fantasy points are computed by the scoring engine from these components and the
  -- per-request scoring config, exactly like actual points — so the two are always
  -- comparable in the user's own league scoring.
  passing_yards_exp         FLOAT,
  passing_tds_exp           FLOAT,
  interceptions_exp         FLOAT,
  rushing_yards_exp         FLOAT,
  rushing_tds_exp           FLOAT,
  receiving_yards_exp       FLOAT,
  receiving_tds_exp         FLOAT,
  receptions_exp            FLOAT,
  two_point_conv_exp        FLOAT,
  passing_first_downs_exp   FLOAT,   -- M12
  rushing_first_downs_exp   FLOAT,
  receiving_first_downs_exp FLOAT,
  completions_exp           FLOAT,

  -- First downs and sacks (M12). In load_player_stats since 1999 and never read
  -- until the leaderboard rebuild — which retires the old claim that no free feed
  -- publishes sacks per player.
  passing_first_downs       INT,
  rushing_first_downs       INT,
  receiving_first_downs     INT,
  sacks_suffered            INT,
  sack_fumbles_lost         INT,

  -- Pro Football Reference advanced stats (M12). 2018+. The only free source for what
  -- the DEFENSE did to the play. Percentages arrive as 0-1 fractions — the opposite
  -- of NGS, where half of them arrive 0-100.
  pressure_rate               FLOAT,
  times_blitzed               INT,
  bad_throw_rate              FLOAT,
  drops_by_receivers          INT,
  rush_yards_before_contact   INT,   -- the offensive line
  rush_yards_after_contact    INT,   -- the back
  rush_broken_tackles         INT,
  receiving_drops             INT,
  rec_broken_tackles          INT,
  passer_rating_when_targeted FLOAT,

  -- Next Gen Stats (M11). Player-tracking derivatives, from nflverse's scrape of
  -- nextgenstats.nfl.com. 2016+, and only for players NGS qualifies. The ngs_ prefix
  -- is load-bearing: NGS publishes its OWN cpoe and its own depth of target, and they
  -- are different numbers from the cpoe/adot above, which come from play-by-play.
  ngs_pass_time_to_throw                    FLOAT,
  ngs_pass_completed_air_yards              FLOAT,
  ngs_pass_intended_air_yards               FLOAT,
  ngs_pass_air_yards_differential           FLOAT,
  ngs_pass_aggressiveness                   FLOAT,   -- share thrown into tight coverage
  ngs_pass_air_yards_to_sticks              FLOAT,
  ngs_pass_expected_completion_pct          FLOAT,
  ngs_pass_completion_pct_above_expectation FLOAT,   -- NGS's CPOE, not ours
  ngs_rec_cushion                           FLOAT,
  ngs_rec_separation                        FLOAT,
  ngs_rec_intended_air_yards                FLOAT,
  ngs_rec_pct_share_intended_air_yards      FLOAT,
  ngs_rec_catch_pct                         FLOAT,
  ngs_rec_yac                               FLOAT,
  ngs_rec_expected_yac                      FLOAT,
  ngs_rec_yac_above_expectation             FLOAT,
  ngs_rush_efficiency                       FLOAT,   -- distance travelled / yards; LOWER is better
  ngs_rush_time_to_los                      FLOAT,   -- LOWER is better
  ngs_rush_pct_attempts_eight_defenders     FLOAT,
  ngs_rush_expected_yards                   FLOAT,   -- a TOTAL, summed
  ngs_rush_yards_over_expected              FLOAT,   -- a TOTAL, summed
  ngs_rush_yards_over_expected_per_att      FLOAT,
  ngs_rush_pct_over_expected                FLOAT,

  -- Fantasy Stats
  fantasy_points_ppr        FLOAT,
  fantasy_points_half       FLOAT,
  fantasy_points_std        FLOAT,

  -- NOTE: fantasy_ppg_ppr, fantasy_ppg_half, fantasy_ppg_std, and routes_run_per_game
  -- are SEASON-LEVEL derived metrics. Do NOT store these as columns in this per-game table.
  -- Compute and expose them via the API by aggregating player_stats rows, not as stored columns.

  UNIQUE(player_id, game_id)
)

-- Depth charts (M6.2). CURRENT STATE, not history: one row per player from the
-- newest snapshot. The feed publishes ~150 snapshots a season; keeping only the
-- newest is reversible, since nflverse retains them all and a change-log could be
-- backfilled later. Because it is current state, the ingest REPLACES each team's
-- rows rather than upserting — a cut player stops appearing in the feed instead of
-- appearing with a worse rank, so an upsert would leave him at WR3 forever.
depth_chart_entries (
  season       INT,
  team_id      INT REFERENCES teams(team_id),
  player_id    VARCHAR(50) REFERENCES players(player_id),
  pos_abb      VARCHAR(5),    -- QB | RB | WR | TE (project scope; the feed has all 53)
  pos_rank     INT,           -- depth at that position; 1 = starter. "WR2" is a claim
                              -- about targets, which is why this is the fantasy number
  pos_slot     INT,           -- alignment slot; stored because it is free. NOT a
                              -- substitute for the slot snaps no free source provides
  pos_grp      VARCHAR(30),
  pos_name     VARCHAR(50),
  snapshot_at  TIMESTAMPTZ,   -- the "as of" every surface shows
  PRIMARY KEY (season, team_id, player_id, pos_abb)
)

-- Consensus expert rankings (M6.1) — the market half of the Draft Value Board.
-- RANKINGS, NOT PROJECTIONS: load_ff_rankings publishes ECR + dispersion, never
-- projected points and never ADP. A rank is frozen in someone else's scoring and
-- cannot be recomputed, which is why it is shown as the market's opinion and
-- contrasted with our valuation rather than restated in the user's scoring. The
-- `projections` table the roadmap planned stays UNBUILT until there is a real
-- projection source (ours, or a user's).
player_rankings (
  player_id      VARCHAR(50) REFERENCES players(player_id),
  source         VARCHAR(30),   -- 'fantasypros'. Multi-source from day one.
  ranking_type   VARCHAR(40),   -- redraft-overall | redraft-op | dynasty-overall | ...
  season         INT,
  week           INT,           -- 0 = draft ranking (a PK column cannot be NULL)
  scraped_at     DATE,          -- in the KEY: the upstream file is a snapshot
                                -- overwritten in place, so history accrues only from
                                -- our first ingest and is NOT backfillable
  ecr              FLOAT,       -- expert consensus rank
  sd               FLOAT,       -- how much the experts disagree
  best             INT,
  worst            INT,
  rank_delta       FLOAT,
  player_owned_avg FLOAT,
  PRIMARY KEY (player_id, source, ranking_type, season, week, scraped_at)
)

-- A user's own ranking board (M9) — uploaded from a CSV, or built in the editor.
-- ⚠️ RLS-locked in migration 0fd5c30c9287, like every table holding user data.
-- A *global* source is deliberately NOT here: FantasyPros and the dropped expert
-- boards are rows in player_rankings, which was multi-source from day one.
ranking_boards (
  board_id     UUID PRIMARY KEY,
  user_id      UUID REFERENCES users(user_id) ON DELETE CASCADE,
  name         VARCHAR(60),
  ranking_type VARCHAR(40),   -- same vocabulary as player_rankings.ranking_type
  origin       VARCHAR(20),   -- 'upload' | 'custom'
  seeded_from  VARCHAR(60),   -- provenance; free text, survives its parent's deletion
  created_at   TIMESTAMPTZ,
  updated_at   TIMESTAMPTZ,
  UNIQUE(user_id, name)
)

-- rank is stored DENSELY and rewritten wholesale on every save. A board is edited by
-- dragging, so the unit of change is the board, not the row — a partial update has no
-- meaning here, and an upsert would leave a removed player on the board forever.
ranking_board_entries (
  board_id   UUID REFERENCES ranking_boards(board_id) ON DELETE CASCADE,
  player_id  VARCHAR(50) REFERENCES players(player_id),
  rank       INT,
  tier       INT,           -- the user's own grouping; optional
  note       VARCHAR(200),
  PRIMARY KEY (board_id, player_id)
)

-- Finished mock drafts (M9). IN-PROGRESS mocks are not here: the room runs in the
-- browser and mirrors to localStorage, so a mock never requires an account.
mock_drafts (
  mock_id        UUID PRIMARY KEY,
  user_id        UUID REFERENCES users(user_id) ON DELETE CASCADE,
  scoring_spec   VARCHAR(500),  -- the same spec strings the URL carries (M5 pattern)
  league_spec    VARCHAR(200),
  teams          INT,
  rounds         INT,
  draft_slot     INT,           -- 1-based; the user's seat
  bot_source     VARCHAR(60),   -- a global source id, or "board:<uuid>". NOT a FK
  bot_randomness FLOAT,         -- 0 = strict board order, 1 = maximum chaos
  -- Stored as the grade WAS GIVEN, never recomputed on read: replacement level moves
  -- as data lands, and a history that silently re-grades itself is not a history.
  grade_vorp     FLOAT,
  grade_rank     INT,
  created_at     TIMESTAMPTZ
)

mock_draft_picks (
  mock_id     UUID REFERENCES mock_drafts(mock_id) ON DELETE CASCADE,
  pick_number INT,            -- 1-based overall
  round       INT,
  team_slot   INT,
  player_id   VARCHAR(50) REFERENCES players(player_id),
  is_user     BOOLEAN,
  auto        BOOLEAN,        -- kept so a bad grade reads as "I autopicked four times"
  PRIMARY KEY (mock_id, pick_number)
)

-- Team sums for the team pages and team leaderboards (September 2026). SUMS ONLY,
-- never rates: every rate is Σnumerator / Σdenominator over the weeks a request picks,
-- so a week filter is exact. side 'o' is the team's own plays, 'd' is opponents' plays
-- against it, which is all a defense's numbers are. Pass-depth and run-lane buckets are
-- columns (depth_{behind,short,intermediate,deep}_*, lane_{left_end..right_end}_*).
-- Full column list in backend/app/models/team_game_stats.py.
team_game_stats (
  team_id      INT REFERENCES teams(team_id),
  game_id      VARCHAR(50) REFERENCES games(game_id),
  side         VARCHAR(1),    -- 'o' | 'd'
  opponent_id  INT REFERENCES teams(team_id),
  season INT, week INT, season_type VARCHAR(20),
  plays FLOAT, dropbacks FLOAT, designed_runs FLOAT, epa FLOAT, successes FLOAT, ...
  -- from snap counts (2013+): snaps, and the snaps backs, tight ends and receivers
  -- played, plus backs' snaps beyond one per snap (the snaps with a second back)
  snaps FLOAT, back_snaps FLOAT, te_snaps FLOAT, wr_snaps FLOAT, two_back_snaps FLOAT,
  PRIMARY KEY (team_id, game_id, side)
)

-- Offensive personnel groupings per game, from participation (2016+, a season behind).
team_personnel (
  team_id INT, game_id VARCHAR(50), grouping VARCHAR(4),   -- '11', '12', '21', ...
  season INT, week INT, season_type VARCHAR(20),
  plays FLOAT, dropbacks FLOAT, epa FLOAT, successes FLOAT, yards FLOAT,
  PRIMARY KEY (team_id, game_id, grouping)
)

-- The season in progress's personnel, which participation does not reach. Hand-supplied
-- as season-to-date totals (pipeline/ingest_personnel.py, files gitignored), so it cannot
-- be split into games: a team window uses it only if it holds every game it counts, and
-- a narrower window shows a dash. Stored as the file states it; each newer file replaces
-- the older one team by team.
team_personnel_season (
  team_id INT, season INT, season_type VARCHAR(20), grouping VARCHAR(4),
  through_week INT,          -- the last week the totals include
  plays FLOAT,
  share FLOAT,               -- of every offensive play, including groupings not listed
  epa_per_play FLOAT,        -- NULL where the file withholds it (under 20 plays)
  success_rate FLOAT,
  PRIMARY KEY (team_id, season, season_type, grouping)
)

-- Head coach and coordinators by season, from the hand-kept
-- pipeline/data/staff/team_staff.csv. Each role is a JSON list of [name, note], in
-- order, so an in-season change keeps both people.
team_staff (
  team_id INT, season INT,
  head_coach JSON, offensive_coordinator JSON, defensive_coordinator JSON,
  PRIMARY KEY (team_id, season)
)

-- Target distribution by pass depth and direction (M4).
-- A different grain from player_stats, which is why it is its own table: air_yards is
-- stored there as a per-game total, and a total cannot be un-summed into buckets.
-- Direction is stored even though the shipped chart sums it away — it is one extra
-- group key on a play-by-play pass we already make, and adding it later would mean a
-- second migration and a second full backfill.
player_target_depth (
  player_id       VARCHAR(50) REFERENCES players(player_id),
  game_id         VARCHAR(50) REFERENCES games(game_id),
  depth_bucket    VARCHAR(20),   -- behind_los | short_0_9 | intermediate_10_19 | deep_20_plus
  direction       VARCHAR(10),   -- left | middle | right
  season          INT,
  week            INT,
  season_type     VARCHAR(20),
  targets         INT,
  receptions      INT,
  receiving_yards INT,
  receiving_tds   INT,
  air_yards       INT,
  PRIMARY KEY (player_id, game_id, depth_bucket, direction)
)

-- Every targeted pass (Explore, September 2026). The only play-grain table: the
-- passing network, the target heatmaps and "every target" need the play itself, and
-- aggregate it at query time for any weeks and situation. 2009 on (receivers are named
-- on incompletions from then). Replaced per game, never upserted.
play_targets (
  game_id       VARCHAR(50) REFERENCES games(game_id),
  play_id       INT,
  season INT, week INT, season_type VARCHAR(20),
  team_id       INT REFERENCES teams(team_id),   -- the offense
  passer_id     VARCHAR(50),   -- deliberately NOT a FK, and nor is receiver_id: a target to
  receiver_id   VARCHAR(50),   -- a fullback or two-way player is still one of the QB's targets
  air_yards     SMALLINT,      -- NULL (never 0) when play-by-play gives no depth
  location      VARCHAR(6),    -- left | middle | right: a third, not a spot
  complete BOOLEAN, touchdown BOOLEAN, interception BOOLEAN, first_down BOOLEAN,
  yards SMALLINT, yards_after_catch SMALLINT, epa FLOAT, down SMALLINT, yardline_100 SMALLINT,
  PRIMARY KEY (game_id, play_id)
)

-- A player's designed runs per game and run lane (le/lt/lg/mid/rg/rt/re/unknown), and
-- how each ended: stuffed (0 or less), short (1-3), medium (4-9), explosive (10+).
-- Scrambles and kneels are not designed runs. Replaced per game.
player_run_lanes (
  player_id  VARCHAR(50) REFERENCES players(player_id),
  game_id    VARCHAR(50) REFERENCES games(game_id),
  lane       VARCHAR(8),
  season INT, week INT, season_type VARCHAR(20),
  carries INT, yards INT, successes INT, first_downs INT, touchdowns INT,
  stuffed INT, short INT, medium INT, explosive INT,
  PRIMARY KEY (player_id, game_id, lane)
)

-- The player page's charting (November 2026). Both replaced per game, by
-- pipeline/ingest_charting.py. A route is the targeted receiver's on a stored target
-- (join play_targets for who threw and caught); participation trails a season, so the
-- season in progress has none until February. FTN charting is weekly, 2025 on (its only
-- reader joins game_plays). Credit FTN Data via nflverse.
play_routes (
  game_id VARCHAR(50) REFERENCES games(game_id), play_id INT,
  season INT, week INT, season_type VARCHAR(20),
  route VARCHAR(20),            -- the feed's own name: GO, IN/DIG, HITCH/CURL, ...
  PRIMARY KEY (game_id, play_id)
)
play_charting (
  game_id VARCHAR(50) REFERENCES games(game_id), play_id INT,
  season INT, week INT, season_type VARCHAR(20),
  play_action BOOLEAN, screen BOOLEAN, rpo BOOLEAN, motion BOOLEAN, no_huddle BOOLEAN,
  qb_location VARCHAR(2),       -- S shotgun, U under center, P pistol
  backfield SMALLINT,           -- players in the backfield; 0 is an empty backfield
  PRIMARY KEY (game_id, play_id)
)

-- The game pages (October 2026), 2025 on (FIRST_GAME_PAGE_SEASON, a scope decision mirrored
-- in pipeline/seasons.py, backend/app/models/game_detail.py and frontend constants). Every
-- play of a game, for the score by quarter, the win probability, the scoring plays and the
-- play-by-play. Replaced per game, never upserted. ~47,000 plays a season.
game_plays (
  game_id VARCHAR(50) REFERENCES games(game_id), play_id INT,
  season INT, week INT, season_type VARCHAR(20),
  sequence INT,                 -- play-by-play's order; play_id is not always monotonic
  quarter SMALLINT, clock VARCHAR(5), quarter_seconds SMALLINT,   -- quarter 5+ is overtime
  team_id INT REFERENCES teams(team_id),   -- the offense
  drive SMALLINT, down SMALLINT, distance SMALLINT, yardline VARCHAR(10), yardline_100 SMALLINT,
  play_type VARCHAR(20), description TEXT,  -- play-by-play's own text, shortened by the API
  yards SMALLINT, epa FLOAT, success BOOLEAN, is_pass BOOLEAN, is_rush BOOLEAN,
  touchdown BOOLEAN, turnover BOOLEAN, penalty BOOLEAN,
  home_wp FLOAT, home_wp_post FLOAT,       -- SPREAD-ADJUSTED home win probability, before/after
  home_score SMALLINT, away_score SMALLINT, -- the running score after the play
  score_type VARCHAR(4),                    -- TD | FG | XP | 2PT | SAF | DEF2, scoring plays only
  score_team_id INT REFERENCES teams(team_id),
  -- Who was on the play and what each was credited with, so a recap prices every play in
  -- any scoring (points by quarter on the box score). No foreign keys, like play_targets.
  passer_id VARCHAR(50), rusher_id VARCHAR(50), receiver_id VARCHAR(50), fumble_lost_id VARCHAR(50),
  passing_yards SMALLINT, rushing_yards SMALLINT, receiving_yards SMALLINT,   -- NULL where the role is absent
  complete BOOLEAN, interception BOOLEAN, pass_touchdown BOOLEAN, rush_touchdown BOOLEAN,
  two_point BOOLEAN,                        -- a successful conversion, 2 to each player on it
  PRIMARY KEY (game_id, play_id)
)

-- Every possession. Yard lines from the offense's OWN goal line, so every drive runs one way.
game_drives (
  game_id VARCHAR(50) REFERENCES games(game_id), drive SMALLINT,
  season INT, week INT, season_type VARCHAR(20), team_id INT REFERENCES teams(team_id),
  quarter SMALLINT, clock VARCHAR(5), elapsed INT,   -- game seconds before the drive began
  start_yardline SMALLINT, end_yardline SMALLINT, plays SMALLINT, yards SMALLINT,
  first_downs SMALLINT, seconds SMALLINT, result VARCHAR(30), points SMALLINT, started_by VARCHAR(40),
  PRIMARY KEY (game_id, drive)
)

-- Each team's weekly injury report, for the previews. Current state per team-week, so
-- replaced, never upserted. player_id has NO foreign key: the report names linemen.
injury_reports (
  season INT, season_type VARCHAR(20), week INT, team_id INT REFERENCES teams(team_id),
  player_id VARCHAR(50), name VARCHAR(100), position VARCHAR(10),
  status VARCHAR(30),           -- Out / Doubtful / Questionable; NULL = practice report only
  injury VARCHAR(60), practice_status VARCHAR(60),
  PRIMARY KEY (season, season_type, week, team_id, player_id)
)
```

---

## Data Scope

- **Seasons:** **2009** through the current season (regular season + playoffs).
  **Computed, never hardcoded** (`pipeline/seasons.py`, `GET /api/v1/seasons`). The
  schedule runs a season ahead of the stats for most of the year — 2026 fixtures and
  betting lines are loaded while 2025 is still the newest season with stats
- ⚠️ **The floor is 2009 because that is where the *fantasy* questions become
  answerable**, not because a feed starts there (M8 went back to 1999, which is where
  play-by-play starts; migration `85d024666c8f` dropped 1999–2008 in September 2026).
  Targets are unrecoverable 2003–2008 — play-by-play names a receiver only on
  completions — and the expected-points model has no usable receiving side until 2009.
  So target share, WOPR, depth of target, expected points and every Insight score built
  on them were blank in a third of the stat lines we stored. **Widening scope again is
  one constant plus a backfill** (`FIRST_SEASON`, mirrored in `backend/app/availability.py`
  and `frontend/src/constants/index.js`), and the availability windows for those seasons
  are deliberately still in both `availability.py` files so it would be safe
- ⚠️ **Depth of coverage still varies above the floor, and the feeds don't say so** (M8).
  The box score, fantasy points, EPA, expected points and all rushing detail reach 2009;
  snaps start 2013, routes 2016–2025 (the participation feed lags a season, it is not
  discontinued — the season in progress is hand-loaded weekly, see `ingest_routes.py`),
  Next Gen Stats 2016, Pro Football Reference 2018. Every window is measured and lives
  in `availability.py` (pipeline *and* backend — mirrored). See
  [`docs/design/M8-historical-depth.md`](docs/design/M8-historical-depth.md)
- **Positions:** QB, RB, WR, TE
- **Source:** `nfl_data_py` (wraps nflverse data)

### Metric Categories

**General**
- Passing: yards, TDs, INTs, completions, attempts, passer rating
- Rushing: yards, TDs, carries, fumbles
- Receiving: yards, TDs, receptions, targets

**Advanced**
- EPA (Expected Points Added)
- CPOE (Completion Percentage Over Expected)
- Air yards, air yards share, ADOT
- Target share
- RACR (Receiver Air Conversion Ratio)
- WOPR (Weighted Opportunity Rating)
- Snap count / snap share
- Yards after catch (YAC)
- Rushing EPA
- Red Zone Rushing Share
- Red Zone Rushing Attempts
- Red Zone Targets
- Rushing Attempts Inside 10 / 5 / 2
- Rush Share, Opportunity Share, Market Share
- Targets Per Route Run
- Slot Snaps
- Routes Run
- Routes Run Per Game
- Route Participation
- Unrealized Air Yards
- Yards Per Route Run
- Yards Per Target
- Yards Per Reception
- High-Value Touches / Game — `(red_zone_targets + rush_att_inside_5) / games`
- Touches Per Snap — `(targets + carries) / snap_count`
- Target distribution by pass depth (behind LOS / 0–9 / 10–19 / 20+) and direction

**Fantasy**
- Fantasy points (PPR, Half-PPR, Standard, or any custom league scoring)
- Fantasy points per game (PPR, Half-PPR, Standard, or any custom league scoring)
- Expected fantasy points + expected PPG (scoring-aware, from expected components)
- Points over expected (actual − expected)

**Composite** (M4 — a registry `formula` string evaluated by `app/custom_metrics.py`.
The same engine can serve user-composed metrics via a `custom=` request config, but
that builder UI is deferred. See
[`docs/design/M4-exploration-viz.md`](docs/design/M4-exploration-viz.md))
- Any weighted sum of registry metrics over an optional divisor, e.g.
  `0.6*target_share+0.4*rush_attempt_share` or `fantasy_points/snap_count`
- Aggregated **first**, then combined — `Σyards / Σtargets`, never the mean of
  per-game ratios

**Insight** (M3 — derived at query time from a scoring config *and* a league config;
no stored columns. See [`docs/design/M3-fantasy-intelligence.md`](docs/design/M3-fantasy-intelligence.md))
- ⚠️ **VORP, VORP per game, expected VORP and replacement level are computed but NOT
  SURFACED.** They were pulled from every board, the player page and the nav before
  launch (September 2026). The engine in `app/intelligence.py` still produces them and
  `/stats/intelligence` still returns them — the draft board, hidden for the same
  launch, is built on expected VORP — so bringing them back is a frontend change. Do
  not add a `vorp*` column to a board without asking
- ⚠️ **The Insight menu and its three boards (Opportunity Rating, Buy Low, Sell High) were
  removed in November 2026**, along with `/insight/*` (every path redirects, see
  `RETIRED_PAGES` and `RETIRED_INSIGHT_BOARDS` in `App.jsx`). The scores below are still
  computed by `/stats/intelligence`, which serves every leaderboard tab, and Opportunity
  Rating still shows on the home page's My Players card. Do not bring a board back
  without asking
- Fantasy Opportunity Rating (0–100)
- Positive-Regression Index (0–100, buy-low)
- Sell-High Index (0–100)
- TDs over expected, Efficiency vs career baseline, Usage trend

---

## MVP Feature Scope

> **The detailed, prioritized plan lives in [`docs/ROADMAP.md`](docs/ROADMAP.md)** —
> vision, differentiators, architecture spines, and per-milestone work. This section
> is the summary; keep the two in sync.

### Phase 1 — Shipped (the base stats platform)
1. Data ingestion pipeline (nflreadpy → PostgreSQL)
2. FastAPI endpoints for player stats, team stats, filtering
3. React frontend scaffold with routing and layout
4. Player stats leaderboard (filterable by position/season/week/metric)
5. Individual player profile page (stat line per game, season totals, charts)
6. Team leaderboard page
7. Basic search (find a player by name)

### Near-term — Fantasy-First Build (current focus)
Build order per ROADMAP. **Build the foundation before the features on top of it.**
- **M1 — Scoring & Metric Foundation** (✅ SHIPPED): scoring-aware fantasy engine (compute
  fantasy points from a per-request scoring config, not stored columns) + a single
  metric registry. Ships custom league scoring on the leaderboard.
- **M2 — Expanded Metrics & Expected Points** (✅ SHIPPED): scoring-aware expected
  fantasy points (`load_ff_opportunity` components through the same engine as actual
  points), market share (rush / opportunity / yards), rush attempts inside 10/5/2, and
  the snap + route usage columns that had been left NULL.
- **M3 — Fantasy Intelligence** (✅ SHIPPED): VORP, Fantasy Opportunity Rating,
  Positive-Regression Index, Sell-High Index — all computed at query time from
  percentile ranks within a position pool. Introduced **league context** (size +
  starting lineup) as a second per-request config alongside scoring, because value has
  to be measured against a league-specific replacement level.
- **M4 — Exploration & Viz** (✅ SHIPPED): a **curated** scatter builder (19 pre-canned
  charts across six position groups, players drawn as headshot bubbles), comparison
  builder (≤5 players: lead-margin table + trend + radar), enhanced player pages
  (usage-share and depth-of-target charts), and CSV export everywhere. The
  custom-metric **engine** ships (it evaluates the registry's `composite` metrics); its
  builder **UI** is deferred, as is PNG export until there's a brand to watermark with.

- **M5 — Accounts & Saved State** (✅ SHIPPED): email sign-in — **password *or* magic
  link**, no third-party account needed — via Supabase Auth, with
  FastAPI verifying the token and owning all account data. Ships a **favorites
  watchlist** (star, filter, "My Players" tile) and **saved views** (any board,
  scatter, or comparison, stored as its route + query string). It also shipped
  **multiple named league profiles**, ⚠️ **cut from the UI before launch** along with
  custom scoring — the `/me/league-profiles` endpoints and their table survive,
  uncalled. **Nothing is gated** —
  accounts are a sync/naming layer over the existing URL + `localStorage` state, and
  the URL still outranks the account so shared links never lie.

### Later phases (see ROADMAP for detail)
- **M6 — New data domains** (✅ SHIPPED): opened with a **season-readiness** slice, because
  M1–M5 all describe completed seasons and every M6 domain is perishable — 2026 ingested,
  season defaults computed rather than hardcoded, and the pipeline moved to a **scheduled
  GitHub Action**. Then a **Draft Value Board** (consensus ECR vs *our* expected-points
  VORP rank, and the gap between them), **depth charts + new team pages**
  (`/teams/:teamId`), **strength of schedule** (points allowed, scoring-aware), and a
  **Vegas board** (no odds API needed — `load_schedules` ships forward lines). Consensus
  is a *ranking*, not a projection: `player_rankings`, and no `projections` table until
  there is a projection. Full plan in
  [`docs/design/M6-new-data-domains.md`](docs/design/M6-new-data-domains.md) — **read it
  before building any of this.**
- **M9 — Draft** (✅ SHIPPED, ahead of M7 — draft season is now): a **Draft ▾** surface
  with Rankings, a Mock Draft room, and the Value Board moved in from Insight. The
  default board is the **market**, not us; our valuation is the column beside it. Users
  bring their own boards by CSV or build them here (an account is needed to *keep* a
  board, never to read one). In-season the page becomes a **weekly** board — there is
  deliberately no rest-of-season ranking, because no free source publishes one. Full
  plan in [`docs/design/M9-draft.md`](docs/design/M9-draft.md).
- **M7 — Games & growth**: player guessing games built as **one puzzle engine** (a mode
  is a generator + a renderer; date-seeded daily puzzle, server-side grading) rather
  than N client-side quizzes. Shortlist: Higher or Lower → Rank 'Em + Guess the Number
  → Odd One Out → Stat-Line Wordle → Poeltl-style Guessr. Plus EPA draft and mock draft
  simulator. Full option set, backlog, and rejected ideas in
  [`docs/design/M7-games.md`](docs/design/M7-games.md) — **read it before building any
  game**, and add new ideas there rather than losing them in a conversation.
- **Dream**: trade calculator (on VORP), Second Level + user-generated projection models,
  survivor pool, dynasty value + league import.

### Out of Scope — Do Not Build Yet
- Paywall / subscription system
- Native mobile app
- Email alerts
- Admin dashboard
- Route trees drawn from tracking data (no free data source — see ROADMAP "Cut ideas")
- Homemade projection models right now (consensus-first; own model is a later Dream item)

---

## API Design Principles

- All endpoints prefixed with `/api/v1/`
- Always return JSON
- Use query params for filtering: `?season=2024&week=1&position=WR`
- Paginate list endpoints: `?limit=50&offset=0`
- Return snake_case field names
- Include metadata in list responses: `{ data: [...], total: 100, page: 1 }`

### Key Endpoints (target)
```
GET /api/v1/players                          ← list/search players. ?player_ids= (M10)
                                               resolves a known list in one call
GET /api/v1/players/{player_id}              ← player profile
GET /api/v1/players/{player_id}/stats        ← player game log. Each line carries its
                                               weekly finish (position_rank /
                                               pool_size), in the request's scoring
GET /api/v1/players/{player_id}/intelligence ← M3 scores + explanation breakdown
GET /api/v1/players/{player_id}/target-depth ← M4 targets by pass depth

# The tabbed player page (November 2026). All public, all through cached_response.
GET /api/v1/players/index                    ← every QB/RB/WR/TE since 2009 for the dashboard's
                                               search, as arrays in `fields` order. Declared
                                               before /{player_id}
GET /api/v1/players/{player_id}/weekly-ranks ← each game's stats ranked among everyone at the
                                               position that week. stats=, season=, scoring=
GET /api/v1/players/{player_id}/by-quarterback ← his games by the QB with the most attempts,
                                               season by season, as sums
GET /api/v1/players/{player_id}/splits       ← game splits + situation splits (2025 on, FTN's
                                               play type and formation where loaded)
GET /api/v1/players/{player_id}/next-game    ← the next fixture, this week's consensus, and
                                               what that defense allowed to his position
GET /api/v1/players/{player_id}/carries      ← every designed run by yards gained (2025 on)
GET /api/v1/players/{player_id}/routes       ← targets by route, role=receiver|passer
                                               (/career gains percentiles=, lines=, line_rank=)
GET /api/v1/stats/week-leaders               ← the week just played's top scorers at each
                                               position (the Player Dashboard)
GET /api/v1/stats/leaderboard                ← filterable leaderboard. M12 adds
                                               percentiles= (comma-separated metric
                                               ids to rank, each within that player's
                                               own position for the season), team=,
                                               positions= (multi), weeks= (an explicit
                                               set, e.g. '3,7,12')
GET /api/v1/stats/intelligence               ← M3 Insight board (VORP / FOR / buy /
                                               sell). Also serves every player
                                               leaderboard tab. Takes the
                                               same M12 percentiles=/team=/positions=/
                                               weeks= params, plus ranks= (M13): a
                                               positional rank per metric (1 = best),
                                               from the same pool as the percentile,
                                               with rank_pools (what each rank is out
                                               of). where=metric:min:max,... (November
                                               2026) filters the rows after scoring,
                                               never the pools; order=asc|desc;
                                               require_minimum=true keeps only players
                                               at their position's rate minimum (the
                                               board's Qualified chip). Every row
                                               carries `minimum` and, with percentiles,
                                               `as_if` (see app/qualifiers.py)
GET /api/v1/stats/vegas                      ← M6 one week's market: players ranked by
                                               implied team total, or the slate.
                                               view=players|games
GET /api/v1/stats/sos                        ← M6 strength of schedule: points allowed
                                               by position, in your scoring. 0-100,
                                               higher is harder. Windows: full | ros |
                                               next4 | playoffs
GET /api/v1/stats/draft-board                ← M6 consensus rank vs our expected-VORP
                                               rank, and the gap. Both ranks counted
                                               over the same players; stops at
                                               draftable depth
GET /api/v1/draft/sources                    ← M9 the boards this caller may pick:
                                               public globals + the blend + their own.
                                               Private sources are absent by
                                               construction, never filtered out
GET /api/v1/draft/rankings                   ← M9 one board's players, with our
                                               expected-VORP valuation beside the
                                               board's own order.
                                               ?source=consensus|fantasypros|board:<uuid>
POST /api/v1/draft/mock-grade                ← M9 value the rosters out of a finished
                                               mock. Needs no account
GET /api/v1/stats/scatter                    ← M4 any two metrics (UI offers presets only)
GET /api/v1/stats/compare                    ← M4 up to 5 players, position-intersected.
                                               weeks= (an explicit set) narrows the stats,
                                               the weekly series and the percentile pools
GET /api/v1/metrics                          ← metric registry
GET /api/v1/seasons                          ← seasons held + the current one.
                                               "Current" = newest season WITH STATS,
                                               not newest on the schedule
GET /api/v1/teams                            ← all teams
GET /api/v1/teams/{team_id}                  ← M6 team page: record, fixtures with
                                               their lines + implied totals, and the
                                               depth chart with production in your
                                               scoring
GET /api/v1/teams/{team_id}/stats            ← team stats
GET /api/v1/teams/stats                      ← every team metric for every team, both
                                               sides, ranked (1 = best, or most for a
                                               tendency), with league means. season=,
                                               weeks=, scoring=
GET /api/v1/teams/{team_id}/breakdown        ← one team's EPA trend, pass depth, run
                                               lanes, personnel and staff. season=,
                                               weeks=, rank_against=window|season (rank
                                               pass depth and run lanes among every
                                               offense's regular season, as a game page
                                               does for one game)
GET /api/v1/games                            ← M10 the schedule: filter by season,
                                               week and team. Defaults to the newest
                                               SCHEDULED season, not the newest played
GET /api/v1/games/weeks                      ← M10 a season's weeks with how much of
                                               each is played and priced
GET /api/v1/games/scoreboard                 ← M10 the week just played beside the week
                                               coming up. Straddles two seasons from
                                               January to September, so each window
                                               names its own
GET /api/v1/games/{game_id}                  ← one game's header (October 2026), 2025 on:
                                               score by quarter or kickoff, line, rest,
                                               has_plays / has_stats. Older games 404
GET /api/v1/games/{game_id}/recap            ← a played game: win probability, swings,
                                               scoring plays, drives, team box, the week's
                                               ranks, every target and carry in order,
                                               every line priced in scoring=
GET /api/v1/games/{game_id}/plays            ← every play, for the play-by-play tab
GET /api/v1/games/{game_id}/preview          ← an upcoming game: form ATS, slate ranks,
                                               meetings since 2009, rosters week by week
                                               with consensus rank and matchup, injuries,
                                               tape and tendencies. scoring=
GET /api/v1/stats/trending                   ← M10 who is gaining or losing work over a
                                               trailing window. ?direction=up|down
GET /api/v1/stats/weekly-finishes            ← a position's top scorers by total points with their
                                               finish every week, byes from the schedule
                                               (the home page grid). position= (or FLEX for
                                               RB/WR/TE together), min_games=, sort=total|ppg
GET /api/v1/stats/rank-race                  ← a position's leaders in season points and their rank
                                               after every week, everyone at the position counted
                                               (the home page's Rank Race). position=, limit=

# Explore (September 2026). Play-level views, all public, all but the Query Builder
# served through cached_response. weeks= and situation=all|red_zone|late_downs apply.
GET /api/v1/explore/passers                  ← passers with a network that season, by team
GET /api/v1/explore/network                  ← one QB's targets by receiver. passer_id=,
                                               team= (his games for one team)
GET /api/v1/explore/targets                  ← every receiver's depth/side/air-yard profile
                                               + position averages. positions=, min_targets=
GET /api/v1/explore/players/{id}/targets     ← every target he drew (role=receiver) or
                                               threw (role=passer), + the average
GET /api/v1/explore/teams/{id}/targets       ← every target a team threw, + league average
GET /api/v1/explore/players/{id}/runs        ← designed runs by lane, how each ended
GET /api/v1/explore/touchdowns               ← every offensive touchdown from the yard line the play
                                               started on (2025 on). weeks=, team=, game_id=
GET /api/v1/explore/query                    ← the Query Builder: grain=games|seasons,
                                               mode=list|count, where=field:min:max,...
                                               last_week= cuts every season at one week,
                                               columns= the columns after the filtered
                                               stats (absent = defaults, empty = none)
GET /api/v1/explore/query/fields             ← its searchable stats

# M5 — accounts. All require a verified Supabase token; none takes a user id.
GET/DELETE /api/v1/me                        ← profile + counts / delete account
CRUD       /api/v1/me/league-profiles        ← named scoring+league bundles
GET/PUT/DELETE /api/v1/me/favorites[/{id}]   ← watchlist (idempotent add/remove)
CRUD       /api/v1/me/saved-views            ← named route + query string
CRUD       /api/v1/me/ranking-boards         ← M9 a user's own boards
PUT        /api/v1/me/ranking-boards/{id}/entries  ← replace the whole board
POST       /api/v1/me/ranking-boards/import  ← CSV upload (JSON body, not multipart)
GET/POST/DELETE /api/v1/me/mock-drafts[/{id}] ← finished-mock history

GET /api/v1/health                           ← API + DB liveness (Render health check)
GET /api/v1/health/auth                      ← is token verification wired? (issuer,
                                               JWKS URL, whether it is reachable).
                                               Public, non-secret — the diagnostic a
                                               401 deliberately withholds
```

Three per-request configs shape fantasy output, all parsed from compact spec strings:
- `scoring=preset[:overrides]` — e.g. `ppr`, `ppr:pass_td=6,te_rec=1.5` (see `app/scoring.py`).
  ⚠️ The backend still accepts the override half; **the UI no longer produces it** —
  see the scoring note under "Notes for Claude Code"
- `league=teams[:slot=value]` — e.g. `12`, `10:rb=2,flex=2`, `12:superflex=1` (see `app/league.py`)
- `custom=name=formula[;…]` — e.g. `hvt=red_zone_targets+rush_att_inside_5/games`
  (see `app/custom_metrics.py`). A weighted sum over an optional divisor — **structured,
  never free-form arithmetic**, so there is no expression parser and no `eval`.

---

## Design Principles

- **Fantasy-first framing** — this is the identity, not a feature. Surface what every metric
  means for fantasy value; default to fantasy-relevant sorts, groupings, and defaults (e.g.
  fantasy points/PPG as the default leaderboard metric, fantasy metrics grouped ahead of raw
  ones). Raw and advanced numbers are always available, but the fantasy lens leads.
- **Mix, dark by default** (December 2026, replacing Liquid Glass): shadcn/ui surfaces
  and type with Tremor-style data parts. Solid cards with a hairline border on a near-black
  or near-white page, zinc greys, 8px controls, a faint green glow at the top. **Two
  themes**, dark (the default) and light, toggled from the header and persisted in
  `localStorage`. Anything you click is 8px; anything round is round because it is a shape
  (headshots, dots, bars, status tags). See
  [`docs/design/ui-theme-mix.md`](docs/design/ui-theme-mix.md).
- **Home = Command Center**: the home page (`/`) is a fantasy **Command Center**,
  *not* the leaderboard. Rebuilt in December 2026 on **Nate's own layout** (round 3 of the
  redesign mockups; it was October's "Option C" bands, M10's Fantasy Desk and a Bento grid
  before that) and refined in round 7: a **moving score ticker** you can drag, switched between last week's finals
  and the coming slate, with Full schedule; **Find a player**, a large search whose empty box and
  chips are the same **Trending** players; **Season leaders**, four leader cards
  (Fantasy, Receiving, Running backs, Teams, each with tabs for what it ranks, the leader in a
  spotlight over the next five) that **lift on hover** and open the board they summarise; the watchlist when signed in; the
  **week's leaders** as headshot cards; **Head to Head** beside **Weekly Finishes**; the coming
  week's preview, **Matchups** beside the **Shootout Meter**; and **Explore the data**, a card
  per tool. The motion (counting numbers, bars growing in, a border beam) is the `motion`
  package and stops for reduced motion. No cursor-following highlight:
  Nate turned that down. The arrangement is data, in `constants/homeLayout.js`.
  The page's only h1 is a hidden **"Find a player"** over the search (the visible title and the
  line under it were cut in December 2026 so the page starts higher); "Command Center" is the page's name
  in the code and in these docs. The nav holds **five dropdowns**: **Schedule**
  (`/schedule/*`: Games and Strength of Schedule) and **Leaderboards**, which
  lists five preset tabs of **one leaderboard page** (September 2026, replacing M12's 14
  boards):

  - **The tab is the question**: Fantasy, Usage, Efficiency, Expected, Tracking, plus a
    **Custom** tab (on the page only, not in the menu). `/leaderboards/:tab`.
  - **The position group is a control on the page**: QB, RB, WR, TE, WR/TE, RB/WR/TE,
    All. Default **RB/WR/TE**. It stays put when the tab changes.
  - **Every stat has one home tab**, chosen per position (a back's Usage is carries and
    goal-line work, a receiver's is routes and air yards). Only targets, carries and
    attempts repeat, as box score on Fantasy. **FPPG leads every preset**, unlabelled.
  - **Edit Columns** opens a slide-out that adds, removes, searches and drag-reorders,
    live; any edit turns the board into Custom.
  - **The "Table toolbar" layout** (November 2026): tabs with **Save view** and **Views**
    beside them, one row of filter pills, then a card holding the table and its toolbar:
    **Filter** (a range on games, snaps, targets, carries, receptions, attempts, dropbacks
    or completions), **Display** (values shaded by percentile, the percentile or the rank
    "#12" beneath, values only, percentiles shaded), Edit Columns and Export. Every board
    opens with a removable **Qualified** chip (`minimum=off` removes it): only players at
    their position's rate minimum per team game, which replaced the per-group default
    minimums in November 2026. With it off, a player below the minimum is tagged "Below
    min" and his as-if cells are dashed.
    Headers sort high to low, then low to high. The team boards use the same layout
    with "#" ranks and no shading.

  Tab, group and a custom column list all live in the URL. The third, **Players**
  (November 2026), holds the **Player Dashboard** (`/players`) and **Player Comparison**
  (`/players/compare`, moved from Explore). The fourth dropdown, **Teams**,
  holds Team Leaderboards (`/teams/leaderboards/:tab`), Team Pages (`/teams`) and all 32
  teams by division, each linking to `/teams/:teamId`. The presets are in
  `frontend/src/constants/leaderboards.js`; the Schedule, Players and Explore menus are in
  `frontend/src/constants/boards.js`. The fifth, **Explore** (after Teams, September 2026),
  holds Scatter, Passing Network, Target Analysis and Query Builder
  (`EXPLORE_ITEMS`, see [`docs/design/explore.md`](docs/design/explore.md)).
- ⚠️ **Draft ▾ is built but HIDDEN for launch.** `DRAFT_ITEMS` is still exported from
  `boards.js` and its pages still compile; it is simply absent from `NAV_GROUPS`, and
  `HIDDEN_SECTIONS` in `App.jsx` redirects the subtree to `/`. Un-linking alone is not
  enough, because a hidden section still has bookmarks, saved views and search results
  pointing into it. Un-hiding is two edits: its group back in `NAV_GROUPS`, its prefix out
  of `HIDDEN_SECTIONS`. (Explore was hidden the same way until its rebuild.)
- **Data density** — show a lot of information without feeling cluttered
- **Fast** — tables should load quickly; use pagination, not infinite scroll dumps
- **Mobile responsive** — works on phone, optimized for desktop

### Color Palette
- **Electric green accent** (`--accent`) on opaque cards over a near-black or near-white
  page, in both themes. Colors are CSS variables (see `frontend/src/index.css`); never
  hardcode theme-dependent colors. The green is deliberately kept as the brand accent in
  both themes, and kept for meaning: the primary button is ink, not green.
- Inspired by: **fotmob.com** (density) + **shadcn/ui** and **Tremor** (material).

### Typography
- **Geist** (primary), for UI and data labels
- **Geist Mono**, for stat values and numbers so they align in tables. Six chart files name
  the font directly (an SVG or canvas cannot read a class), and the wordmark's tracking is
  solved from Geist's measured width, so a font change touches those too

---

## Code Style & Conventions

### Python (Backend + Pipeline)
- Follow PEP 8
- Type hints on all functions
- Docstrings on all non-trivial functions
- No print statements in production code — use Python `logging`
- Environment variables via `python-dotenv`, never hardcoded

### JavaScript/React (Frontend)
- Functional components only, no class components
- Custom hooks for any reusable stateful logic
- Services layer for all API calls — never call fetch/axios directly in components
- Constants file for positions, seasons, metric labels/descriptions
- Descriptive variable names — no single letter variables outside of loops

### General
- Never commit `.env` files
- Always use environment variables for secrets and connection strings
- Write code that a new developer could understand without asking questions

### Writing (UI copy, tooltips, docs, comments, commits, PRs)
- ⚠️ **Never use the em dash (—) in anything you write.** It reads as AI-generated, and
  this is a public site. Use a period, a comma, a colon, parentheses, or a plain spaced
  hyphen instead. That covers every surface a person reads: page copy, tooltips, the
  metric registry's `description` strings (they render as column tooltips), CSV export
  headers, docs, code comments, commit messages and PR descriptions
- Everything the site renders was swept clean in September 2026: page copy, tooltips,
  the registry's descriptions and availability notes, CSV headers, the tab title, and
  the hidden Draft and Explore pages. What still carries em dashes is developer text:
  code comments, docstrings, the API's parameter descriptions on `/docs`, and these
  markdown docs. Don't copy the pattern from there, and replace one whenever you are
  already rewriting the sentence it sits in
- Two things are not prose and stay as they are: the lone `—` that `formatStat` renders
  for a missing value in a table cell, and en dashes in number ranges (`0–100`,
  `weeks 1–4`)

---

## Environment Variables

### Backend (.env)
```
DATABASE_URL=postgresql://user:password@localhost:5432/gridiron
ENVIRONMENT=development
# Optional (M5). Unset = accounts disabled; the public API is unaffected.
SUPABASE_URL=https://<project-ref>.supabase.co
SUPABASE_JWT_SECRET=          # only for projects still signing HS256
```

### Frontend (.env)
```
VITE_API_BASE_URL=http://localhost:8000
# Optional (M5). Unset = no sign-in button, app otherwise identical.
VITE_SUPABASE_URL=https://<project-ref>.supabase.co
VITE_SUPABASE_ANON_KEY=       # the publishable anon key — never service_role
```

---

## Running Locally

### Backend
```bash
cd backend
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

### Frontend
```bash
cd frontend
npm install
npm run dev
```

### Pipeline (data ingestion)
```bash
cd pipeline
pip install -r requirements.txt
python ingest_players.py
python ingest_stats.py --seasons 2020 2021 2022 2023 2024 2025
# --seasons is optional: each script computes its own range (pipeline/seasons.py).
# Production refreshes on a schedule — .github/workflows/pipeline.yml.
```

---

## Current Status

- [x] Project scaffold created
- [x] Database schema created and migrated
- [x] Data pipeline built and run (players, games, stats ingested — 2020–2025)
- [x] FastAPI backend running with core endpoints
- [x] React frontend scaffold running
- [x] Player leaderboard page built (now split into Fantasy + NFL boards)
- [x] Player profile page built
- [x] Team leaderboard page built
- [x] Basic player search (header)
- [x] Command Center home page (`/`) — Bento dashboard; leaderboard moved off home
- [x] Liquid Glass UI theme — light ("Clear") / dark ("smoked graphite") + toggle
- [x] Leaderboard nav split — Fantasy Leaderboards ▾ + NFL Leaderboards ▾ (13 boards at
      the time; now 17 alongside the Insight ▾ dropdown added in M3)
- [x] M1 — Scoring & Metric Foundation: scoring-aware fantasy engine (`/metrics` registry
      + per-request scoring config), custom league scoring live on the leaderboard
- [x] M2 — Expanded Metrics & Expected Points: scoring-aware expected fantasy points
      (+ Expected Points board and expected-vs-actual player pages), market share,
      inside-10/5/2 carries, snap + route usage backfilled 2020–2025
      (see [`docs/design/M2-expanded-metrics.md`](docs/design/M2-expanded-metrics.md))
- [x] M4 — Exploration & Viz: a **curated** scatter builder (19 pre-canned charts
      across six position groups, players drawn as headshots) + a comparison builder
      (lead margins, not percentiles; metrics intersected across positions) in a
      fourth nav dropdown, **Explore ▾**; usage and target-depth charts on player
      pages; CSV export on every board. The custom-metric **engine** ships (`custom=`,
      a third per-request config) and defines two new built-in metrics — its
      **builder UI is deferred**. One new table, `player_target_depth`, backfilled
      2020–2025 locally *and on Supabase*
      (see [`docs/design/M4-exploration-viz.md`](docs/design/M4-exploration-viz.md))
- [x] M5 — Accounts & Saved State: Supabase email auth — password + magic link, token
      issuer only — verified by `app/auth.py`; four cascading tables (`users`, `league_profiles`, `favorites`,
      `saved_views`, migration `990003c7c7cf`); `/me` endpoints scoped entirely to the
      token subject; header account menu, profile bar on the scoring editor, watchlist
      star + server-side board filter, saved views, and a "My Players" tile. Also
      backfilled spine C: the 17 boards now keep their filters in the URL (the Teams
      leaderboard and the two Explore tools followed on 2026-08-20, so every ranked view
      is now URL-described)
      (see [`docs/design/M5-accounts-saved-state.md`](docs/design/M5-accounts-saved-state.md))
- [x] M3 — Fantasy Intelligence: VORP, Fantasy Opportunity Rating, Positive-Regression
      (buy-low) and Sell-High indices; league context (size + starting lineup) as a
      second per-request config; four Insight boards, player-page badges + a full
      explanation breakdown, and live signal tiles on the Command Center. No new DB
      columns — everything is query-time
      (see [`docs/design/M3-fantasy-intelligence.md`](docs/design/M3-fantasy-intelligence.md))
- [x] M6.0 — Season readiness: the app knows what year it is. `GET /api/v1/seasons`
      + `useSeasons()` replace the hardcoded `SEASONS` array, where **current = newest
      season with stats** (not newest on the schedule, which runs months ahead);
      `pipeline/seasons.py` computes each script's range from nflreadpy's two season
      clocks and skips feeds that have nothing yet; migration `7fa8428b7a1d` adds
      betting lines + context to `games` and roster bio to `players`, both backfilled
      2020–2026; and `.github/workflows/pipeline.yml` refreshes production on a
      schedule split by perishability
      (see [`docs/design/M6-new-data-domains.md`](docs/design/M6-new-data-domains.md) §4.0)
- [x] M6.1 — Draft Value Board (`/insight/draft`): consensus ECR beside our
      **expected-VORP** rank, and the gap between them. `player_rankings` (migration
      `319f1f54a7f0`) + `ingest_rankings.py`; `app/draft_board.py` and
      `GET /stats/draft-board`; expected VORP added to `app/intelligence.py`. The
      consensus variant follows the league config, so a superflex league gets superflex
      ranks unasked
      (see [`docs/design/M6-new-data-domains.md`](docs/design/M6-new-data-domains.md) §4.1)
- [x] M6.2 — Depth charts + team pages: `depth_chart_entries` (migration
      `a6763fb36779`) + `ingest_depth_charts.py`; `GET /teams/{id}` and a new
      `TeamProfile` page at `/teams/:teamId` (record, fixtures with lines and implied
      totals, depth chart with each player's PPG in your scoring); a dated depth-chart
      badge plus the bio line on player pages
      (see [`docs/design/M6-new-data-domains.md`](docs/design/M6-new-data-domains.md) §4.2)
- [x] M6.3 — Strength of Schedule (`/insight/sos`): fantasy points allowed by position,
      **computed through the scoring engine per request** — no new tables, the M3 stance.
      A team × week grid with fantasy-playoff and rest-of-season windows, plus a strip on
      team pages and a column on the draft board
      (see [`docs/design/M6-new-data-domains.md`](docs/design/M6-new-data-domains.md) §4.3)
- [x] M6.4 — Vegas Board (`/insight/vegas`): implied team totals from the spread and
      the total, as a ranked player list or the week's slate. **No odds API and no new
      columns** — the lines arrived with the M6.0 schedule ingest
      (see [`docs/design/M6-new-data-domains.md`](docs/design/M6-new-data-domains.md) §4.4)
- [x] M8 — Historical depth: scope back to **1999** (27 seasons, ~150k stat lines).
      Coverage deepens rather than starting complete, so `availability.py` (pipeline +
      backend, mirrored) holds the **measured** window for every restricted column and
      NULLs the rest at ingest — the feeds report an unmeasured stat as `0`. The
      registry carries each window to the UI, where boards dim unanswerable columns,
      disable them in the sort picker, fall back to a sortable one and say why. Also
      fixed two bugs the range exposed: season rows took the team from `players.team_id`,
      and the schedule/stats feeds disagree about historical franchise codes
      (`pipeline/franchises.py`). `teams` now holds 35 rows
      (see [`docs/design/M8-historical-depth.md`](docs/design/M8-historical-depth.md)).
      ⚠️ **The 1999 floor was later narrowed to 2009** — see the Disk IO entry below.
      Everything else here still stands, the availability machinery included
- [x] M9 — Draft: a fifth nav dropdown, **Draft ▾** — **Rankings** (`/draft/rankings`),
      **Mock Draft** (`/draft/mock`), and the M6.1 **Value Board**, moved here from
      `/insight/draft` (which redirects). Rankings defaults to the *market* with our
      expected-VORP valuation beside it, where "consensus" is a **blend** of every
      expert board held — each densely re-ranked before averaging, and **anonymous by
      construction**, since `app/rankings.py`'s source registry is fail-closed and only
      a registered public source can be named. Users can upload a board (strict CSV;
      unmatched names come back with their ranks) or build one in a drag-and-drop
      editor. The mock draft runs client-side against bots whose reach and fall come
      from the consensus's own disagreement rather than ADP, and is graded server-side
      on expected VORP. Four RLS-locked tables (migration `0fd5c30c9287`),
      `ingest_expert_boards.py`, and `ingest_rankings.py --weekly`
      (see [`docs/design/M9-draft.md`](docs/design/M9-draft.md))
- [x] M10 — Command Center rebuild + the Schedule tab: `GET /api/v1/games` (the endpoint
      this file has listed as a target since the first milestone and nothing had built),
      `/games/weeks`, `/games/scoreboard`, and `GET /stats/trending`. Migration
      `c4e1a72b9f30` adds **one** column — `games.kickoff_time` — and `app/trending.py`
      ranks a *change* rather than a season. The home page is rebuilt as a two-column
      **Fantasy Desk** (`components/home/`), and a sixth nav group, **Schedule ▾**, holds
      Games, By Team, and the Vegas board moved from `/insight/vegas` (redirected)
      (see [`docs/design/M10-command-center-schedule.md`](docs/design/M10-command-center-schedule.md))
- [x] M11 — Next Gen Stats: 23 `ngs_*` columns on `player_stats` (migration
      `e2b7d4a91c60`) from nflverse's scrape of nextgenstats.nfl.com
      (`load_nextgen_stats`, 2016+) via `pipeline/ingest_nextgen.py` — separation,
      cushion, YAC over expected, time to throw, aggressiveness, stacked-box rate,
      rush yards over expected. The **official NGS API is a credentialed club portal**
      with no open signup, and the raw tracking data is not public at all; this free
      nflverse path is the whole of what is available. Every column carries a
      `weight_by` in the registry. Also corrected a stale claim across four files: the
      participation feed is **not** discontinued, it lags a season
      (see `docs/GridironIQ-stat-inventory.xlsx` for the full stat inventory)
- [x] M12 — Player Leaderboards: the 17 boards become **14** under one Leaderboards
      mega menu grouped by area (Passing / Rushing / Receiving / All),
      generated from a categorized stat taxonomy. Columns are grouped into **sections**
      with a spanning header, and every value shows its **percentile within its own
      position for that season** beneath it (`app/percentiles.py`, served by both
      `/stats/leaderboard` and `/stats/intelligence`). Added a **team filter**. Nineteen
      new columns (migration `a91f3c5e7d02`) from three feeds, including a new
      `pipeline/ingest_pfr.py` for Pro Football Reference advanced stats
- [x] M13 — Player page rebuild: the profile becomes the position-shaped page it should
      always have been. `GET /players/{id}/career` (`app/career.py`) returns season by
      season with each season's **finish among the position**, re-ranked in your scoring;
      the season row, the radar and the percentile panel are three views of **one**
      `/stats/intelligence` request; and a **head-to-head** compares any two players at the
      position with the margin badged on the winner's side. Every column list is
      position-specific and lives in `frontend/src/constants/playerPage.js`; the surfaces
      are `components/player/*`. **No migration and no new stored column**
- [x] 2026 season rollover (#25, merged 2026-09-14) — Week 1 loaded, and the surfaces that
      assumed a full season fixed: `min_games` floors scale to the weeks played
      (`utils/qualify.js`); the scoreboard's "last" is the newest week *mostly* final and
      the Vegas board opens on the week after it (`app/seasons.py` week clock). **In-season
      routes are hand-loaded** from a licensed charting export (`pipeline/ingest_routes.py`,
      files gitignored, production loaded locally), with route participation over dropbacks.
      The Command Center gained a **Week standouts** card (replacing the preseason outlook),
      a one-line-per-game scoreboard with team logos (migration `d4c8e1f07a3b`,
      `teams.logo_url`), the player page's head-to-head table (`MarginTable`), a FLEX tab
      and touchdowns in Last Week's Scoring. Also fixed two M12 production regressions:
      blank Insight boards and six retired board paths that blanked the app (now redirected)
- [x] Disk IO: the engine cache + the 2009 floor (September 2026) — Supabase warned that
      the project was exhausting its Disk IO Budget. Measured per request on a full copy:
      `/stats/intelligence` read ~165 MB of pages and draft rankings ~206 MB, because
      nothing query-time was cached and the career baseline scanned every earlier season
      for every request and every scoring config. `app/cache.py` (version-keyed, see the
      note below) now fronts the scored windows, career totals, week bounds, season
      summary and SOS; the career baseline sums raw components once and is priced per
      request. Repeat requests: Insight board 165 → 0.1 MB, draft rankings 206 → 21 MB,
      trending 117 → 0.1 MB. Separately, migration `85d024666c8f` dropped the 1999–2008
      seasons (52,146 stat lines, 2,646 games) and the tables were rewritten with
      `VACUUM FULL`, which together took the database from 238 MB to 121 MB — 57% of
      `player_stats` was space freed by past backfills and never returned
- [x] Backend test suite (`backend/tests/`, 387 tests) — the repo's first automated
      tests, started at the M5 auth boundary: token verification, JIT provisioning,
      cross-user isolation on every account endpoint, and the RLS lockdown. Run with
      `.venv/bin/python -m pytest` from `backend/`; it builds and drops its own
      `gridiron_test` database, so it never touches dev data. Runs on every pull
      request via `.github/workflows/backend-tests.yml`
      (see [`backend/tests/README.md`](backend/tests/README.md))
- [x] Launch trim (September 2026) — four cuts and one fix ahead of going public, all
      frontend, no migration and no API change. **Scoring is presets only**: PPR /
      Half / Standard / TE-Premium, with the "Customize" weights panel and the saved
      **league profiles** that wrapped it removed (`LeagueProfileBar`, `useProfileSync`,
      `useLeagueProfiles`); `parseScoring` normalises an old custom spec down to its
      preset rather than displaying a lie. **VORP is retired from every surface** — the
      `/insight/vorp` board (redirected to `/insight/opportunity`), the four `vorp*`
      columns on the fantasy boards, the player page's Value group and Insight tile, and
      two scatter presets — which left the **league-size / starting-lineup editor**
      driving nothing visible, so that went too and `useLeague()` is now a constant.
      **Draft ▾ and Explore ▾ are hidden**: out of `NAV_GROUPS` *and* redirected to `/`
      by `HIDDEN_SECTIONS` in `App.jsx`, since an un-linked section still has bookmarks
      and saved views pointing into it (bundle 1,217 kB → 684 kB, those pages no longer
      being imported). And **the nav dropdowns no longer close on you**: new
      `hooks/useHoverMenu.js` gives both `NavDropdown` and `MegaDropdown` a ~260ms
      cancellable grace period, moves the 6px trigger-to-panel offset from a margin into
      a hoverable wrapper's padding (the gap belonged to neither element, so crossing it
      fired a `mouseleave`), and closes sibling menus on open so the delay never leaves
      two panels up
- [x] Schedule tab redesign (September 2026) — **Games** becomes a slate of cards
      grouped by kickoff slot (Thursday Night / Sunday Early / Sunday Late / Sunday
      Night / Monday Night), each with team logos, the spread on the favourite, and an
      **implied-total split bar**; the week `<select>` is replaced by a **rail** that
      shows how much of every week is played and priced before you click it, and the
      page opens on the first unfinished week rather than on all 272 fixtures (the
      resolved week stays out of the URL, so a link carries one only when the sender
      picked it). Across several weeks it groups by week instead, which is what makes
      `?week=all&team=12` a readable season. **Vegas** drops its Players/Games toggle
      for one scroll, summary then detail: a rail of every offence ranked by implied
      total, then the same offences expanded with their players as chips. That toggle
      was the bug — the players view ranked ~300 players on 32 distinct values, so it
      opened with twelve San Francisco players in a row. New `components/schedule/`
      (`GameCard`, `OffenseCard`, `TeamEnvironmentRail`, `WeekRail`, `ImpliedSplit`,
      `kickoff.js`). No API change: `/games` already carried logos and implied totals
- [x] Command Center: scoring pill + My Players rebuild (September 2026) — the
      "Scored in PPR" readout is now a **control** (`components/ScoringPill.jsx`)
      rather than a link to the leaderboard; it writes through `useScoring`, so the
      URL still carries a non-default spec and the default still stays out of it.
      **My Players** keeps its seven requested columns — FPTS, FPPG, FOR, OPP%, TGT%,
      RTE%, RUSH% — which moved the card from `/stats/leaderboard` to
      `/stats/intelligence`, because **FOR is a query-time score with no stored
      column**. The watchlist is applied there as an output filter *after* scoring, so
      a starred player's FOR still means "against every back in the league"; the
      request also passes `include_unqualified` so a starred player who has missed
      games never vanishes from his own card. At seven stat columns the card no longer
      fits the 300px rail, so it moved to the wide column under Week standouts
- [x] Trending Players + Expected vs Actual (September 2026) — the home page's top card is
      renamed from Week Standouts and reshaped: **four stats per pick instead of nine for
      everyone**, chosen per pick, with the week-over-week change stated as an arrow and a
      delta rather than drawn as a dumbbell (the dumbbell showed both the move and the
      league position, and the rank chip beside the player's points already showed the
      second). A pick names its own basis (`TRENDING_BASIS`): the same player last week, a
      teammate the same week (for a backfield takeover, where the split is the story), or
      no change at all and the season's positional ranks. The two signal cards in the rail
      became **one plot** (`ExpectedActualCard`): the league as a faint cloud from
      `/stats/scatter`, par as the diagonal, the picks as headshots on collision-avoiding
      leaders, and the cause of each gap in a tooltip **derived from the stored expected
      components** rather than written each week. No backend, migration or pipeline change
- [x] Home page rearranged (September 2026) — the page ran 3,893px with 3,515px of it in
      one column and 445px in the rail. Every card's height was **measured at nine column
      widths**, four arrangements were built behind a temporary `?layout=` switcher, and the
      two-column one with the boards moved into the rail won: container **1,560px**, columns
      983/561, **2,855px (27% shorter)**, and the rail carries real weight rather than one
      card. The arrangement is now data (`frontend/src/constants/homeLayout.js`) and `<main>`
      drops its 1280px cap on `/` so the page owns its own width. Three things the measuring
      settled: **Expected vs Actual grows with its column** (fixed-ratio SVG at 100% width,
      457px at 660 and 1,029px at 1,500); **the column ratio changes at 1,440px**, because
      1.75/1 only clears the rail's widest table above that; and **nothing is sticky any
      more**, since sticky on a 1,600px column does nothing
- [x] Home page polish (September 2026) — team records on the scoreboard (a `records` map
      on each `/games/scoreboard` window, formatted server-side so the tie is decided once),
      plainer copy on Expected vs Actual, the featured head-to-head swapped to two receivers
      on one offence with bigger faces, and **one owner for the content column's width**
      (`Layout.contentWidth()`, read by `<main>` and the credit bar alike) after the footer
      was left at 1,280px by the home page's move to 1,560px. ⚠️ A chart's reference line
      uses the new `--plot-rule` token, never `--border-strong`: that is a glass *edge* and
      the light theme defines it as near-white, which drew the par line invisibly
- [x] Player leaderboards rebuilt as one page (September 2026). M12's 14 boards (four
      areas crossed with four lenses) become `/leaderboards/:tab`: five **preset tabs**
      (Fantasy, Usage, Efficiency, Expected, Tracking), a **Custom** tab, and a
      **position group** control (QB, RB, WR, TE, WR/TE, RB/WR/TE, All; default RB/WR/TE).
      Every stat has one home tab, FPPG leads every preset, and seven stats that sat on no
      board got one (FP per route run, FP per carry, fumbles, fumbles lost, drops, drop
      rate, passer rating when targeted). Next Gen's own CPOE, catch rate, intended air
      yards and air-yard share are deliberately left off: they are a second model's
      version of stats the boards already show. **Edit Columns** is a live slide-out
      (`components/leaderboard/ColumnEditor.jsx`). The old paths redirect to the matching
      tab and group with their filters. Chosen over three rounds of mockups; frontend only
- [x] Player page on the same five tabs (September 2026). Season Stats shows the five tabs
      as rows from the leaderboard presets; the career table and the game log each pick
      their own tab (defaults Fantasy and Usage) with a Custom tab and Edit Columns, kept in
      the URL (`?career=`, `?log=`). Each table's fixed lead block (points, PPG, finish,
      snap share) stays, and those stats are left out of its tabs and editor. Their
      **Fantasy** tab is the player page's own (`PLAYER_FANTASY` in `constants/playerPage.js`):
      the position's box score plus the rate that explains it, not the leaderboard's
      every-phase view. The game log endpoint now returns every stored column a tab can
      show; no migration
- [x] Team pages and team leaderboards (September 2026). **Teams** becomes a dropdown.
      Every team gets one long page (`/teams/:teamId`): EPA strips against the league,
      a season trend (each game, season to date, league to date, the league's middle
      half), players, team stat strips on offense and defense, a pace/tendencies/personnel
      rank table, passing by depth on a field, running by lane, personnel formations, the
      depth chart as a formation, schedule with SOS and coaching staff. The cards below
      the players flow in two columns balanced by measurement. **Team Leaderboards** has
      eight tabs plus Custom, with the rank of 32 under every value. Three new tables
      (`team_game_stats`, `team_personnel`, `team_staff`, migration `177a7137df5c`, RLS
      on), `app/team_stats.py`, `GET /teams/stats` and `GET /teams/{id}/breakdown`,
      `pipeline/ingest_team_stats.py` and `pipeline/ingest_staff.py`
      (see [`docs/design/team-pages.md`](docs/design/team-pages.md))
- [x] The Explore tab (September 2026). A fifth dropdown, after Teams, un-hidden:
      **Scatter** (per-position questions over `/stats/intelligence`), **Passing Network**
      (field or radial, situations, same-team quarterbacks side by side), **Player
      Comparison** (five players in any seasons, the leaderboard's tabs with leader pills,
      charts by position), **Target Analysis** (depth mix, air-yard curves, zones, heatmap,
      every target) and **Query Builder** (games or seasons by any stat). Every chart
      exports a branded PNG. The every-target map also joins player and team pages. Two
      tables (`play_targets`, `player_run_lanes`, migration `311908bb9b96`, RLS on) from
      `pipeline/ingest_plays.py`; `app/explore.py`, `app/query_builder.py` (numpy, in
      memory) and `routers/explore.py` (see [`docs/design/explore.md`](docs/design/explore.md))
- [x] 2026 personnel (September 2026). Participation trails a season, so the season in
      progress arrives by hand as season-to-date totals per team and grouping. New
      `team_personnel_season` (migration `a1470d03b94d`, RLS on) and
      `pipeline/ingest_personnel.py` (files in the gitignored `data/personnel/`, loaded
      locally like routes, never by CI). `app/team_stats.py` uses it for any window holding
      every game it counts, and every personnel surface says "through Week N" when it runs
      behind the stats. ⚠️ **The file is from Sharp Football Analysis and is not loaded in
      production** until Nate confirms it may be shown; keep the path either way
- [x] Personnel from snap counts (September 2026). Free and weekly, 2013 on: backs, tight
      ends and receivers per play and the 2-back rate, from four sums on `team_game_stats`
      (migration `cc1003cfc34f`), filled by `ingest_team_stats.py` and backfilled with its
      `--snaps-only` mode (one small feed per season, no play-by-play). The Personnel card
      leads with a lineup bar (five skill spots split by position, against the league) and
      the three ranked rows; the rank table and the Personnel leaderboard tab carry them
      too, and hide the 11/12/13 rows and columns for a season that has none. ⚠️ **Averages
      only, never the grouping split**: checked against 2025 participation, the averages
      and the 2-back rate are within about a point for every team, while the best model of
      the 11/12/13 split missed the heavy-13 Rams by 16 to 26 points
- [x] Home page rebuilt as "Option C" (October 2026), picked from mockups built on 2026
      Week 3 data. A score ticker, a **Highlighted Viz of the Week** (Explore's passing
      network, large, headline built from the response), an Explore row (pass rate against
      neutral pass rate for every team, air-yard distributions for WRs with 25+ targets, and a **Record
      Book** answered live by the Query Builder), Trending Players and Expected vs Actual
      beside last week's scoring and a **head-to-head the reader picks** (`?h2h=`, second
      player held to the first's position, radar axes by position), then a **Week N
      Preview** from mockup B: the slate (by kickoff slot or by total, team-coloured implied
      splits), matchups by position from the SOS boards and implied team totals. The
      selections are `constants/signals.js`, the arrangement `constants/homeLayout.js`. One
      backend change: the Query Builder's `last_week`, so a seasons search compares the
      first N weeks of every year
- [x] Phones (October 2026). At 375px every page scrolled sideways and every table opened on
      rank, name and team with no stat in view. Below 1024px the header is the lockup, search and
      a **menu** listing every page (`components/MobileMenu.jsx`; a bottom tab bar was mocked up
      beside it and passed over). Board filters fold to a one-line summary below md
      (`components/ui/FilterBar.jsx`), tab strips scroll on one line (`components/ui/ScrollRow.jsx`),
      tables pin their player or team column (`.pin-col`), and the SVG charts that were scaled down
      from a desktop box draw a phone-sized one (`usePhone()`). Desktop was compared page by page at
      1280px against main. Frontend only
- [x] Game pages (October 2026). Every game from 2025 on has a page at `/games/:gameId`, linked from
      the home ticker and slate, the Schedule cards and grid, team schedules and player game logs. A
      **recap** once played (Summary with win probability, swings, scoring and possessions; Box Score;
      Fantasy; Usage; Targets & Runs; Team Stats; Drives; Play-by-Play) and a **preview** before (Matchup;
      Fantasy with this week's consensus rank and matchup; Usage Trends; Tale of the Tape; Depth Charts;
      History). Three tables (`game_plays`, `game_drives`, `injury_reports`, migration `7922d74faa17`, RLS
      on) plus `games.stadium` and `teams.color2`; `app/game_pages.py`, four routes on `routers/games.py`,
      `pipeline/ingest_injuries.py` (daily) and game plays from `ingest_plays.py`. Chosen from three
      mockups: Game Center, with two of Fantasy Desk's tabs on the recap and one on the preview, and no
      defense or kicking box score. ⚠️ **Production needs `ingest_plays.py --seasons 2025 2026`,
      `ingest_injuries.py --seasons 2025 2026`, `ingest_teams.py` and `ingest_schedules.py` run once
      after merge** to fill the new tables and columns
- [x] Player cards on the site (October 2026). The tweet kit's player card (D1) opens the player
      page, replacing its header, season radar and percentile panel, with the season and scoring
      pickers in its head (`components/player/PlayerCard.jsx`). From lg it splits in two, the
      percentile list on the right and a Floor and ceiling section under the weekly finish on the
      left (`components/player/FloorCeiling.jsx`). Every finish on the site, and on a tweet,
      is now coloured by five bands Nate set per position (`FINISH_BANDS`), and
      its head-to-head (D6) replaces the margin table and radars on the player page and the home
      page's Head to Head (`components/player/HeadToHead.jsx`). One new registry metric,
      `rushing_yards_per_game`, for the quarterback card. No migration
- [x] Featured games on the home page (October 2026). One game just played and one coming up,
      picked in `FEATURED_GAMES` (`constants/signals.js`); a pick outside the scoreboard's weeks
      falls back to the closest finish and the biggest total, so the week flipping first never
      shows last week's game. The recap takes the two slots Team Landscape and Air-Yard
      Distribution had: **targets and carries** (the kit's "Who got the ball") and **every
      possession**, the game page's `TouchTimeline` and `DriveChart`, as their own row. The Record
      Book moved beside Weekly Finishes, whose grid now stops at the coming week. The preview's **tale of the tape** (`TapeTracks`, the
      tweet kit's B3 as rank tracks) replaces Week N Environments. The charts draw at their card's
      measured width (`useElementWidth`), so they read in the narrow column and on a phone.
      Chosen from the tweet card mockups. Frontend only; the three retired cards stay in
      `components/home/`
- [x] No gaps on the home page (October 2026). Every two-column band stretches both columns to
      the taller one, and one card per band fills the difference with more of its own rows
      (`FillBox` in `components/home/primitives.jsx`): drive rows and tape rows grow, Weekly
      Finishes lists more players, Matchups more teams. The season band is now Floor and Ceiling
      and Weekly Finishes beside Head to Head and the Record Book. ⚠️ **A new two-column pairing
      needs one card that can fill, last in its column**, or the gap comes back. Measured at
      1,060 to 1,600px with a receiver pair, a back pair and every Weekly Finishes tab: no column
      ends short, and no card holds more than about a row of spare space
- [x] The Players tab (November 2026), from ten rounds of mockups. A **Players** dropdown (Player
      Dashboard: search every player since 2009 and last week's leaders; Player Comparison, moved from
      Explore with its old path redirected) and a **six-tab player page** at `/players/:id/:tab?` under a
      team-colour banner: **Dashboard** (role label, percentile radar beside the card's percentile bars,
      the fantasy game log, a game chart of every game hanging from that season's WR24 or position
      average, and Next game: what the opponent allowed to his position, each bar split into that
      offense's two most-targeted receivers or most-used back), **Stats** (Season Stats, the game log,
      every week ranked, the scatter), **Opportunity** (usage by week ranked among the position, run fan
      and how runs end, who threw to him, the passing network, the target map, the route tree),
      **Splits** (by situation from play-by-play and FTN charting, game splits), **Career** (the arc as a
      column per season, the profile as a table or charts that open bigger, the career table, this
      season against last) and **Compare** (head to head and both radars in one box, both players'
      lines, the closeness line). `app/player_page.py`, seven player routes and `/stats/week-leaders`;
      two tables (`play_routes`, `play_charting`, migration `9c4a1e7b2d58`, RLS on) from
      `pipeline/ingest_charting.py`. ⚠️ **Production needs, once after merge:**
      `ingest_charting.py --seasons 2025 2026` (FTN charting and 2025 routes) and, for older route
      trees, `ingest_charting.py --only routes --seasons 2016 ... 2024`
- [x] Insight removed, Schedule trimmed (November 2026). Nate built the Insight boards in a
      hurry and did not like them, so the **Insight** menu and its three boards (Opportunity
      Rating, Buy Low, Sell High) are gone, as are Schedule's **By Team** grid and **Vegas
      Board**. **Strength of Schedule moved to `/schedule/sos`**, so Schedule holds Games and
      Strength of Schedule. Every old path redirects keeping its query: `/insight/sos` to
      `/schedule/sos`, the Vegas and By Team paths to `/schedule/games`, and the Insight boards
      to the Expected leaderboard tab at All. Frontend only: the backend endpoints stay
      (`/stats/vegas` uncalled by the site)
- [x] Leaderboard toolbar (November 2026), from two rounds of mockups: the "Table toolbar"
      layout and the Display menu above, on the player and team boards. **Stat filters**
      (`where=` on `/stats/intelligence`), a **two-way sort** (`order=`), five display modes on
      one smooth green-yellow-orange-red scale (`--pctl-*`), centred columns, and **saved views
      for signed-out visitors** (in the browser, moved to the account on sign-in). Fixed
      `SAVED_VIEW_SECTIONS`, which had refused every signed-in leaderboard save since the
      September rebuilds. No migration
- [x] Percentile minimums (November 2026), from a mockup of three presets. A **rate** (and a
      few shares per position) is ranked only among players at their position's minimum per
      team game: QB 7 dropbacks, RB 3 carries + targets, WR 12 routes, TE 2 targets
      (`app/qualifiers.py`). Counting totals keep the games rule. A player below it is not in
      anyone's pool, but his own card still shows where he would rank: an **open bubble**
      (dashed, unfilled) on the player card, radar, head-to-head, Compare, career profile and
      the tweet kit. The leaderboards open with a **Qualified** chip in place of the old
      default minimums. No migration
- [x] Rank Race and the Highlighted Viz options (November 2026). Nate picked from seven mockups for the
      Highlighted Viz of the Week (https://claude.ai/artifact/JwXNiAPFvEZK37dUiuG4gY): the **Rank Race**
      (a position's leaders and their rank after every week) **replaces Floor and Ceiling** on the home page
      (`components/home/RankRaceCard.jsx`, `GET /stats/rank-race`, `app/rank_race.py`), and Every Touchdown,
      the Start Map and the Rank Race join the tweet kit (A13, C14, C15, C16, E5 in `tools/tweetkit/src/viz.js`,
      touchdowns from `GET /explore/touchdowns`, `app/touchdowns.py`). Every Touchdown is kept as a candidate
      for the hero slot. A week's rank counts everyone at the position who had played. From a second round,
      the **Shootout Meter** replaced the Tale of the Tape in the Week N Preview
      (`components/home/ShootoutMeterCard.jsx`, read from the scoreboard's `next` window) and joined the kit as
      C17, with C18 every game's win probability. No migration
- [x] The Highlighted Viz as a broadcast graphic (November 2026), from six restyles of the live passing network
      (https://claude.ai/artifact/LBQsMgDXgGDJ5RXz8h1E48, Nate picked A): the field on its side across the whole
      card with the passer's name on it (`components/home/BroadcastField.jsx`), the quarterback on the -5, and the
      five most-targeted receivers as a lower third of team-colour tiles inside the graphic (option D of
      https://claude.ai/artifact/DJJTHi6no9fhzdh45qjh2Z), so they export with it. The numbered callouts it
      launched with were cut at Nate's ask. Two other restyles joined the tweet kit as F7 (target share ring) and F8 (lineup cards).
      Frontend and kit only
- [x] Radars, pizzas and Player Comparison (November 2026), from the mockups at
      https://claude.ai/artifact/DHznB1dxof45Z2zR7SJ3Q1, Nate's picks. **Every radar prints the number outside,
      never the percentile**: the Career and Compare radars now put each player's own number under every label in
      that player's colour, as the Dashboard always did (the shape is the percentile; hover has both). **Player
      Comparison** is rebuilt on the player page's look: team banners, the percentile profile as three cards (a
      pizza per player in the tweet kit's D25 style with the headshot in the middle, one radar with a player in
      front, the strips), rolling lines (`?window=`) and the weekly finishes on
      the finish bands (`components/compare/`). The strips (`components/player/PercentileStrips.jsx`) also join the
      player page's Compare tab. The pizza is a **tweet card only** on the player page for now (Dashboard stays a
      radar); the kit's D25 (identity rose with The Athletic's labels) and D26 (back to back) read
      `PIZZA_STATS` in `constants/playerTabs.js` through `PIZZA_DEF` in `tools/tweetkit/src/pizza.js`: change both
      together. The comparison stat table is **S4**, picked from seven: the leaderboard turned on its side (players
      as rows, the tab's stats as columns, shaded by percentile with the percentile beneath, sortable,
      `components/compare/CompareTable.jsx`). The receivers' Depth of target card was removed from the page, and
      the kit's D27 to D29 (`tools/tweetkit/src/trio.js`) are the three profile cards for one to three players.
      Frontend and kit only
- [x] Swarm (November 2026), from a mockup of three layouts
      (https://claude.ai/artifact/RRUZTFjqdRYYbGq5TyT6aT, Nate's picks). Explore's second page, at
      `/explore/swarm`: every player at a position on one stat as a vertical bee swarm, the
      height his number and the background the percentile of it, dots in team colours, up to ten
      named with a headshot (the top five fantasy scorers by default), or everyone as a headshot.
      Pre-built swarms per position are Nate's, in `constants/swarms.js`. **The corner watermarks
      are drawn into the chart and cannot be turned off**, on the page or in an export. The tweet
      kit's F9 is the same chart with any stat at any position and no cap on names. Frontend and
      kit only
- [x] Scatter on the Swarm's layout (December 2026). Explore's Scatter has the same side rail (position,
      a dropdown of its pre-canned charts, dots or headshots, the Qualified chip, up to ten highlighted
      players, image export), dots in team colours on a plain background (a percentile gradient was tried
      and dropped: a dot's place already says it), and the same two corner watermarks that cannot be
      turned off. The pieces both pages use are
      `hooks/usePlayerField.js` and `components/explore/ChartRail.jsx`; the geometry is `utils/scatter.js`.
      The player page's and Player Comparison's scatters keep `ScatterPlot`. The tweet kit's F10 is the
      same chart, from the site's charts or any two stats at any position. Frontend and kit only
- [x] The Mix theme (December 2026), from five rounds of mockups, the last the live site
      restyled page by page (https://claude.ai/artifact/44Sycmvc2XxHwXAfgqRo1H): Liquid Glass's
      frosted cards and Inter become solid cards, zinc greys, Geist and Geist Mono, 8px
      controls and an ink primary button, everywhere at once, because every page reads the
      same tokens and `.glass-*` classes. Every chart and every colour that carries meaning
      is unchanged. Frontend only; the tweet kit keeps its own copy of the old look for now
- [x] Home page on Nate's layout (December 2026), from round 3 of the redesign mockups
      (https://claude.ai/artifact/XFiYzvC88VwmC4V3L8PQa3, option 6) and round 7's picks
      (https://claude.ai/artifact/DRwD4AyCTBfSStcEZur6j5), in the Mix look: a moving score
      ticker, Find a player, four Season leaders cards (round 8: the leader in a spotlight), the week's leaders as
      headshot cards, Head to Head (headline numbers and percentiles on one card) beside Weekly
      Finishes (a tracker per player, with a top 12 or top 8 ring), the week's preview (Matchups
      beside the Shootout Meter) and a card per Explore tool (`components/home/`: `ScoreMarquee`,
      `PlayerSearchHero`, `LeaderCards`, `WeekLeadersRail`, `HeadToHeadDuel`, `FinishesTracker`,
      `ShootoutLeaderboard`, `ExploreTools`, `HubParts`, `fx`). Every request is one another page
      already makes. The Highlighted Viz, the featured recap, the Record Book and the Rank Race
      left the page (the Rank Race is to move to Explore); their components are kept. Adds the
      `motion` npm package. Frontend only
- [x] Deployed: Vercel (frontend) + Render (backend) + Supabase (database)
  - Frontend: https://secondlevel.app, served from `www.secondlevel.app` (the bare domain
    and the old https://gridiron-livid.vercel.app redirect there). The browser's origin is
    the `www` one, so that is what Render's `CORS_ORIGINS` and Supabase's Site URL and
    Redirect URLs must hold. A future move changes all three
  - Backend:  https://gridiron-api-t6hz.onrender.com
  - Auto-deploys on push to main

---

## Notes for Claude Code

- Always read this file at the start of every session before writing any code
- **Run the backend tests after touching `app/auth.py`, `app/routers/account.py`,
  `app/schemas/account.py`, or any migration** — `cd backend && .venv/bin/python -m
  pytest`. That is the one area where a bug means one user reading another user's data,
  which is why it is the part with tests. A new account endpoint needs an isolation test
  (user B gets a 404, never a 403) in `tests/test_cross_user_isolation.py`; a new
  migration means bumping `EXPECTED_HEAD` in `tests/test_harness.py`, and if it touches
  an account table, adding it to `tests/test_rls.py`
- **The test suite builds its schema by running the migrations, never
  `Base.metadata.create_all()`.** Keep it that way: the RLS lockdown (`8f73b5b2b1a1`)
  adds no table and no column, so a metadata-built schema would silently drop it and
  every test would still pass — see `tests/test_rls.py`
- **Keep [`ARCHITECTURE.md`](ARCHITECTURE.md) up to date.** It is the living map of the
  repo (what every file/folder is and controls). Whenever a change alters the project's
  structure — a new top-level file/folder, a new backend router/model/schema, a new
  frontend page/component/hook/service, a new pipeline script, a new env var, or a
  deployment change — update the relevant section of ARCHITECTURE.md in the *same*
  change, bump its "Last updated" date, and add a line to its changelog. Follow the
  "How this document is maintained" checklist at the bottom of that file.
- When in doubt about scope, refer to the "Out of Scope" section — do not build ahead
- Frontend and backend are fully decoupled — frontend talks to backend via HTTP only
- Prefer simple, readable solutions over clever ones
- When adding a new **stored** metric, add it to the database schema, the pipeline, the
  API response, AND the frontend constants file — all four places. **Derived** metrics
  (`derived` / `scoring` / `expected` / `intelligence` / `composite` aggregations) skip
  the schema and pipeline: they are a registry entry plus the code that computes them
  (`app/scoring.py`, `app/aggregation.py`, `app/intelligence.py`, or
  `app/custom_metrics.py`) plus the frontend constants
- A **`composite`** metric (M4) is the cheapest kind to add: one registry entry with a
  `formula` string (`"red_zone_targets+rush_att_inside_5/games"`), parsed at import time
  by `app/custom_metrics.py` and evaluated by the same engine that serves user-defined
  custom metrics. No other backend code. A typo fails at startup, not at request time
- `app/aggregation.py`'s `metric_expr()` is the **single** place a metric id becomes a
  SQL expression. Add a new aggregation kind there, not in a router — the leaderboard,
  the scatter, and the intelligence engine all depend on it agreeing with itself
- Insight scores (M3) are never stored. They depend on both the scoring config and the
  league config, so a stored score would need a row per context — the same reason M2
  stores expected *components* rather than expected points. All weights and thresholds
  live as documented constants at the top of `app/intelligence.py`
- ⚠️ **Never stored does not mean recomputed on every request.** It did, and in September
  2026 it exhausted Supabase's Disk IO budget: `player_stats` does not fit in the free
  instance's memory, and the career baseline scanned every earlier season on every
  Insight, player and draft request (~165 MB a request, measured). `app/cache.py` holds
  query-time results in process, keyed on a **data version** from Postgres's own
  insert/update/delete counters, so any write forces a miss. Before caching something
  new, three rules: **nothing with user data in it** (a watchlist or a private board is
  applied *after* the cached read), **callers get copies** if they modify what they read,
  and remember the cache is **off under `ENVIRONMENT=test`** (a rolled-back test
  transaction never moves the counters), so a cached path needs its own test with the
  cache switched on, as `tests/test_engine_cache.py` does. And measure **pages, not
  rows**: narrowing a query to fewer rows saved nothing here, because those rows were
  spread across most of the table
- **Whole responses are cached too, where the URL is the whole question.**
  `cached_response` in `app/cache.py` stores the encoded body of `/stats/leaderboard`,
  `/stats/scatter`, `/stats/compare` and `/stats/sos` (plus the Explore endpoints),
  keyed on the query string plus the data version, because the home page sends them the
  same URLs on every visit and they were ~110 MB of pages a visit with every engine cache
  warm (SOS alone was ~45 MB, four calls from the matchups card, until October 2026). It
  suits an endpoint whose answer is a function of its query parameters and nothing else:
  no auth dependency, no clock. A `player_ids` filter is fine, since the ids are in the
  key and the value holds only public stats. Adding one is a decorator and a
  `request: Request` parameter; size the store from measured bodies (the largest
  leaderboard a request can ask for is 718 kB)
- **Requests missing the same cache entry at once share one computation** (October
  2026). `VersionedCache` lets the first compute and the rest wait for its answer, or
  its error. They used to all compute, which on a cold process (every restart, and every
  time Render's free instance wakes from sleep) doubled what the home page read: ~500 MB
  against ~250 MB, measured locally. A request never waits on a computation it is itself
  running, and one waiting past `WAIT_SECONDS` computes on its own, so the waiting cannot
  deadlock. A waiter holds its pooled connection while it waits
- ⚠️ **`MIN(week)/MAX(week) WHERE season = …` is the most expensive cheap-looking query
  in the app.** With accurate statistics Postgres answers it by walking the `week` index
  from each end and discarding other seasons' rows — and the season in progress holds
  only low week numbers, so the MAX scan walks nearly the whole table first: ~110 MB of
  random reads for 2026 in week 1, against ~6 pages from an index led by `season`. Three
  surfaces asked it separately (Insight windows, the trending card, the percentile pool's
  denominator); it is now `week_bounds()` in `app/seasons.py`, cached per data version.
  Production had not flipped to that plan yet (its statistics were stale enough to keep
  the season-index plan) — **which is the point: a plan can change under you when
  autovacuum next analyses the table**, which is why the cache was not treated as the
  fix. Migration `1dbc965aa956` adds a `(season, season_type, week)` index (712 kB, B-tree
  dedup on the repeated leading columns) and the query is 6 pages in any season
- **Deleting rows does not shrink a table.** Postgres keeps the freed pages for reuse, so
  a delete or a rewritten column shows up as free space rather than as a smaller file —
  `player_stats` was 140 MB holding 60 MB of rows after the M8/M11/M12 backfills. Only
  `VACUUM FULL` (or `CLUSTER`) returns it, both of which lock the table for the rewrite
  and cannot run inside a migration. A weekly enrichment pass re-bloats slowly and
  bounded; a full-history backfill does it all at once
- The scoring grammar (`app/scoring.py`) and league grammar (`app/league.py`) each have
  a frontend mirror (`constants/scoring.js`, `constants/league.js`) — change both
  together, or a spec the editor builds will 400 on request. The custom-metric grammar
  (`app/custom_metrics.py`) has **no** mirror today: its builder UI was deferred, and
  the engine's only current job is evaluating the registry's `composite` metrics
- ⚠️ **The UI offers four scoring presets and nothing else** (September 2026). The
  per-stat "Customize" panel and the saved league profiles that wrapped it were cut
  before launch: a scoring editor invites a manager to reproduce their exact league,
  and a *half*-reproduced league is worse than an honest approximation, because every
  number on the page is then quoted in a scoring nobody plays. The backend grammar is
  unchanged and still parses overrides, so this is reversible — but note
  `constants/scoring.js`'s `parseScoring` now **normalises**: an override clause
  surviving in an old shared link or in `localStorage` resolves to its bare preset,
  because showing "PPR" in the picker over a table priced as something else is the one
  failure worse than dropping the customisation. The same cut took the league-size and
  starting-lineup editor, since replacement level was its only visible consumer and
  VORP is retired; `useLeague()` is now a constant returning `DEFAULT_LEAGUE`
- The **Scatter builder is curated, not open-ended** — users pick a position group and
  a question, never raw axes (`frontend/src/constants/scatters.js`). Two metrics chosen
  at random usually make a meaningless cloud; the curation *is* the feature. Adding a
  chart is one entry there, with no backend change
- The **Comparison table shows lead margins, not percentiles** — the leader's value plus
  how far clear they are of the runner-up. Direction comes from the registry's
  `higher_is_better`, so "leading" fumbles means the fewest. It also shows only metrics
  whose `applies_to` covers *every* compared position, so mixed-position comparisons
  never render empty rows
- Chart series colours come from the `--series-1..5` CSS tokens (a fixed categorical
  order, never cycled, keyed to the entity rather than its rank). They were validated
  for colour-vision separation and contrast against both themes' surfaces — adding a
  sixth hue means re-validating, not guessing. Never reuse `--accent`/`--pos`/`--neg`
  for a series: those carry meaning a series identity must not borrow
- **Accounts are a persistence layer, never a gate.** Nothing in the product requires
  signing in, and no account UI renders when signed out or when Supabase is
  unconfigured. Any new account-aware control must be invisible (or, if it aids
  discovery, disabled) rather than a prompt to sign up
- **`app/auth.py` must never learn how a user signed in.** It verifies whatever Supabase
  signs. That is why swapping Google OAuth for email auth cost one backend line; keep it
  that way, and add sign-in methods purely in `services/supabase.js` + `AuthDialog`
- **A modal opened from the header must be portalled to `document.body`.**
  `.glass-header`'s `backdrop-filter` makes it a containing block for `position: fixed`,
  so an overlay rendered inside it gets clipped to the header instead of the viewport
- **`SUPABASE_URL` / `VITE_SUPABASE_URL` are the *project* URL**, never one of the API
  endpoints shown beside it in the dashboard. A `/rest/v1` suffix breaks the frontend
  (auth calls land on PostgREST → `PGRST125`) and the backend (the JWKS lookup 404s →
  every signed-in request returns "Invalid or expired token"). Both now guard against
  it, but the failures are opaque — check `GET /api/v1/health/auth` first
- **A rejected token never says *why*, so don't infer config health from a 401.** Bad
  signature, unreachable JWKS, and wrong issuer are one response by design.
  `PyJWKClientError` subclasses `PyJWTError`, so a probe with a forged token returning
  "Invalid or expired token" proves only that it was rejected — **not** that
  verification is wired correctly. `GET /api/v1/health/auth` is what answers that
- **The URL outranks the account.** Scoring/league resolve
  `URL > active profile > localStorage > default`. Never invert this: a shared link
  carrying `?scoring=` has to show the sender's league to whoever opens it
- **No account endpoint may accept a user id.** The id comes from the verified token
  and nowhere else, so no request shape can reach another user's rows. Filter every
  lookup on `user_id` *and* the primary key, so a guessed id 404s like a missing one
- ⚠️ **Every table in `public` must enable RLS in the migration that creates it —
  the NFL tables included** (see `8f73b5b2b1a1`, `69b660509e58`, `0fd5c30c9287`).
  Supabase serves the whole `public` schema through PostgREST, and its default
  privileges grant the publishable `anon` key **ALL** on new tables there — so a table
  without RLS is world-readable *and writable*, bypassing the API entirely. The backend
  and the pipeline both connect as the table owner and bypass RLS, so this costs
  nothing. Create **no policies**: a policy is the first step toward the browser talking
  to the database directly, which this architecture rejects
- ⚠️ **"Public read-only reference data" is not a privilege level, and NFL tables are
  not exempt.** That exemption is exactly what left `player_target_depth` (214,889
  rows), `player_rankings` and `depth_chart_entries` readable *and writable* by anyone
  holding the bundle's anon key, from the day each was created until Supabase's linter
  flagged them. Reading is free; `DELETE FROM player_stats` is a full 1999–2025
  backfill. Note the shape of the near-miss: RLS had been switched on for the *original*
  four tables in the Supabase dashboard, which protected the tables that existed the day
  it was clicked and silently exempted every table added afterwards — a fix applied
  out of band is a fix that only one environment has. It belongs in a migration.
  `tests/test_rls.py` now enumerates the schema rather than a hand-maintained list, so
  the next missed table fails the suite instead of shipping
- ⚠️ **A new top-level section needs adding to `SAVED_VIEW_SECTIONS`** in
  `backend/app/schemas/account.py`, or saving a view there 422s. The September 2026 rebuilds
  moved the boards to `/leaderboards`, `/teams`, `/schedule` and `/players` without it, and
  every signed-in "Save view" on a leaderboard failed until November 2026
- **A leaderboard stat filter narrows the board, never the pool** (`where=`, applied after
  scoring like the team and watchlist filters), and it runs server-side because the board
  pages 50 rows: filtering the page in the browser would miss everyone on later pages.
  Shares are typed as percentages and stored as fractions, the Query Builder's grammar
- **A rank is coloured by where it sits in its own pool** (`rank_pools`), never by the
  percentile beside it: ties share a rank, so every receiver with no fumbles is #1 while his
  percentile is a mid-rank in the high 60s
- **Board filters belong in the URL** (`useUrlState`), not `useState` — that is what
  makes a board link shareable and a saved view worth saving. Keep defaults out of the
  query string, and pass a whitelist for anything the API would reject
- A **watchlist filter narrows output only on the Insight boards.** Those scores are
  percentiles within a position pool, so filtering before scoring would silently
  redefine what a percentile means. On the leaderboard it goes in the SQL
- **SOS difficulty is a percentile, never a rank.** "The number one defense against
  receivers" and "the number one schedule" point in opposite directions, and a board
  cannot afford that ambiguity. `app/sos.py` returns 0–100 where **higher is harder**,
  which also says *how much* harder rather than only which side of the median. Byes are
  skipped rather than averaged in — an absent fixture is not an easy one
- **SOS always states its basis.** Defensive numbers come from games played, so in
  August they are necessarily last season's, and defenses change over an offseason.
  `resolve_basis()` switches to the current season after `MIN_BASIS_WEEKS`; there is
  deliberately **no blend** across seasons, because a number that is 60% one year and
  40% another is harder to argue with than either
- **`load_teams()` publishes 36 franchise codes; only 32 play.** LAR, OAK, SD and STL
  are historical codes sitting beside their current equivalents (LA, LV, LAC, LA). They
  used to be ingested, which ranked 36 teams on the SOS board and gave the team page an
  empty 200 to render. `ingest_teams.py` now keeps only teams that appear in the
  schedule for the seasons in scope — **derived from the schedule, never a hardcoded
  exclusion list**, so it stays correct when a franchise moves or `FIRST_SEASON` changes
  — and migration `8530feb2c2ff` deleted the rows already written. `GET /teams/{id}`
  404s for a team with no games in any season. A *per-season* filter is still needed
  wherever a surface ranks teams, which is a different question: a real team can have no
  fixtures in the season being asked about
- ⚠️ **A table of *current state* cannot be maintained by upsert.** `depth_chart_entries`
  holds where a player sits today, and a cut player does not reappear with a worse rank —
  he stops appearing at all, so an upsert never touches his row. Use
  `replace_scoped()` in `pipeline/db.py`: delete and rewrite a whole scope (a team) in
  one transaction, and only for scopes the feed actually contains, so a failed download
  cannot empty a team. Every other ingest here is append/update and stays an upsert
- **The schedule is stored home-team-first.** `games.spread_line` is positive when the
  *home* team is favoured, so any surface showing a game from one team's point of view
  has to flip the sign on away games and swap the scores. Implied team total is
  `total/2 ± spread/2` — derived at query time, never stored (`app/vegas.py`)
- **An unpriced game is a state, not a zero.** The market prices a few weeks out plus
  scattered look-ahead lines, so most of a season carries no line in August. A null must
  render as "no line" and sort *last*, never as a low total — and any week picker should
  say how much of a week is priced before someone clicks it
- **A rank comparison must count the same players on both sides.** The Draft Value
  Board's gap is `market_rank - value_rank`, and both are dense ranks over *the players
  we can value* — never the market over everyone and us over a subset, which compresses
  our ranks upward and manufactures value at the tail (the first build reported a +301
  gap on a deep tight end this way). Any future board that subtracts one ordering from
  another inherits this rule
- **The draft board values with *expected* points, not actual.** Actual VORP ranks last
  season's results, so touchdown luck rides into the gap and the board recommends
  variance. Expected VORP ranks the opportunity behind them. It is also why the board is
  honest about what it is: last season's usage against next season's market, so a gap
  can be news about the offseason rather than a mispricing
- ⚠️ **A private ranking source may never leave the server on its own** (M9). Several
  boards blended into the Second Level Consensus are paywalled, so `app/rankings.py`'s
  source registry is **fail-closed**: only a source marked `public` can be named in a
  request or returned by name, and a source nobody registered can reach a user *only*
  as one un-named input to an average. Private, unknown, another user's board and
  never-existed all produce the identical 404, so the endpoint is never an oracle for
  which boards we hold. Dropping a new CSV into `pipeline/data/rankings/` exposes
  nothing by default — which is the right way round for this to fail
- **Blending two boards means densifying each one first.** A source's own numbering is
  not comparable across boards (ECR carries decimals, an expert's list carries gaps);
  its *ordering* is. And a player a board omits is imputed at that board's depth + 1
  rather than skipped — that constant penalty is what lets a 434-name board blend with
  a 150-name one without truncating the result to 150. Requiring two sources before
  ranking a player did exactly that truncation, which is why one is now enough with
  `sources_count` shown on the row
- **A ranking board is current state, so it is replaced, never upserted** — the same
  rule as `depth_chart_entries`. A player dragged off a board does not reappear with a
  worse rank; he stops being on it. `rank` is stored densely and the whole board is
  rewritten on every save, which is also why the API takes **no rank field**: position
  in the list is the rank, and a second representation would be something to disagree
  with
- **The mock draft runs in the browser; the server owns the board and the grade.** A
  mock is ~150 picks with nothing to cheat at, and a round trip per pick would make the
  room feel like a form. It is also what keeps a mock **ungated** — the draft mirrors to
  `localStorage` and resumes for everyone; signing in adds a history and nothing else
- **Bots draft from the setup board; the user's board is a view.** Switching the
  available-players ordering mid-draft must not change a single bot decision, or picking
  a better cheat sheet would also change the room you are practising against. With no
  ADP to work from, bot reach and fall are drawn from the consensus's **own
  disagreement** — a contested player moves, a unanimous one does not
- **A draft is graded on expected points, and the lineup is filled on actual ones.**
  Two different questions: who to start is a *points* question, who won the draft is a
  *value* question. Grading on last season's results would reward whoever drafted the
  most touchdown luck. An unvaluable pick scores zero rather than being imputed to
  replacement level, and the count of those is shown beside the score
- **Consensus rankings are an opinion, not a measurement.** `load_ff_rankings` has no
  projected points and no ADP. Never run a rank through the scoring engine — it is
  already frozen in someone else's scoring. What *is* league-aware is which variant we
  read (superflex leagues get `redraft-op`)
- ⚠️ **A feed also reports NaN, and NaN is worse than a zero.** Postgres `FLOAT`
  accepts IEEE NaN, and NaN propagates through aggregates instead of being skipped the
  way NULL is: one bad value made `AVG(target_share)` return NaN for all 149,913 rows,
  and `MAX` return NaN too, because Postgres sorts NaN above everything. Nothing
  raises — a leaderboard, an Insight percentile pool and a scatter axis all just stop
  producing numbers. `load_player_stats` publishes ~305,000 NaNs across `target_share`,
  `air_yards_share` and `wopr` in 1999–2008 plus six infinities; all but one were being
  caught *incidentally* by the M8 availability mask, which exists to describe what the
  NFL measured and is not a float sanitiser. `pipeline/db.py`'s `scrub_non_finite()`
  now coerces every non-finite float to NULL inside **both** write helpers (`upsert`
  and `replace_scoped`), so a new ingest script inherits the guard rather than having
  to remember it, and migration `b3f81a5c2d47` cleaned the row that got through.
  `tests/test_non_finite_scrub.py` derives the writer list from db.py's own AST, so an
  unguarded write path fails the suite the day it lands. **Never write the guard as
  `if not value`** — that erases a real `0`, which is exactly the distinction the
  availability layer rests on
- ⚠️ **A feed reports what nobody measured as `0`, not as NULL — never store it.**
  This is the single most dangerous thing about the 1999 range: a 2004 receiver with 90
  catches arrives carrying `targets = 0`, and a zero sorts, averages, and poisons every
  share and percentile built on it. `pipeline/availability.py` masks these at ingest so
  the database never holds one. Adding a stored column means asking *which seasons it
  actually exists in* and adding it there — the default (absent from the table) is
  "available from 1999", which is a claim, not a fallback
- ⚠️ **Bench spots move replacement level more than any starting slot.** `LeagueConfig`
  gained `bench` (M12) because replacement level is "the best player you could pick up
  instead", and that is the last *rostered* player, not the last *startable* one. Six
  bench spots in a 12-team league take WR replacement from WR42 to **WR74** and RB
  replacement PPG from 11.4 to 6.1 — which reorders VORP, not just rescales it. Bench
  slots are shared out **in proportion to how each position is started**, the same
  assumption the flex allocation makes; the known weakness is QB in a one-QB league,
  where most managers stream rather than roster two, so QB replacement runs slightly
  deep. Documented in `replacement_ranks`, and it is a model rather than a measurement
- **A filter narrows the board, never the percentile pool.** A position group can span
  positions (WR/TE, RB/WR/TE), so "receivers and tight ends" is one view, and a tight end
  in it is still ranked among tight ends. CeeDee Lamb and Brock Bowers both gained 1,194
  receiving yards in 2024 and read 96th and 99th percentile respectively, which is the
  behaviour working rather than an inconsistency. Same rule as the team filter and the
  watchlist
- ⚠️ **Tailwind's `/opacity` modifier does not work on this project's colour tokens.**
  `tailwind.config.js` defines them as `accent: "var(--accent)"` and so on, and those
  variables hold *hex* colours — so `bg-accent/45` compiles to
  `rgb(var(--accent) / .45)`, which is invalid CSS and renders **fully transparent**,
  silently. It fails with no warning at build or run time: the element is simply not
  there. Every translucent token fill in the codebase uses
  `color-mix(in srgb, var(--token) 45%, transparent)` instead — see `PositionTag`,
  `FinishChip`, `StatTable`. This bit the M10 schedule redesign, where half of every
  implied-total split bar was invisible. Either write the `color-mix` inline, or give
  the token space-separated channels; do not reach for `/NN`
- ⚠️ **A solid `--accent` fill cannot carry small text in the light theme.** White on
  `--accent` (`#00b06a`) measures **2.83:1** — the same finding `FinishChip` already
  records for `--pos`, and the same reason `--series-4` cannot take white ink. The
  Vegas board's offence bars print their numbers *beside* the bar rather than on it.
  When a value has to sit on a token fill, tint the fill and mix the text toward
  `--fg`; when it does not, put it on the card surface and the question disappears
- **A stat's definition has to arrive before the reader moves on.** The native `title`
  attribute waits roughly a second and renders in OS chrome, which made the one place a
  metric is explained look like an error message. `components/StatTooltip.jsx` shows in
  90ms — short enough to feel free, long enough not to strobe while sweeping a
  35-column header row — and is portalled to `document.body` for the `backdrop-filter`
  stacking reason that applies to every popover here
- ⚠️ **The metric registry must not be cached forever client-side.** `useMetrics` used
  `staleTime: Infinity`, so a tab left open across a deploy kept the old registry — and
  every metric added since rendered as its **raw id with an unrounded value**, because
  the client had neither a label nor a format for it. It is an hour now, plus a refetch
  on focus. `formatStat` also rounds when it has no format spec: a table printing
  `7.542857142857143` looks broken in a way "unlabelled column" does not
- ⚠️ **A new `aggregation` kind must be added to `ALLOWED_METRICS` in
  `routers/stats.py`, or its columns render but cannot be sorted.** `RATE_METRICS` (the
  `per`-based half of `derived`, added in M10) was missed, so `epa_per_play` shipped as
  a column whose header returned 400 — visible only if someone clicked it. Sortability
  is derived from the registry's aggregation kinds and that set is the single place
  they are enumerated
- **A leaderboard is a tab and a position group, and both are in the URL.** The tab is the
  path (`/leaderboards/usage`) and the group is `?positions=` (`WR,TE`, or `all`; the
  default RB/WR/TE stays out of the URL). A preset exists per group per tab in
  `constants/leaderboards.js`, and All has no Tracking preset because no tracking stat
  applies to quarterbacks and receivers alike. The fourteen M12 board paths redirect to
  the tab and group that answer the same question (`LEGACY_BOARD_REDIRECTS`), keeping
  their filters, because saved views (M5) stored them
- ⚠️ **A column change must never cost a request.** The leaderboard asks
  `/stats/intelligence` for percentiles on **every stat the position group has**
  (`poolColumns`), not the columns on screen, and rows already carry every stat. So the
  query key depends on the group, season, filters, sort and scoring only, and Edit Columns
  redraws the table in the browser, which is what makes a live editor affordable. Sending
  the visible columns as `percentiles=` instead would refetch on every tick and every drag
- **A custom board keeps the user's order, and its headers follow it.** Neighbouring
  columns from the same tab share a header, so dragging a stat between two sections
  splits them rather than the headers forcing an order. `cols=` absent means "no custom
  board yet" and `cols=` empty means "the user cleared every column", which is why the
  page reads it raw rather than through `useUrlState` (which treats empty as default)
- **Split along the *coverage* seam, not the column count.** Tracking is its own tab
  because Next Gen starts in 2016 and PFR charting in 2018: mixed into the other tabs,
  a third of their columns would be dimmed for most of the seasons we hold. A split that
  leaves both halves answerable in the same eras is a worse split even when it balances
  the column counts better
- **`dropbacks` is attempts + sacks, and it exists because sacks now do.** Attempts
  alone flatter a quarterback by omitting the plays where the pass never happened; a
  sack is a dropback that went wrong, not a play that was never called. Available from
  1999 like both its inputs. Consider it the denominator for any future quarterback
  rate — `epa_per_play` still divides by attempts + carries because it predates this
- **A percentile is only offered where the ranking means something.** Passing yards are
  ranked among quarterbacks and nowhere else; a receiver with one gadget completion is
  not "99th percentile passing". `PERCENTILE_POSITIONS` in `app/percentiles.py` overrides
  the registry's `applies_to` where the two questions differ — rushing is the real case,
  since receivers keep the *column* (jet sweeps are real) but not the *rank*. Where a
  rank is withheld the value still shows and the UI renders a dash, so "not ranked" stays
  visibly different from "no data"
- **The sorted column is marked in its header, not down the whole column.** Accenting
  every value in it spends the one colour that means "good" on something that means
  "you clicked here" — on a 30-column board that is a meaningless green stripe. Section
  headings use `text-fg` for the same reason: they are structure, not data
- ⚠️ **`useUrlState`'s setter takes an updater function**, and any control deriving its
  next state from its current one must use it: a multi-select computing `next` from a
  captured prop loses every click landing before the re-render
- ⚠️ **Write the query string through `useLiveSearchParams`, never React Router's
  `useSearchParams` directly.** The router's setter hands an updater the params from the
  last render, so two writes in one click both start from the same old URL and the second
  erases the first. That left most of the Explore tab dead from launch until October 2026:
  every handler that changes one thing and resets another (`setSeason(v); setWeeks("")`)
  did nothing. The live hook reads `window.location`, which `BrowserRouter` updates
  synchronously, so any number of writes in one tick compose. `useUrlState`, `useScoring`,
  `useTableView`, Compare and the Query Builder all go through it
- **A percentile pool is never narrowed by a filter.** `app/percentiles.py` builds one
  pool per (position, season) from the whole league, deliberately ignoring the team
  filter, the watchlist and the caller's `min_games`. "84th percentile" is a claim
  about the league; if narrowing a board to one roster silently redefined it, the number
  would be worse than useless. It is the same rule the Insight boards already follow,
  and the pool qualifier is theirs too (`QUALIFY_FRACTION`) rather than the display
  filter — a pool containing every one-game call-up moves every percentile in it
- ⚠️ **A rate's pool also needs volume** (November 2026, `app/qualifiers.py`, Nate's rules):
  QB 7 dropbacks, RB 3 carries + targets, WR 12 routes, TE 2 targets, **per team game**, so
  the bar grows with the season. Gated: every rate (read from the registry, so a new rate
  is gated the day it lands: a weighted mean, a `derived` with `per`, a composite divided by
  anything but games) plus `GATED_EXTRAS` per position (a QB's rushing yards per game; a
  back's rush, target, route and opportunity shares; a receiver's or tight end's target,
  route and air-yard shares and WOPR). **Counts are never gated.** A player below it is
  still given a percentile, against the pool he is not in, and `as_if` on the row names
  those, so every surface draws them open (`utils/qualifiers.js`, `AsIfNumber`,
  `PercentileBar open`). Routes count only over team games that have routes (2026's are
  hand-loaded days behind the stats), and a receiver uses 2 targets per team game before
  2016. Team games come from `player_stats`, not the schedule, because a score lands hours
  before its stat lines. Not gated on purpose: Insight scores' own pools
  (`app/intelligence.py`), weekly ranks (one game, no sample) and the tweet kit's league
  leaders card (F3, which states the NFL's own minimums)
- **Direction is corrected before a percentile leaves the server.** The registry's
  `higher_is_better` is applied in `PercentileIndex.for_row`, so 95th percentile always
  reads as good — including for drops, interceptions and pressure rate. No UI should
  ever have to know which way a metric points
- **Every player leaderboard tab is served by `/stats/intelligence`, not
  `/stats/leaderboard`.** TDs over expected (on Expected) exists only at query time, and
  the intelligence path reads the cached scored season (`app/cache.py`), where the
  leaderboard endpoint caches only whole responses (`cached_response`), so every new
  combination of filters, sort and page rebuilds its percentile pool from a full-league
  aggregate. The percentile index is built from the *scored* rows, which is also the only
  place the query-time columns exist. Note it returns only players who clear the games
  threshold (`QUALIFY_FRACTION`), which the page states under the table
- ⚠️ **`ingest_stats.py --skip-pbp` writes NULL into the play-by-play columns**, it does
  not leave them alone. It is a fast path for a fresh load, not a way to refresh the
  other columns — using it on a populated database erases red-zone targets, the
  inside-10/5/2 carries and unrealized air yards for every season in the run
- **Pro Football Reference charts everyone on the field**, including linemen and
  defenders this project does not store, so `ingest_pfr.py` filters on
  `load_stat_keys()`. Without it the insert trips the `players` foreign key on the
  first guard PFR charted. Its percentages arrive as **0-1 fractions**, which is the
  opposite of the NGS feed — check the scale of any new feed against real data
- ⚠️ **NGS's weekly feed is a *biased subset* of the season, not a sample of it.** A
  weekly row needs roughly 15 attempts, 5 targets or 10 carries, so a player's quiet
  games are simply absent — measured on 2024, a receiver's published weeks cover a
  median 79% of his targets and a back's 86% of his carries, while a starting
  quarterback clears the bar every week at 100%. So a season aggregate weighted from
  these rows describes a player's *busier games*: Marvin Mims's 2024 separation comes
  out at 5.58 against the 5.21 on NGS's own season row, from four published weeks out
  of seventeen. Our per-week target counts match NGS's exactly, so the weighting is
  right and the sample is what differs. Documented rather than corrected, because
  correcting it means storing NGS's season row as a second grain and `player_stats` is
  per game
- **NGS publishes its own CPOE and its own depth of target, and they are not ours.**
  `cpoe` and `adot` come from nflverse play-by-play;
  `ngs_pass_completion_pct_above_expectation` and `ngs_rec_intended_air_yards` come
  from the NGS model. They disagree by a point or two and are supposed to — which is
  why the `ngs_` prefix exists and why they are separate registry entries rather than
  one column with two sources
- **Half of NGS's percentages arrive 0–100 and half do not.** `aggressiveness`,
  `catch_percentage`, `expected_completion_percentage`,
  `percent_share_of_intended_air_yards` and `percent_attempts_gte_eight_defenders` are
  0–100 and are divided by 100 at ingest, because every share in this database is
  stored 0–1 (the frontend's `pct` formatter multiplies). But `rush_pct_over_expected`
  already arrives as a fraction, and `completion_percentage_above_expectation` is a
  signed difference in percentage points matching the existing `cpoe` scale — neither
  is scaled. Measured against real data before it was written, not assumed
- **The two availability tables are mirrors — change both together.**
  `pipeline/availability.py` decides what is *stored*; `backend/app/availability.py`
  decides what the UI *offers* and rides along on every `MetricDef`. If they drift, the
  UI either offers a permanently empty metric or hides one that has data.
  `tests/test_availability.py` fails on any disagreement. A **composite or per-game**
  metric needs no entry at all: its window is derived by intersecting its inputs
- **An aggregate that matches is not evidence the attribution does.** The first build of
  M8 "rescued" 2006–2008 targets from `load_ff_opportunity`, whose league total is
  exactly the right size. Per player it was reporting receptions — Randy Moss's 2007
  came out as 105 targets and 105 catches, because the unattributable incompletions sit
  pooled on ~700 rows a season with no player id. Validate a backfill **per entity**,
  and never on the seasons where both sources are healthy
- **A score must not quietly renormalise around a season-wide gap.** `_weighted_score`
  drops missing terms and reweights the rest, which is right when *one* player lacks a
  career baseline and wrong when an input is absent for *everyone*: before 2009 that
  turned Fantasy Opportunity Rating into a usage-only number still labelled as half
  expected points. Composite scores now require their defining input (`FOR_REQUIRED_INPUT`,
  `REGRESSION_REQUIRED_INPUT`) and return None rather than a redefined score
- **A row's team comes from its stat lines, never from `players.team_id`.** That column
  is who employs someone *now* — right for a profile page, wrong for a season row. It
  put Torry Holt's 2004 in Jacksonville. Season aggregates take the team from the
  player's latest game in the window and report `teams_played_for` so a mid-season trade
  can be marked rather than silently resolved
- ⚠️ **The schedule and the stats feeds disagree about historical team codes.**
  `load_schedules` records the code in use at the time (`STL`); `load_player_stats` and
  `load_pbp` normalise every franchise to today's (`LA`). Storing both makes `games` and
  `player_stats` point at different `teams` rows for the same team — which broke SOS
  silently, because it derives the opposing defense by asking which side of the game the
  player was *not* on, and that test is false for both sides. `pipeline/franchises.py`
  reconciles onto the schedule's answer. The mapping is **derived from nicknames plus
  the schedule, never a hardcoded alias list**, so it survives the next relocation.
  Note the asymmetry: pbp lookups keep the *normalised* code (both sides of those joins
  use it); only the stored `team_id` is resolved back
- **Never hardcode a season.** `SEASONS = [2025, …]` and
  `DEFAULT_SEASONS = list(range(2020, 2026))` were both correct the day they were
  written and wrong the next September. The frontend calls `useSeasons()`; the pipeline
  asks `pipeline/seasons.py`; the backend derives the list from the data. Only
  `FIRST_SEASON` is a constant, because it is a scope decision rather than a fact —
  and a *feed's* floor is not a scope decision at all: each one has its own, several
  **raise** below it, so `clamp_seasons()` now clamps both ends against a `Feed`
- **Two season clocks, and they disagree for half the year.** nflreadpy's *roster* year
  turns over on 15 March (schedules, rosters, players, depth charts all exist before
  kickoff) and its *stats* year at the first game. So a stat feed **raises** for the
  upcoming season — and since the loaders take every season in one call, one unstarted
  season fails a whole run. Any new ingest script must pick a clock and pass its
  seasons through `clamp_seasons()`
- **"Current season" means the newest season with *stats*.** The schedule knows about a
  season months before anyone plays in it, so defaulting a board to the newest season
  outright opens the app on an empty table. `GET /api/v1/seasons` returns `has_stats`
  and `completed_games` so schedule-shaped surfaces can still offer the full list
- ⚠️ **In-season routes are hand-loaded from a licensed export — never commit it.** No
  free feed has routes during a season (FTN's participation file arrives after the Super
  Bowl), so a weekly charting spreadsheet goes in `pipeline/data/routes/` (gitignored — the
  repo is public) and `ingest_routes.py` attaches it to existing stat lines. Production is
  loaded by running that script locally against the production database; CI never sees
  the file, which is why `ingest_usage.py` now re-derives TPRR/YPRR for every season with
  route counts. Two things differ from 2016–2025 and both were measured on 2026 Week 1:
  the counts are **charted** routes, so tight ends and backs read ~9 points lower in
  route participation than the same players' 2025 (receivers +0.6); and participation
  divides by **dropbacks including scrambles**, because against pass plays alone 10 of 282
  players exceeded 100%. The export's snaps/targets/carries are cross-checked, never
  written — they disagree with nflverse by one on a few percent of lines
- ⚠️ **A full-season `min_games` floor empties its card for the first month.** The app
  moves to a new season the moment it has *any* stats, and on the 2026 rollover the home
  page's 4-game and 8-game floors and the scatter's 4-game floor all returned nothing in
  Week 1. A floor is stated for a full season and scaled to the weeks played
  (`utils/qualify.js`, the client twin of `qualify_games`) — proportionally, because from
  Week 5 byes mean a starter has played one game fewer than the week number
- ⚠️ **An unmatched route renders nothing — header included.** There is no catch-all, so
  retiring a path without a redirect blanks the app for every saved view (M5) and shared
  link that stored it. M12 retired six board paths and the home page and player page kept
  linking to one of them; `RETIRED_BOARDS` in `App.jsx` now redirects each to the board
  that absorbed it, **keeping the query string**, since the filters are what a saved view
  saved
- ⚠️ **Migrations run in Render's *build* command, via `backend/scripts/migrate.sh`**
  (confirmed working in aa60162 — schema changes no longer need applying by hand).
  `preDeployCommand` is paid-only on the free plan. The script exists because a bare
  `alembic upgrade head` failed there once — and **not** on connectivity, which was the
  obvious guess and was wrong. The build reached Supabase and could not check out a
  connection: `ECHECKOUTTIMEOUT ... after 15000ms in Session mode`. A build runs while
  the previous version is still serving, and SQLAlchemy's default pool is 5 + 10
  overflow — **fifteen connections** against a free-tier session-mode pooler.
  `app/database.py` now caps the app at five; the script retries because the contention
  is transient. Two consequences to hold: a **destructive** migration would be briefly
  live before the code that tolerates it, so split those across two deploys; and a
  genuinely broken migration still fails the build, leaving the previous version serving
- ⚠️ **Do not confirm a deploy by hitting an endpoint.** A failed Render build leaves
  the *previous* version running, so `/health` returns 200 and `/metrics` serves the
  expected shape either way — which is exactly how a failed deploy got reported here as
  verified. Check the deploy's own status
- ⚠️ **`.github/workflows/pipeline.yml` writes to production.** It holds
  `PIPELINE_DATABASE_URL`, the first credential in CI that can change real data. Keep it
  scoped to that workflow, keep the ingests idempotent, and remember that a new ingest
  script added to it runs unattended at 6am
- ⚠️ **Production cancels any statement past about two minutes, and the limit is per
  statement, not per transaction.** So the size of a statement decides how slow a day the
  database can have before a run fails. Four scheduled runs died in four days in late
  September 2026, the last taking 2026 Week 3's stats with it, because `pipeline/db.py`
  let SQLAlchemy pack up to ~32,700 parameters into each INSERT (667 stat lines, 1,816
  players). Both write helpers now send `WRITE_CHUNK_ROWS` (200) rows per statement inside
  one transaction. **Write through `upsert` or `replace_scoped`**, never a bare
  `connection.execute(statement, rows)`, and a new ingest inherits the chunking
- **A write that changes nothing writes nothing.** `upsert` updates only
  `WHERE stored IS DISTINCT FROM incoming`, and `replace_scoped` skips a group whose stored
  rows already match. This matters beyond disk IO: every rewritten row, identical or not,
  moves the counters `app/cache.py` keys its data version on, so the daily roster job used
  to drop the backend's whole cache every morning. The logs now say how many rows were
  written and how many were already up to date; `tests/test_pipeline_writes.py` checks by
  `ctid` that an unchanged row keeps its row version
- ⚠️ **An on/off split must exclude games the *subject* did not play in full** (M10).
  DeVonta Smith's two 2025 games without A.J. Brown average to a 52% snap share — one is
  a genuine 90%-snap game where he took 45% of the targets, the other a Week 18 he played
  14% of. The mean of those describes neither. Filter on the subject's own participation
  before splitting on the teammate's, and say the sample size out loud
- **When there is no on/off sample, say so rather than manufacturing one.** Keenan Allen
  played all 17 games, so no query produces a "McConkey without Allen" split. The honest
  substitute is **vacated share** — target share that has physically left the roster —
  which is a fact about the team, not a projection about the player
- ⚠️ **A delta board needs a relevance floor, or it ranks people nobody can start**
  (M10). Sorted purely on the snap-share swing, "trending up" was backup tight ends
  going from nothing to garbage time — the largest *relative* moves in the league belong
  to players with no role. `app/trending.py` requires a riser to clear a fantasy floor
  **in the recent window** and to have moved in **opportunity share**, not just snaps
  (snaps rise in a blowout; carries and targets rise when a coach changes his mind). The
  falling side takes the mirror: the player must have mattered *before*. Any future board
  that ranks a change inherits this
- ⚠️ **A stored per-game *rate* must not be averaged flat.** `cpoe` was, and a
  five-attempt game counted as much as a forty-five-attempt one — Drake Maye's 2025 read
  12.16 against 10.74 attempt-weighted, enough to reorder the board. `MetricDef.weight_by`
  names the column to weight by (`cpoe` is `weight_by="attempts"`), and `avg_expr()` in
  `app/aggregation.py` is the one place that decides flat vs weighted. The denominator
  counts **only games where the rate itself is present**: charted passing starts in 2006
  while attempts reach 1999, so 4,343 quarterback games carry a weight with no value and
  an unguarded divisor would drag every historical CPOE toward zero. **Shares are
  deliberately left flat** — "average weekly target share" is a real definition, and
  weighting it would silently redefine every board and Insight pool built on it. Eight
  metrics are weighted: `cpoe`, `passer_rating`, `adot`, `racr`, `targets_per_route_run`,
  `yards_per_route_run`, `yards_per_target`, `yards_per_reception`. Seven are **exact
  identities** — rate x weight recovers the underlying total, so the result *is*
  `Σtotal / Σweight`. `passer_rating` is the exception: its per-component clamps make the
  true season rating inexpressible as a weighted mean, so attempt-weighting is an
  approximation (far better than a flat one) and its description says so
- ⚠️ **A `per` denominator must cover every phase its numerator does.** `epa` is the
  total across passing, rushing *and* receiving, but `epa_per_play` divided it by
  attempts + carries only — so a receiver's whole season was divided by his jet sweeps.
  Justin Jefferson's 2024 read **33.51 EPA per play**, from 67.0 EPA over one carry and
  one attempt. Written for quarterbacks in M10 and never rechecked when it reached a
  receiving board. Targets are in the denominator now, at the cost of inheriting the
  2003-2008 target blackout — the honest trade, since a receiver's per-play rate
  genuinely is not computable then. When adding a `derived` metric, check the numerator
  and denominator describe the same set of plays for **every** position that will see it
- **A `derived` metric may name its own denominator** (M10). It used to divide by games
  and nothing else, so a rate per *opportunity* had no way to exist — `MetricDef.per`
  now names the columns to divide by (`epa_per_play` is `base="epa",
  per=("attempts","carries")`), and it aggregates first exactly like a composite:
  `Σepa / Σplays`, never the mean of per-game rates. Availability intersects numerator
  and denominator, since a rate is only answerable where both sides are
- ⚠️ **`compute_points` starts from the stored `fantasy_points_std`** and adds only the
  *difference* between the caller's weights and standard ones. Real ingested rows always
  carry it, so this is invisible in production and lethal in a fixture: a test stat line
  without `fantasy_points_std` scores as though the player gained no yards, and a
  scoring-aware assertion silently tests nothing but receptions
- **A table with no `min-width` shrinks instead of overflowing.** `overflow-x: auto`
  around a bare `<table>` does nothing in a narrow column — the columns collapse into
  each other and the scrollbar never appears. Every table that can land in the home
  rail or a narrow card goes through `ScrollTable`, which sets one
- **`--series-4` (gold) cannot take white text.** It measures 2.17:1 in the light theme,
  nowhere near the 4.5:1 floor. Any badge or fill built on a series hue needs its ink
  chosen per hue rather than inheriting one white. The home head-to-head's gold badge did
  this until October 2026, when the tweet kit's card replaced it
- **A career finish needs two pools, not one** (M13). Total-points rank includes everyone
  who played — a season cut short still produced what it produced, and hiding it
  misrepresents the career — while the per-game rank includes only players who cleared
  `QUALIFY_FRACTION`, or a two-game cameo at 28 PPG posts the league's best season. Brady's
  one-game 2000 is the test case: 71st in total points, no PPG rank at all
- **Rank a whole career in one query, not one query per season.** `app/career.py` groups by
  `(player_id, season)` across every season the player appears in and ranks in Python; the
  obvious alternative is N leaderboard-sized aggregations, and a 23-season quarterback makes
  that obvious immediately
- **A player page's season row comes from `/stats/intelligence`, not the leaderboard**
  (M13) — the same reason six boards do. VORP and the query-time columns exist only on the
  scored rows, and that endpoint also returns percentiles and ranks, so one request feeds
  the stat grid, the player card and the head-to-head. Putting the *comparison* player in
  the same request is what guarantees both halves of a matchup were ranked against identical
  pools. The home page's Head to Head makes the same request for its pair
- **The player card and the head-to-head are the tweet kit's D1 and D6** (October 2026).
  `CARD_TILES` and `CARD_PERCENTILES` in `constants/playerPage.js` mirror `TILE_GROUPS`,
  `PCT_LIST` and `STAT` in `tools/tweetkit/src/player.js`, which Nate set per position: change
  one and change the other, or the site and a tweet disagree about the same player
- **A comparison picker on a player page is restricted to that player's position** (M13).
  Every axis beside it is a percentile within a position pool, so a receiver's target share
  against a quarterback's is two questions sharing an axis. `/explore/compare` deliberately
  allows mixed positions and handles it by intersecting metrics — that is the *builder*;
  this is the *matchup*, and they answer different questions
- **A per-game rate is not the season rate — and check whether it is stored before
  deriving it.** A season's rate is `Σnumerator / Σdenominator` (aggregate first), so the
  season row keeps coming from the API. A single game's rate divides that game's own
  numbers. ⚠️ `yards_per_reception`, `yards_per_target` and `yards_per_route_run` **are
  stored per game** (and match their own division exactly) — an earlier M13 note here
  claimed otherwise and was wrong. What `gameValue()` in `constants/playerPage.js` derives
  is only what no column holds: the registry's `derived` rates (`yards_per_carry`,
  `completion_pct`, `yards_per_attempt`, `yards_per_completion`), the
  `fantasy_points_per_route_run` composite, and `high_value_touches_per_game` as a plain
  sum on one game
- **A weekly finish ranks everyone at the position with a stat line that week, unqualified**
  (M13, `_weekly_finishes` in `routers/players.py`). A week is one game, so there is no
  sample to qualify on, and "WR40 that week" is how a weekly finish is quoted — the
  opposite of a season rank, which uses the qualified pool. It is one `RANK()` window query
  over every week of every season the player appears in, scored with `points_expr` (the SQL
  twin of the engine filling `fantasy_points` on the same line), so it re-ranks in the
  caller's scoring: Trey McBride's 2025 week 1 is TE12 in PPR, TE17 in standard and TE8
  with a TE premium
- **A finish is coloured by fixed bands set per position, never by a percentile of its
  pool** (`FINISH_BANDS` in `components/player/FinishChip.jsx`, Nate's, October 2026): QB
  1-6 / 7-12 / 13-18 / 19-24 / 25+, RB 8/14/20/26, WR 12/24/32/38, TE 5/10/15/20. Every
  surface that colours a finish reads them (chips, the player card's floor and ceiling bar,
  Compare, the Query Builder, the home Weekly Finishes grid), and the tweet kit's `BANDS`
  in `tools/tweetkit/src/core.js` mirrors them: change both together. A weekly pool holds
  ~150 receivers, so a pool percentile paints WR40 as upper-half when every manager reads it
  as a bad week. The bands replaced tiers derived from how deep a 12-team league starts each
  position (`startingDepth`, now gone), which painted WR31 the same green as WR13. Five
  steps, best to worst; ⚠️ **the tint values were searched, not picked**: a hand-picked set
  passed contrast yet put three middle steps within 3.5 of each other in the light theme
  (pale tints on white converge), and the unconstrained optimum made yellow as loud as the
  extremes. Re-run the measurement before changing a number. The chip is a tint with text
  mixed toward `--fg`, not a solid fill: a solid `--pos` fill cannot carry legible small
  text in the light theme (the first version measured 4.23:1)
- **A positional rank comes from the percentile's pool, never from a leaderboard's
  row order** (M13). `PercentileIndex.ranks_for_row` counts the qualified players strictly
  better than this one, direction-corrected, so ties share a rank and "QB1" in
  interceptions means the fewest. The leaderboard's order breaks ties by row position and
  includes every one-game backup — against that pool Josh Allen's 2025 reads QB70 in
  interceptions; against the 43 who played a season he is QB29, which is also what his
  percentile says. A page showing a rank and a percentile for the same stat must read both
  from one pool, or the two disagree on screen
- **A quarterback's aDOT is `ngs_pass_intended_air_yards`, not `adot`.** `adot` is the
  receiving column and is null for quarterbacks (a stray value there is a gadget catch), so
  anything quarterback-facing that wants depth of throw reads the NGS column and inherits
  its 2016 floor
- **Team stats are stored as sums and divided at query time** (`team_game_stats`). A
  week filter is then exact, and a rate is never the mean of per-game rates. A team
  metric is one `TeamMetric` in `app/team_stats.py` (its `get` reads the summed window);
  add the sum to the model, the migration and `ingest_team_stats.py` only if no stored
  column already covers it
- **A team rank is 1 = best, or 1 = most for a tendency with no better direction**
  (pass rate, formation and play-type shares, personnel usage). Every team surface
  colours a rank the same way (green toward 1st, red toward last, `utils/teamStats.js`),
  so a tendency's green means "does this the most", not "good"
- ⚠️ **The Query Builder searches memory, not Postgres.** `app/query_builder.py` loads
  every player-game into numpy arrays once per data version and answers every search
  and histogram from them. Do not "simplify" it into a SQL query per request: a screener
  sends one on every range change, and each would read all of `player_stats`, the Disk
  IO pattern `app/cache.py` exists to prevent. Its fantasy points and weekly finish are
  the scoring engine and the game log's `RANK()` reimplemented, so both are pinned
  against the originals in `tests/test_explore.py`; change one and that test says so
- **`play_targets.receiver_id` has no foreign key, on purpose.** A target to a fullback
  or a two-way player counts toward the quarterback's total; the API returns an
  untracked receiver with `name: None` and the pages fold him into "others". A
  **position average is every target to the position** in the same window, never the
  subset a page's minimum shows, so it does not move when the minimum does
- **Check a new surface at 375px; phones are handled by four shared pieces.** A board's filter
  card is a `FilterBar` (folds to a summary below md), a table's identity column takes `pin-col`
  (sticky below md, on the opaque `--surface-pinned`), a tab strip goes in a `ScrollRow`, and an
  SVG chart drawn in a fixed desktop box takes a phone box via `usePhone()`: shrunk to a phone's
  width, a 640-1,180px box sets 11px labels at 3-6px. Two traps found doing it: a header cell that
  spans columns hidden below md cannot shrink, so split it into a desktop cell and a phone cell
  (see `StatTable`), and a flex item's minimum width is its content unless it has `min-w-0`, which
  is how a tab row pushed a whole card off the screen
- **An exported chart renders with no providers.** `utils/exportImage.js` renders the
  chart offscreen in a fresh React root, so a chart component must not need the router
  or React Query, and a chart placed inside a combined export takes `nested` (see
  `chartRoot` in `components/explore/TargetField.jsx`): the `svg.chart` class's CSS width
  would override a nested SVG's placement. The URL and handle printed on every image
  are `constants/brand.js`
- ⚠️ **`utils/swarm.js`, `constants/swarms.js` and `constants/scatters.js` must stay
  import-free, and `utils/scatter.js` may import only from `./swarm.js`.** The tweet kit's
  `build.py` inlines all four, so the deck's swarm and scatter cards (F9, F10) and the Explore
  pages lay out from one file.
  And the swarm's watermarks stay where `placeWatermarks` puts them: each is pulled in from its
  corner far enough that cropping it out would cut off the best or worst player, which is the point
- ⚠️ **`useLeague()` returns the spec string, not a league.** Anything that reads
  `teams` or `lineup` needs `parseLeague(spec)` first; the Query Builder's first build
  passed the string to the finish chips (which then read the league) and blanked the page
- **The player page's tab is the path, one route with an optional segment**
  (`players/:playerId/:tab?`). Two routes (with and without the tab) render two different elements, so
  every tab switch remounted the page and dropped the season picked on it
- **A weekly rank pools everyone at the position with a stat line that week**, unqualified, like a
  weekly finish (`player_page.weekly_ranks`). The grids' Season column is the season row's own
  percentile among the qualified pool, so the two pools differ on purpose
- **"Most similar" is a placeholder formula, kept in `constants/similarity.js`** (100 minus the RMS
  of percentile gaps, every stat weighted 1). Nate is writing his own; it replaces that file only
- **Next game's bars use the offense's most-used players by season usage, not the game's top
  scorers**: two receivers by targets, one back by carries plus targets, one quarterback by attempts
  plus carries, one tight end. A player who missed the game gives way to the next one who played.
  The dashed line is that defense's own average allowed, not the league's
- **A quarterback's depth of target on the game chart comes from `play_targets`** (the game log's
  `pass_adot`), not `ngs_pass_intended_air_yards`, which NGS publishes only for qualifying games and
  only from 2016. The career endpoint's `pass_adot` line is the same source pooled over quarterbacks
- **Game pages start at `FIRST_GAME_PAGE_SEASON` (2025)**, a scope decision mirrored in three
  places (`pipeline/seasons.py`, `backend/app/models/game_detail.py`, `frontend/src/constants/index.js`;
  `tests/test_game_pages.py` fails if they drift). An older game is a 404 and gets no link. Widening it
  is the constant plus `ingest_plays.py` for the added seasons
- **A recap prices every play, not just every stat line** (October 2026). `game_plays` stores who
  threw, ran, caught and lost a fumble, and `_play_points` in `app/game_pages.py` prices each play in
  the request's scoring for the box score's points by quarter. Checked against all 8,099 stat lines
  of 2025-26: 99% match to the tenth. The rest are return
  touchdowns (no offensive play credits them) and laterals. Every lost fumble costs its player, a muffed
  punt and a fumble after a lateral included, on the play and on the stat line alike (next note).
  ⚠️ Production needs `ingest_plays.py --seasons 2025 2026` once after migration `5b2e9c4d7a10` to
  fill the columns
- ⚠️ **nflverse's fantasy points skip some lost fumbles** (found October 2026). `load_player_stats`
  charges a lost fumble only on a run, a catch or a sack, while its `fumbles_lost_total` (our
  `fumbles_lost`) also counts returns, laterals and fumbled snaps: 48 stat lines in 2025-26, Jalen
  Coker's 2026 Week 8 lateral among them (the feed's 11.6 PPR, every league's 9.6). `ingest_stats.py`
  now charges the difference, which is also what `compute_points` has always assumed when it
  reweights `fumbles_lost`. Seasons before the fix keep the feed's points until re-ingested
- **A drive opened by the kicking team's recovery belongs to the kicking team.** A kickoff's
  `posteam` is the receiving team, so a fumbled return or a recovered onside kick filed the next
  drive under the wrong team with no start, and the game page dropped it (2026 Week 8's Panthers
  opening field goal). `collect_game_drives` drops that kickoff; 24 drives came back across 2025-26
- **A recap fills in the morning after the game.** The score arrives within minutes (the daily schedule
  ingest); stat lines, expected points, snaps, team sums and play-by-play come with the **daily
  newest-week job** (`recaps` in `pipeline.yml`, in season, skipped Wednesdays): it runs the five
  scripts with `--weeks <newest played week>`, so Monday fills Sunday, Tuesday Monday night and Friday
  Thursday night. Until then a tab says so (`has_stats`, `has_plays` on `GET /games/{id}`). Earlier
  weeks, stat corrections and the tracking feeds stay with Wednesday's full run. **One week, never the
  season, in the daily job**: a full-season pass touched ~54,000 pages in Week 5 even writing nothing,
  and grows every week; one week was ~16,000 and stays that size
- **This week's consensus ranks come from `fp_latest_weekly`** (twice daily) as well as the Thursday
  ECR archive (`ingest_rankings.py --weekly`). Its `ppr-rb`/`ppr-wr`/`ppr-te`/`qb` pages are the same
  pages the archive's `weekly-*` boards are scraped from, so they are stored under the same ranking
  types with their own scrape date; the newest scrape is the one a page reads. `weekly-op` (overall)
  is archive-only
- **The win probability is nflfastR's spread-adjusted one** (`vegas_home_wp`), so a chart starts where
  the market started rather than at 50%; `home_wp_post` is `vegas_home_wp + vegas_home_wpa`
- **Two teams on one chart need two colours that differ** (`components/game/colors.js`): many pairings
  share a primary, and many primaries vanish on the dark theme. Use `gameColors(away, home)`, never
  `team.color` straight, and `teamText()` for text drawn in a team colour
- The pipeline scripts should be idempotent — safe to run multiple times without
  duplicating data (use INSERT ... ON CONFLICT DO UPDATE)
- fantasy_ppg_ppr, fantasy_ppg_half, fantasy_ppg_std, and routes_run_per_game are
  SEASON-LEVEL derived metrics — compute these in the API by aggregating player_stats
  rows (e.g. SUM(fantasy_points_ppr) / COUNT(game_id)), never store them as columns
  in the player_stats table
- red_zone_rush_share is a derived metric — calculate it during ingestion as a player's
  red_zone_rush_attempts divided by team total red_zone_rush_attempts for that game;
  do not look for a column by this name in nfl_data_py
