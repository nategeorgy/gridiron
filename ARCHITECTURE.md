# Second Level — Architecture & Project Map

> **What this document is.** A plain-English, newcomer-friendly map of *everything*
> in the `gridiron/` folder: where each thing lives, what it controls, and how the
> pieces fit together. If you (or a brand-new developer) open this repo and think
> "…where is the code that does X?", this file should answer it.
>
> **This is a living document.** It is kept up to date as the project grows — see
> [How this document is maintained](#how-this-document-is-maintained) at the bottom.
> If you change the structure of the project, update this file in the same change.
>
> **Related docs:**
> - [`README.md`](README.md) — how to *run* the project locally (commands).
> - [`CLAUDE.md`](CLAUDE.md) — the product spec, database schema, scope, and coding conventions.
> - [`docs/ROADMAP.md`](docs/ROADMAP.md) — product vision and the milestone plan (M1, M2, …).
>
> Think of it this way: **README = how to run it. CLAUDE.md = the rules and the spec.
> ROADMAP = where we're going. ARCHITECTURE (this file) = where everything lives.**

Last updated: 2026-12-14 (Home page: the ticker keeps pinned ends, Weekly Finishes lists 18, new copy on the leader and Explore cards. Earlier: The home page's score ticker can be dragged and switches weeks; Head to Head on mirror bars; Trending search. Earlier: The home page's Season leaders: four cards that spotlight each leader. Earlier: the home page on round 7's picks: four leader cards, Head to Head beside Weekly Finishes, the week's preview. Earlier: the home page rebuilt on Nate's round 3 layout. Earlier: the Mix theme replaces Liquid Glass. Earlier: Explore's Scatter on the Swarm's layout, and the tweet kit's F10. Earlier: Explore's Swarm page and the tweet kit's F9. Earlier: tweet kit: images move to `img.js` beside the page, the reply-card pool takes anyone with 15+ points, shorter card titles. Earlier: Player Comparison rebuilt: team banners, pizzas, a radar and strips, rolling lines, finishes by band; radar numbers outside on Career and Compare; percentile strips on the Compare tab; tweet kit D25 and D26 pizzas. Earlier: the Highlighted Viz's lower third; the broadcast field; tweet kit F7, F8; Rank Race, Shootout Meter)

---

## 1. The 30-second overview

Second Level is a **fantasy-first NFL analytics web app**. It is built as **three
completely separate programs** that only talk to each other through well-defined
boundaries (HTTP and a shared database). You can work on any one of them without
breaking the others.

```
                                                   ┌─────────────────────────┐
   ①  pipeline/   ──writes rows──▶  🗄  PostgreSQL  ◀──reads rows──  ②  backend/   ──HTTP/JSON──▶  ③  frontend/
   (Python scripts that            (the database:      (FastAPI: turns              (React app the
    pull NFL data and              local Docker in      database rows into a          user actually
    load it into the DB)           dev, Supabase        clean JSON API)               sees in a browser)
                                    in production)
```

1. **`pipeline/`** — standalone Python scripts that download NFL data (via the
   `nflreadpy` library) and load it into the database. Run manually. This is how
   data *gets in*.
2. **`backend/`** — a FastAPI (Python) web server. It reads the database and serves
   a JSON API at `/api/v1/...`. It contains *no* NFL-fetching logic — it only reads
   what the pipeline already stored, plus does live computation like fantasy scoring.
3. **`frontend/`** — a React (Vite) single-page app styled with Tailwind. It calls
   the backend's API over HTTP and renders the leaderboard, player pages, etc. It
   never touches the database directly — only the backend does.

**Golden rule of the codebase:** the frontend talks to the backend *only* over HTTP;
the backend talks to the database; the pipeline is the only thing that writes bulk
NFL data. Nothing skips a layer.

**Accounts (M5) do not break that rule.** Supabase Auth is a fourth party, but it is
used *only* as a token issuer: the browser gets a signed JWT from it (via email +
password or a magic link) and sends that to FastAPI, which verifies it and reads/writes
the account tables itself. The frontend never reads application data from Supabase
directly — that would put authorization in dashboard-managed RLS policies instead of in
reviewable Python.

---

## 2. Top-level directory map

This is what you see when you open the `gridiron/` folder. Every item explained:

| Item | Type | What it is / controls |
| --- | --- | --- |
| `ARCHITECTURE.md` | doc | **This file.** The map of where everything lives. |
| `README.md` | doc | Quickstart: the commands to run the DB, backend, and frontend locally. |
| `CLAUDE.md` | doc | The master spec: product vision, full DB schema, metric catalog, scope ("do not build X yet"), and coding conventions. Read first by anyone (human or AI) starting work. |
| `docs/` | folder | Longer-form design docs — the roadmap and per-milestone design notes. |
| `frontend/` | app | The React web app (what users see). See [§4](#4-frontend--the-react-web-app). |
| `backend/` | app | The FastAPI JSON API, and its test suite in `backend/tests/`. See [§5](#5-backend--the-fastapi-api). |
| `pipeline/` | app | The data-ingestion scripts. See [§6](#6-pipeline--data-ingestion). |
| `tools/tweetkit/` | tooling | Tweet images for @SecondLevelFF: 84 card templates (game recaps, previews with matchup environment cards, weekly series including every Scatter page chart, player reply cards with the player page's visuals in `src/playerpage.js`, teams, and league cards with the Explore tab's passing network and target analysis) drawn as SVG from the **local** API and rendered to PNG by headless Chrome. Not part of the app; nothing imports it. Its README is the catalog of every card and the weekly commands. Pulled data, images and the built pages are git-ignored, and the PNGs land in `tweets/`, which `.git/info/exclude` keeps out. The built page is three files, `index.html`, the headshots and logos in `img.js` and every stat for the player swarm in `swarm.js`, published together because one file would pass the 16 MB page cap. `build.py` inlines the frontend's `utils/swarm.js` and `constants/swarms.js` (F9, the player swarm) and `utils/scatter.js` and `constants/scatters.js` (F10, the player scatter). |
| `docker-compose.yml` | config | Defines the **local** PostgreSQL database (Postgres 16 in a Docker container). `docker compose up -d` starts it. Data persists in a named volume `gridiron_pgdata`. |
| `render.yaml` | config | "Blueprint" telling **Render** how to build and run the backend in production. ⭐ Its `buildCommand` runs **`scripts/migrate.sh`** after installing dependencies — `preDeployCommand` is paid-only on the free plan. See the file's comments: a bare `alembic upgrade head` failed there on a pooler **checkout timeout**, not connectivity, because a build competes with the still-running previous version for connections. |
| `.env.example` | config | Template for environment variables. You copy sections of it into `backend/.env` and `frontend/.env`. Real `.env` files are **never** committed. |
| `.gitignore` | config | Lists files git should ignore (`.env`, `.venv/`, `node_modules/`, etc.). |
| `.github/` | tooling | GitHub Actions. `workflows/backend-tests.yml` runs `backend/tests/` on every pull request and on `main`, against a PostgreSQL 16 service container matching `docker-compose.yml`. Its `pytest` job is a **required status check** on `main` — a pull request cannot merge while it is red. Both workflows pin `actions/checkout@v7` and `actions/setup-python@v7`, which declare `using: node24`; GitHub deprecated Node 20 and was force-running the older majors on 24 anyway, warning on every job. |
| `.claude/` | tooling | Claude Code settings for this repo (e.g. `launch.json` for the preview server, local settings). Not part of the app itself. |
| `Second-Level-Technical-Walkthrough.docx` | doc | A standalone Word write-up (not wired into the code). |
| `.git/` | git | Git's internal history. Never edit by hand. |

> **Note on `.venv/`.** The backend runs from **`backend/.venv/`** — that is what
> `.claude/launch.json` starts and the only environment with M5's `PyJWT` installed, so
> backend commands are `.venv/bin/…` from inside `backend/`. `pipeline/` still uses the
> older shared `.venv/` at the repo root (`../.venv/bin/…`). Both are git-ignored and
> machine-local, not part of the source you edit. Must be **Python 3.12**:
> `psycopg2-binary` publishes no wheels for 3.13+, and building from source needs
> `pg_config` on your PATH. The frontend's equivalent is `frontend/node_modules/`.

---

## 3. How a request flows end-to-end (a concrete trace)

Following one real interaction makes the whole architecture click. **"User opens the
leaderboard and sorts by fantasy points in their custom PPR scoring":**

1. Browser loads the React app (`frontend/`). The router (`App.jsx`) shows
   `LeaderboardView` at `/leaderboards/fantasy` (the home route `/` is the Command
   Center; the old `/leaderboard` and the fourteen M12 board paths redirect here).
2. The page reads the user's chosen filters (tab, position group, season, scoring) from
   the URL and calls a **hook** (`useIntelligence`), which calls a **service**
   (`services/insight.js`), which uses the shared **axios client** (`services/api.js`)
   to make an HTTP GET to:
   `http://localhost:8000/api/v1/stats/intelligence?season=2025&positions=RB,WR,TE&metric=fantasy_points&scoring=ppr&percentiles=...`
3. The backend's **stats router** (`backend/app/routers/stats.py`) handles that URL.
   It parses the `scoring` string into a `ScoringConfig` (`app/scoring.py`) and asks
   the intelligence engine for the scored season, which is cached per data version
   (`app/cache.py`), so a repeat request reads almost nothing from disk.
4. The backend computes each player's fantasy points **live** from the raw components
   + the scoring config, filters to the requested positions, sorts, attaches a
   percentile within each player's own position, and returns JSON:
   `{ "data": [...players...], "total": 342, ... }`.
5. Back in the browser, React Query caches the JSON and `StatTable` renders it. Column
   labels/formats come from the **metric registry** fetched from `GET /api/v1/metrics`.

Keep this trace in mind — nearly every feature is a variation of it: *page → hook →
service → api client → backend router → scoring/query → database → JSON → back up.*

---

## 4. `frontend/` — the React web app

**Stack:** React 18 + Vite (build tool/dev server) + Tailwind CSS (styling) + React
Router v6 (page routing) + React Query / TanStack Query (server data + caching) +
Recharts (charts). Package manager: **npm**. Dev server runs on **port 5173**.

### Frontend root files

| File | Controls |
| --- | --- |
| `index.html` | The single HTML page Vite serves; React mounts into it. |
| `package.json` | Declares dependencies and npm scripts (`npm run dev`, `build`, etc.). |
| `package-lock.json` | Exact locked dependency versions (don't edit by hand). |
| `vite.config.js` | Vite config — React plugin, dev server on port 5173 (or `PORT`, so a second dev server can run alongside the first). |
| `tailwind.config.js` | Tailwind theme: fonts (Geist, Geist Mono) and **semantic color tokens** (`fg`, `muted`, `faint`, `surface`, `line`, `accent`, `pos/neg/warn`) that resolve to the active theme's CSS variables. The actual Mix look lives in `src/index.css`. |
| `postcss.config.js` | Runs Tailwind + autoprefixer during the build. |
| `vercel.json` | Tells **Vercel** (the frontend host) to route all paths to `index.html` (needed for a single-page app so deep links work). |
| `public/favicon.svg` | The browser-tab icon: the 2L mark on its dark tile. Drawn at 84% of the tile rather than the app icon's 72%, because the mark has interior detail that dies at 16px. |
| `public/apple-touch-icon.png` | 180x180 home-screen icon, exported from `brand/second-level/mark/2l-icon.svg`. |
| `public/icon-512.png` | 512x512 icon, for anything that wants a large raster. |

### `frontend/src/` — the actual app code

The structure follows a strict **layering** so components never call the network
directly. Top to bottom: **pages → components → hooks → services → api client.**

| Path | Layer | What it does |
| --- | --- | --- |
| `main.jsx` | entry | Boots React. Wraps the app in `QueryClientProvider` (React Query), **`AuthProvider`** (M5 — inside the query client, since it clears cached account queries on sign-out), and `BrowserRouter`. Imports global CSS. |
| `App.jsx` | routing | The route table. `/` → **Home** (Command Center); **`/leaderboards/:tab` → `LeaderboardView`**, one route for all six tabs so switching tabs keeps the page (and an open Edit Columns panel), with `/leaderboards` → Fantasy; **`/schedule/*` → `GamesView` and `SosView`** (Strength of Schedule moved from `/insight/sos` in November 2026), with `/schedule` → Games; **`/players` → `PlayerDashboard`, `/players/compare` → `CompareView` (moved from `/explore/compare`, which redirects keeping its query), `/players/:playerId/:tab?` → `PlayerProfile`** (one route with an optional tab, so switching tabs keeps the page and its season; lazy-loaded); **`/teams` → `TeamsIndex`, `/teams/leaderboards/:tab` → `TeamLeaderboards` (with `/teams/leaderboards` → Overview), `/teams/:teamId` → `TeamProfile`**; **`/games/:gameId` → `GamePage`** (October 2026), lazy-loaded like the Explore pages. ⭐ **`HIDDEN_SECTIONS` (`draft`) redirects that whole subtree to `/`** (the pages still compile; a bookmark, a saved view or a search result must not land on an unfinished page; un-hiding is this list plus `NAV_GROUPS`). **`/explore/*` → the five Explore pages, Scatter, Swarm, Passing Network, Target Analysis and Query Builder** (`EXPLORE_VIEWS`, keyed by `EXPLORE_ITEMS`), each **lazy-loaded** behind a `Suspense` fallback so a visitor who never opens one does not download its charts, with `/explore` → Scatter. **`LegacyBoard` redirects the fourteen M12 board paths, the six they had absorbed and `/leaderboard`** to the tab and position group that answer the same question (`LEGACY_BOARD_REDIRECTS` in `constants/leaderboards.js`), `RETIRED_PAGES` sends `/insight/sos` → `/schedule/sos` and `/insight/vegas`, `/schedule/vegas` and `/schedule/by-team` → `/schedule/games`, and `RETIRED_INSIGHT_BOARDS` sends `/insight/opportunity`, `/insight/buy-low`, `/insight/sell-high` and `/insight/vorp` to the Expected leaderboard tab at All (Insight was removed in November 2026), **query string kept** in all of them (there is no catch-all, so an unmatched path renders nothing at all, header included); and **`/styleguide` → the design-token studio, registered only when `import.meta.env.DEV`** so it never ships. All wrapped in `Layout`. |
| `index.css` | styling | Global styles + Tailwind directives + **the Mix theme system** (December 2026, replacing Liquid Glass): light/dark CSS-variable palettes (swapped via `data-theme`), the `body` glow, and the shared `.glass-*` component classes, which kept their names and now draw solid cards with a hairline edge and 8px controls. Plus the `.stat-num` mono-font helper. **The single source of truth for every theme value**: `/styleguide` reads these at runtime rather than copying them. See [`docs/design/ui-theme-mix.md`](docs/design/ui-theme-mix.md). Also the Explore chart layer (September 2026): the `--depth0..3` ramp (pass depth as one hue stepped in lightness, re-stepped for each theme) and `--turf` (a field green only ever mixed into the surface, for the home page's broadcast field), the `svg.chart` defaults (axis ticks, grid, dashed medians, corner captions, `.mono`, the scatter's lit/dim states and the passing network's hover focus), which `utils/exportImage.js` copies onto exported images. And the phone layer (October 2026): `.pin-col` (a table's first column, sticky below md on the opaque `--surface-pinned`), `.filter-fields` (an open `FilterBar`'s controls, two to a row), `.scroll-row`, and 16px form fields below md, since iOS Safari zooms into any smaller field on focus. |
| **`pages/`** | pages | Top-level screens, one per route. |
| `pages/Home.jsx` | page | ⭐ **The home screen (`/`), the Command Center**, rebuilt in December 2026 on Nate's own layout (round 3 of the redesign mockups, https://claude.ai/artifact/XFiYzvC88VwmC4V3L8PQa3, option 6) and refined in round 7 (https://claude.ai/artifact/DRwD4AyCTBfSStcEZur6j5). Eight sections, in the order `constants/homeLayout.js` lists them: a **moving score ticker** (`ScoreMarquee`), **Find a player** (`PlayerSearchHero`), **Season leaders** (four leader cards from `LeaderCards.jsx` beside the `ScoringPill`), the watchlist when signed in with stars, the **Week N leaders** (`WeekLeadersRail`), **Head to Head beside Weekly Finishes** (`HeadToHeadDuel`, `FinishesTracker`), the **Week N+1 preview** (`MatchupsCard` beside `ShootoutLeaderboard`) and **Explore the data** (`ExploreTools`). The two-column rows are `Band`s from `primitives.jsx`, whose columns stretch to the taller one so Weekly Finishes and Matchups fill the difference with rows. It builds keyed objects of sections and cards and takes their order from the layout, so where a card sits is data rather than JSX; a section with nothing to show is `null` and skipped. The whole page sits in `MotionConfig reducedMotion="user"`. Every request is one another page already makes (`/stats/intelligence` for the leader cards and the head-to-head pair, `/teams/stats`, `/stats/trending`, `/stats/weekly-finishes`, `/stats/sos` four times, `/stats/week-leaders`, `/games/scoreboard`), so a page opened from here is mostly a cache hit. The head-to-head pair is `FEATURED_MATCHUP` in `signals.js` unless `?h2h=` names one, which is the page's only weekly pick. The search box's suggestions and the Trending chips come from the week's leaders and the top riser. **Two seasons are in play from January to September**: the fantasy cards describe the last season *played*, the ticker and the preview the schedule, so every card names its own week. |
| `pages/GamesView.jsx` | page | ⭐ **The schedule as a slate (M10, redesigned Sept 2026).** Cards grouped by kickoff slot inside one week, by week across several — grouping 272 games into seven slot buckets would be meaningless, and grouping 16 by week would be one heading. Replaced a flat six-column table whose kickoff slot was invisible and whose "Implied A/H" was two numbers in a shared cell. |
| `pages/LeaderboardView.jsx` | page | ⭐ **The player leaderboards, one page (September 2026).** `/leaderboards/:tab`, where the tab is the question (Fantasy, Usage, Efficiency, Expected, Tracking, or Custom) and the **position group** (QB, RB, WR, TE, WR/TE, RB/WR/TE, All) is a control on the page that stays put across tabs. Tab, group and a custom `cols=` list all live in the URL, so saved views and shared links carry the whole board. Served by **`/stats/intelligence`** (the cached engine, and the only endpoint with TDs over expected). ⚠️ **A column change costs no request**: the percentile request names every stat the *group* has (`poolColumns`), not the columns on screen, and rows already carry every stat, so Edit Columns redraws the table in the browser. A custom board keeps the sort of the preset it came from, so the first edit does not re-sort the table. `cols` is read raw because absent ("no custom board yet") and empty ("the user cleared every column") mean different things. **Laid out as the "Table toolbar" mockup (November 2026):** underlined tabs with `BoardViews` beside them, one row of label-less filter pills (`FilterBar plain`), then a card holding the table and its toolbar: **Filter** (`StatFilter`, `where=`), **Display** (`DisplayMenu`, `display=`, five modes, default shaded), Edit Columns and Export. Each position group opens with a **default filter** (`DEFAULT_FILTERS`: QB 30 dropbacks, RB and the mixed groups 30 snaps, WR 10 targets, TE and WR/TE 12 targets) shown as a removable chip; `where` is read raw like `cols`, so absent is the group's default and empty is "removed". A filter on a stat the season lacks (snaps before 2013) is dimmed and not sent. A header click sorts high to low and a second click low to high (`order=`). Ranks are requested beside percentiles (`ranks=` the same pool), so switching Display never refetches either. |
| `pages/ScatterView.jsx` | page | ⭐ **Scatter** at `/explore/scatter` (September 2026, rebuilt in December 2026 on the Swarm's layout). Every player at a position between two stats, on a plain background (the Swarm's percentile gradient was tried and dropped: a dot's place already says it). The same left rail as Swarm: filters, position, a dropdown of the position's pre-canned charts (`constants/scatters.js`), dots or headshots, the Qualified chip and up to ten highlighted players, each with both numbers and percentiles and a link to his page. Titled by its two stats. One request holds every chart of the position. A table view with a CSV, image export, and "Compare them" for two to five highlighted. |
| `pages/SwarmView.jsx` | page | ⭐ **Swarm** at `/explore/swarm` (November 2026, mockup layout B). Every player at a position on one stat as a vertical bee swarm on the percentile gradient. A left rail (`components/explore/ChartRail.jsx`, shared with Scatter) holds the filters (season, weeks, scoring), position, a dropdown of the position's pre-built swarms (`constants/swarms.js`), dots or headshots, the Qualified chip (`minimum=off`) and the highlighted players (`components/explore/HighlightPanel.jsx`, up to ten; `hl=` absent is the top five scorers, `hl=none` is nobody). One request (`usePlayerField`) holds every player and every one of the position's stats, so the swarm, the marks, the chip and the highlights never refetch. Below lg the rail stacks and the highlighted players move under the chart. Image export draws the chart to the frame's own shape. |
| `pages/CompareView.jsx` | page | ⭐ **Player Comparison** at `/players/compare` (rebuilt September 2026, and again on the player page's look in November 2026 from mockups H1, V1-V3, W1 and W2; moved from Explore to the Players menu in November 2026, the old path redirects). Up to five players, **each in any season**, all in the URL (`players=id:season,...`, `constants/compare.js`, plus `window=`, `sort=` and `order=`). **Team banners** (`components/compare/CompareBanners.jsx`), the **percentile profile** as three cards, a pizza per player, one radar with a player in front and the strips (`CompareProfiles.jsx`), then the **leaderboard's five tabs** as **the leaderboard turned on its side** (option S4, `CompareTable.jsx`): the players as rows and the tab's stats as columns under its section headers, filtered to the stats every compared position shares, each cell shaded by its percentile with the percentile beneath, the best in each column bold and underlined in that player's series colour (direction from `higher_is_better`), headers sorting high to low then low to high (`sort=`, `order=`). Then **rolling lines** and the **weekly finishes on the finish bands** (`WeekByWeek.jsx`), and `components/explore/CompareVisuals.jsx` (charts chosen by position). Season rows are one `/stats/intelligence` call per distinct season (`useQueries`), asking percentiles for the tabs' stats plus each position's radar and pizza stats. |
| `pages/PassingNetworkView.jsx` | page | ⭐ **Passing Network** at `/explore/network` (September 2026). One quarterback's targets by receiver: a spread-out field (height is aDOT to scale, left to right is which side he is targeted on more) or a radial layout, line width volume and colour EPA per target, the top 6 / 9 / 12 receivers with the rest folded into "others". Timeframe and situation (all, red zone, third and fourth down). A quarterback who shared the season with another passer on the same team can be set beside him, both networks then covering only that team's games, with a table of each receiver's share under each. Picker is portalled (the glass card would trap it). |
| `pages/TargetAnalysisView.jsx` | page | ⭐ **Target Analysis** at `/explore/targets` (September 2026). Positions WR, TE, RB, WR/TE, WR/TE/RB; every player as a depth-mix bar or an air-yard distribution curve, sortable by targets, aDOT, deep share or catch rate, with a minimum that scales to the weeks in view. The selected player gets the target map (zones, heatmap or every target, against the position average), stat tiles and the depth table. The average is every target to the position in the same weeks, so it does not move with the minimum or the team filter. |
| `pages/QueryBuilderView.jsx` | page | ⭐ **Query Builder** at `/explore/query` (September 2026). A screener (games or seasons; positions, team, rookies; seasons from and to, season type; stat ranges, each drawn over its distribution in scope) beside the results. The table leads with the filtered stats and follows them with columns the reader picks in the leaderboard's **Edit Columns** slide-out (October 2026; the filtered stats show there locked), and sorts only by what it shows. **Top** 5 / 10 / 25 / 50 / 100 cuts the result to its first rows; All pages 100 at a time. Games can be listed or counted per player (counts keep their own columns). Examples load a whole search. Everything is the URL (`cols=`, `top=`); `where` and `cols` are read raw so an empty one (no ranges, no columns) differs from an absent one (the default). **Export image** draws the first rows, up to 100, as `QueryResultsImage`, titled from the search (editable in the dialog) and captioned with the search itself; CSV export fetches the Top N, or every row up to 5,000. |
| `pages/PlayerProfile.jsx` | page | ⭐ **One player, six tabs (November 2026).** Picked over ten rounds of mockups: a **team-colour banner** (`components/player/page/PlayerBanner.jsx`, his number behind him, the season strip with finish chips, the season and scoring pickers, the tab strip), then **Dashboard**, **Stats**, **Opportunity**, **Splits**, **Career** and **Compare** (`components/player/tabs/*`). The tab is the path (`/players/:id/career`). The page owns only the shared data, passed to every tab as one `page` object: the profile, the career rows, **one `/stats/intelligence` row** for the season with a percentile and rank for every metric any tab shows (`pageColumns`), every game of his career, and the season's slate (`buildSeasonLog`). Each tab fetches only what it draws. Takes an optional **`playerId` prop** (M9) so the draft room can render it inside a dialog, where the tab and the Compare opponent live in component state rather than the URL. Lazy-loaded. |
| `pages/PlayerDashboard.jsx` | page | ⭐ **Player Dashboard** at `/players` (November 2026): a typeahead over every QB, RB, WR and TE since 2009 (the whole index from `/players/index`, searched in the browser so a keystroke never waits; equal matches by career points, doubled for active players; an empty box shows the players this browser opened lately, `components/players/recent.js`), then **last week's leaders** at each position in the "Spotlight" style (the leader in a team-colour card, the next four or nine as rows), from `/stats/week-leaders`. |
| **`components/player/`** | UI | ⭐ **The M13 player-page pieces**, split out for the same reason as `components/home/`: seven surfaces in one file is how seven treatments of the same table appear. |
| `components/player/PizzaChart.jsx` | UI | **A pizza of percentiles (November 2026)**, drawn like the tweet kit's D25: one slice per stat clockwise from 12 o'clock, its length the percentile, in category colours (`PIZZA_STATS`) on tinted category quadrants, the percentile on a badge at each slice's end, the stat and its number outside the rim, and the player's headshot in the hole ringed in that player's colour; an as-if percentile is a faded dashed slice. Player Comparison draws one per player, linked by `hot` / `onHot` so hovering a slice lights that stat on all of them. `PizzaKey` is the categories as tinted pills. |
| `components/player/PercentileStrips.jsx` | UI | **Percentile strips (November 2026, option V3)**: each stat a track from 0 to 100 with every player's face at the percentile, stepping above and below the track rather than overlapping, the numbers at the end of the row (both for two players, the better bold; the best and whose for more). On Player Comparison and the player page's Compare tab. |
| `components/player/CareerTable.jsx` | UI | Season-by-season, with each season's **finish among the position** — "WR4" is what a manager remembers a season as, and it is the column that makes a career readable at a glance. Re-ranked in the caller's scoring by the API. Clicking a season drives the rest of the page, so the table doubles as the season picker. After the fixed lead block (season, team, games, points, PPG, finish, snap share) come **the table's own view**: one of the leaderboard's five tabs, or a custom list, chosen with a `TableViewBar` in its header (default Fantasy). The finish chip carries the *per-game* finish in its tooltip, which is a second pool: total points ranks everyone who played, PPG ranks only players who qualified. |
| `components/player/SeasonStatGrid.jsx` | UI | The season in one section. **A headline** of exactly ten stats (per position, `HEADLINE_STATS`) as one open row — no tile per stat, no rules — each carrying its **positional rank** ("WR4") tinted by its percentile. Ten across from `xl`, five below, two on a phone, and never a horizontal scroll. **Beneath it, the leaderboard's five tabs (Fantasy, Usage, Efficiency, Expected, Tracking) as five rows** in a single scroll frame, so one scrollbar moves all five; they are `seasonBoards()`, the leaderboard presets for the position, with FPPG kept to the Fantasy row. ⚠️ The board names are a static column **outside** the scroller, not a sticky one inside it: a sticky label needs a background to mask the cells sliding under it, and a label nothing can scroll under can be plain text. Row height is fixed so the two columns stay in step, and each cell labels itself because the five boards cannot share a header row. |
| **`components/player/tabs/`** | UI | ⭐ **The player page's six tabs (November 2026)**, each a list of panels for the position: `DashboardTab` (profile box, fantasy game log, game chart, Next game), `StatsTab` (Season Stats, the game log with its tabs, every week ranked, the scatter), `OpportunityTab` (usage by week; then per position: run fan and how runs end, who threw to him, the target map; or the passing network, its list and the run fan; then routes), `SplitsTab` (by situation, game splits), `CareerTab` (career arc, career profile, career table, this season against last), `CompareTab` (head to head and both radars in one box, the radar's stats as percentile strips, both players' lines, the closeness line, a link into Player Comparison). |
| **`components/player/page/`** | UI | ⭐ **The panels those tabs draw.** `PlayerBanner`; `ProfileBox` (role label, percentile radar and the card's percentile bars, hovering a stat lights it in both); `Radar` (one player or two overlaid; the numbers sit under the labels either way, each in its player's colour for two, since November 2026, and `statText` is the one value format the radar, the pizzas and the strips print); `GameChart` (one stat on a fixed axis, every game a lollipop from that season's WR24 or position-average line, season to date, last three or a career trend); `NextGame` (the next fixture and what that defense allowed to the position game by game, a dash in each bar for what the offense's two most-targeted receivers, or most-used back, tight end or quarterback, scored, against the defense's own average; both lines leave a gap around faces and labels); `WeekGrid` (weeks by stats, each cell shaded by its rank among the position that week: Usage by week and Every week, ranked); `StatScatter` (Explore's scatter questions with him lit); `Runs` (the run fan, how his runs end and every carry by yards gained); `ByQuarterback`; `QbNetwork` (Explore's network and its list); `RouteTree` (the Route Tree panel: a tile per route with its shape as a glyph, targets, share and EPA per target, beside a table); `CareerArc` (every game as a column per season with its median and middle half); `CareerProfile` (table, or a chart per stat that opens bigger, his number or his percentile); `VsLastSeason` (both seasons on one radar, and per stat an arrow in the tweet kit's C5 style, the stat last season to this one, and the change in percentile points as a pill); `CompareLines`; `MostSimilar` (every qualified player on one line by closeness); `common.jsx` (scales, the smooth line, the crosshair readout every line chart uses, the heat fill). |
| `components/player/HeadToHead.jsx` | UI | **Head to head (October 2026)**: the tweet kit's D6 card, on the player page's Compare section and inside the Command Center's Head to Head card, replacing the margin table and both radars. The card's headline rows with each side's finish chip, then its percentile rows with each bar growing outward from the label between the two. **The better number is bold, not coloured**: each side's ring is its team colour (`gameColors`, so two teammates still differ), and a red team colour would read as the worse value. `compact` tightens it for the home page's ~500px column. |
| `components/player/ComparePicker.jsx` | UI | Picks the comparison player, **restricted to the subject's own position**: every axis beside it is a percentile within a position pool, and a receiver's target share against a quarterback's is two questions sharing an axis. (The M4 `/explore/compare` builder allows mixed positions and handles it by intersecting metrics; this is the *matchup* view instead.) |
| `components/player/GameLog.jsx` | UI | One row per game under position-specific group headers, after a shared lead block that includes each game's **weekly finish** ("WR3") among the position. Covers the **whole season, not only the games played**: `buildSeasonLog()` merges his stat lines onto his team's fixture list, so a week still to come is a row of dashes and the bye is a greyed row in its place. A played fixture with no stat line reads the same way, which is correct (inactive, or not on the roster yet). After the lead block come **the table's own view**: one of the leaderboard's five tabs or a custom list, chosen with its own `TableViewBar` (default Usage), so the game log can show Usage while the career shows Fantasy. `gameValue()` derives the per-game rates, sums and actual-minus-expected differences no stored column holds, and `GAMELOG_LABELS` relabels where a registry short reads wrong on one game ("HVT", not "HVT/G"). Deliberately **not** driven by anything else on the page: a game log is the receipts, and it changes columns only when someone picks one of *its* tabs. |
| `components/player/TableViewBar.jsx` | UI | A player-page table's view controls: the leaderboard's tabs (`LeaderboardTabs` at `size="sm"`, with `onSelect` since the tab is a query param, not a path) plus **Edit Columns**, which opens the leaderboard's `ColumnEditor` with that table's lead-block stats excluded and "In this table" as its heading. |
| `components/player/FinishChip.jsx` | UI | A positional finish ("WR4") coloured by **which of five bands it falls in, set per position by Nate** (`FINISH_BANDS`, October 2026: QB 1-6 / 7-12 / 13-18 / 19-24 / 25+, RB 8/14/20/26, WR 12/24/32/38, TE 5/10/15/20). The one place a finish becomes a colour: `FinishChip`, `finishTier`, `finishBand`, `finishBands` and `BAND_FILLS` (solid fills for a bar) serve the career table, game log, player card, floor and ceiling, head-to-head, game pages, Compare, the Query Builder and the home Weekly Finishes grid, and the tweet kit's `BANDS` mirrors them. It replaced tiers derived from how deep a 12-team league starts each position (`startingDepth`). The tint values were chosen by search over both themes (neighbouring steps ≥10.6 apart in OKLab, all text ≥4.8:1). Deliberately not a percentile of the pool: a weekly pool holds ~150 receivers, so a percentile would paint WR40 as upper-half. A tint with coloured text rather than a solid fill, measured at ≥5.3:1 in both themes. |
| `components/player/cardParts.jsx`, `percentile.js`, `metricTip.js` | UI | The things more than one of the above needs: the card's pieces (`PercentileBar`, the red-yellow-green `percentileScale`, the "pct0" value format, ring colours, the "{scoring} points per game" label), the season grid's diverging percentile tint, and the tooltip payload, which passes `hint: null` since nothing on this page sorts. |
| `pages/RankingsView.jsx` | page | ⭐ **Rankings (M9)** at `/draft/rankings` — the board you read before a draft. Defaults to the **market**, not us: a consensus ordering with our expected-VORP valuation as a column beside it, never a re-ranking of the consensus by our own numbers (the board that *is* our opinion is the Value Board next door, and two pages both claiming to be "the ranking" is how a user stops trusting either). The board switcher covers the blend, FantasyPros, and the user's own boards. In-season it becomes a **weekly** board, driven by what the pipeline has ingested rather than by the calendar. |
| `pages/BoardEditor.jsx` | page | ⭐ **The ranking-board editor (M9)** at `/draft/boards/:boardId` — drag, renumber, tier, add, remove. Its own route rather than a modal so a half-built board is a URL you can come back to. Saves **wholesale**: position in the list is the rank, so there is no rank field in the payload to disagree with. |
| `pages/MockDraftView.jsx` | page | ⭐ **The mock draft room (M9)** at `/draft/mock` — setup, the room, then the graded result. Runs at the wider 1800px shell. The room is built around **the board** (`DraftBoardGrid`), with the player pool and your roster beneath it; board and pool are both viewport-relative and scroll internally, so they share one screen instead of pushing each other below the fold. Runs the draft **client-side** (a mock is ~150 picks with nothing to cheat at) and mirrors to `localStorage` after every pick, so it resumes for everyone signed in or not. Two board settings, deliberately separate: the *bots'* board is the market you practise against; *your* board is switchable inside the room and is only a view. The roster shows real **lineup slots** with empty ones visible (headshot, bye week, the pick they went at) and can be pointed at **any team** by clicking a board header. Position filters **multi-select** and count *slots filled* rather than players held — "RB 2/2" answers "what do I still need", "RB 5/2" answers nothing. The pool carries a **draft-local queue** (the heart — deliberately not the account watchlist, since a mock never requires signing in), an **include-drafted** toggle that strikes taken players through in place rather than hiding them, and **last season's full box score** under grouped Passing / Rushing / Receiving headers. A dash there means "does not apply to this position", the convention every fantasy table uses; a real zero inside an applicable group still prints as 0. The player row is **stacked** — name over position tag and team, with the queue heart centred against both lines and the Draft button in its own column immediately right of it, so buttons line up down the list instead of chasing the name. The board's height is **dragged by the reader** (`BoardResizer`) and persisted with the draft. ⚠️ **The room is a measured, viewport-locked column**: its height is `window.innerHeight` minus its own measured top, the board takes the chosen height, and the bottom section is `flex-1` beneath it — so every pixel the board gives up becomes player rows rather than empty page. Both panels then clip and scroll internally, and the page itself never scrolls. Get any link in that chain wrong (a card without `min-h-0`, a table with no bounded ancestor) and the symptom is either grey space below the pool or a card that grows to fit all 200 rows. **Identity columns are shrink-to-fit and the stat columns absorb the table's spare width**; get that backwards and either the identity spreads across the window or, with every column shrink-to-fit, the browser shares the slack evenly and pushes the whole row toward the middle. QB/RB/WR/TE only, and the page says why. |
| `pages/DraftBoardView.jsx` | page | ⭐ **The Draft Value Board (M6.1)** at `/draft/value` (moved from `/insight/draft` in M9, which redirects). Consensus rank, our expected-VORP rank, and the gap — with the raw ECR and the experts' best/worst spread alongside. Its own page rather than an `InsightView` board because the columns are properties of a *comparison* (two ranks and their difference), not registry metrics, and a row can legitimately have no value at all — a rookie the market ranks and we have never seen play, shown in place with the reason stated rather than dropped or imputed. |
| `pages/GamesView.jsx` | page | ⭐ **Games (M10)** at `/schedule/games` — the whole schedule, filterable by season, week and team, with results where they exist and the market's line where they do not. Every filter lives in the URL, so a week of the schedule is a link worth sending. **Offers every season the schedule knows about**, not only those with stats: from March to September the newest scheduled season has no stats at all and is exactly the one a fixture-hunter wants. |
| `pages/SosView.jsx` | page | ⭐ **Strength of schedule (M6.3)** at `/schedule/sos` (moved from `/insight/sos` in November 2026, which redirects): the canonical team × week grid, one position at a time, shaded easy-green to hard-red and dimmed outside the selected window. A grid rather than a ranked list because SOS is a property of a *sequence*: "CLE is 1st" matters far less than seeing that their weeks 15–17 are NYG, BAL, IND. Teams are still ranked easiest-first down the left. |
| `pages/TeamsIndex.jsx` | page | **Teams > Team Pages** at `/teams`: every team by division in standing order, with its record, net EPA rank and next game (implied total when priced). Season in the URL. |
| `pages/TeamLeaderboards.jsx` | page | ⭐ **Teams > Team Leaderboards** at `/teams/leaderboards/:tab`: eight preset tabs (Overview, Efficiency, Passing, Rushing, Drives and situations, Pace and tendencies, Fantasy, Personnel) plus **Custom** with an Edit Columns slide-out (`TeamColumnEditor`). Sided tabs switch Offense/Defense (Fantasy says Scored/Allowed). The player boards' table, with each team's **rank of 32 under every value** in the percentile colour and a league-average row. Sorting is by rank, so best-first is right for every stat without knowing its direction. One `/teams/stats` request holds everything, so tab, side, sort and column changes cost nothing. Season, weeks, side, sort and custom columns (`cols=id.side,...`) are in the URL. Since November 2026 laid out like the player boards (underlined tabs, `BoardViews`, filter pills, a card toolbar with Edit Columns on Custom and a CSV **Export** of each value and its rank), with centred headers and values and the rank written **"#12"**. No shading or Display menu here. |
| `pages/TeamProfile.jsx` | page | ⭐ **One team** at `/teams/:teamId` (rebuilt September 2026). Header (identity, staff, next game, NET/OFF/DEF EPA strips), season and weeks filters (in the URL), the **season trend**, the **players table**, then **two flowing columns**: team stat strips, depth chart, passing by depth, running by direction, and the rank table, personnel, schedule and staff split between them. `useFlowColumns` measures each card in each column and picks the split (of 16) whose columns end closest, so no card leaves a hole beside a taller one. Every number follows the selected weeks except the record, the schedule and the depth chart listing, which is current state and so always today's. **Where the offense throws** (September 2026) sits in the right column after passing by depth, a fixed card like it: every target the team threw. |
| `pages/GamePage.jsx` | page | ⭐ **One game** at `/games/:gameId` (October 2026), from 2025 on (`FIRST_GAME_PAGE_SEASON`). The header (`GameHeader`: score by quarter or kickoff and implied totals) is shared; below it a **recap** once played (Summary, Box Score, Fantasy, Usage, Targets & Runs, Team Stats, Drives, Play-by-Play) or a **preview** before (Matchup, Fantasy, Usage Trends, Tale of the Tape, Depth Charts, History). The tab is `?tab=` (default kept out of the URL); every fantasy number follows the scoring pill. A tab whose data has not arrived yet (stats and play-by-play land with the Wednesday refresh) says so instead of rendering empty. |
| `pages/StyleGuide.jsx` | page (dev only) | ⭐ **The design-token studio** at `/styleguide` — a build tool, not a product page, so `App.jsx` only registers it under `npm run dev` and nothing links to it. Renders every surface the Liquid Glass material produces beside a live editor for the theme's CSS variables, and emits the CSS to paste back into `index.css`. Reads the current values with `getComputedStyle` (so `index.css` stays the single source of truth), applies edits as inline custom properties on `<html>`, and **removes them on unmount** — a draft can never leak into the rest of the app. One page rather than one per theme: the glass is `backdrop-filter`, so a light panel nested in a dark page would blur an environment that does not exist. |
| **`components/`** | UI | Reusable pieces used by pages. |
| `components/Layout.jsx` | UI | **Below lg (1024px) the header is the lockup, a search button and a menu button** (October 2026): search opens a full-width row under the header (`SearchBox variant="row"`), the menu opens `MobileMenu`, one panel at a time, and either closes on a route change or when the window reaches lg. The six-item nav measured 615px and scrolled the whole site sideways on a phone. From lg up, the app shell: frosted sticky header with brand, nav (Home, **Schedule ▾**, **Leaderboards ▾**, **Players ▾** from `NAV_GROUPS`, then **Teams ▾**, `components/team/TeamsMenu.jsx`: Team Leaderboards, Team Pages and all 32 logos by division, then **Explore ▾** from `EXPLORE_GROUP`), search box, the theme toggle, and **the account menu**; renders the current page inside. `WIDE_ROUTES` (routes opting out of the 1,560px cap) is **empty** while the draft room, its only member, is hidden for launch. The page background (the Liquid Glass "environment") is painted on `<body>`. The brand is the stacked `BrandLockup`, wrapped in a link to `/`. The shell is a **flex column** with `<main>` on `flex-1` and the footer on `mt-auto`, so the footer sits at the bottom of a short page without being fixed and `<main>` reserves nothing. ⚠️ **`contentWidth()` is the single owner of the content column's width**, as a number rather than a Tailwind class, and `<main>`, the header's inner row and the credit bar all read it, so the logo, the content and the footer share both edges. **Every page is 1,560px** (`SHELL_WIDTH`, October 2026); it was 1,280px everywhere but the home page before that. |
| `components/Brand.jsx` | UI | ⭐ **The Second Level identity.** `BrandMark` (the 2L, the only inline SVG here because it is artwork), `BrandLockup` (mark + SECOND LEVEL, used in the header) and `SlashLockup` (SECOND / LEVEL over the tagline). Everything except the 2L is **live text**, not outlines: the app already loads Inter 400-700, so the wordmarks cost nothing in the bundle and stay selectable. The outlined SVGs in `brand/second-level/` exist for the places a webfont cannot be relied on (social cards, PDFs, email). Colour follows the theme: the 2's half is `currentColor` so it inverts on light, and the green is `var(--accent)` (the deeper `#00b06a` on light, where the brand `#11c759` would fail contrast). `MARK_PATHS` exports the mark's two paths for the chart export, which draws it onto a canvas. |
| `components/Footer.jsx` | UI | ⭐ **The site-wide credit bar**, carrying the `SlashLockup`, every upstream the pipeline reads (nflverse, Next Gen Stats, Pro Football Reference, FantasyPros, ESPN for images), the statement that NFL team names and logos belong to the NFL and its teams, the affiliation disclaimer, and `CONTACT_EMAIL`. **A `glass-card` in normal flow**, inside the same max-width wrapper `<main>` uses, so its edges line up with the content above it rather than running to the viewport; it takes `wide` for the same reason `<main>` does. It used to be `position: fixed` from `sm` up on a bespoke `.glass-footer` surface, which spent a permanent strip of every screen (37px at 1280+, 57px between 640 and 1280, **157px at 390px**) and forced `<main>` to reserve that height with matching `pb-*` steps. `.glass-footer` is now **deleted**: its `backdrop-filter` blurred nothing once the bar stopped floating over scrolling content, and the card material is shared. Links are `--fg` with a `--muted` underline, never `--accent` (2.44:1 on the light surface). ⚠️ **The width is passed in, not chosen here.** It used to pick between two Tailwind classes of its own, and the moment a route wanted a third width (the home page, at 1,560px) the credit bar was visibly narrower than the content above it. `Layout` owns the number for both. |
| `components/ThemeToggle.jsx` | UI | Header sun/moon button that flips light ↔ dark (via `useTheme`). |
| `components/AccountMenu.jsx` | UI | ⭐ **The header account control (M5).** A *Sign in* button when signed out; an avatar dropdown when signed in — league profiles (switch or delete), saved views (open or delete), and sign out. Renders **nothing** when the build has no Supabase project configured. Mounts `AuthDialog` in *both* branches, because a password-reset link signs the user in before they set the new password. |
| `components/AuthDialog.jsx` | UI | ⭐ **The sign-in surface (M5)**: password sign-in, sign-up, magic link, forgot-password, a "check your inbox" state, and a set-a-new-password form entered only via Supabase's `PASSWORD_RECOVERY` event. **Portalled to `document.body`** — it renders from inside the sticky header, and `.glass-header`'s `backdrop-filter` makes that a containing block for `position: fixed`, which would otherwise clip the overlay to the header. Any future modal opened from the header needs the same treatment. |
| `components/PlayerModal.jsx` | UI | ⭐ **A player's full profile in a dialog (M9)** — it renders `PlayerProfile` itself rather than a trimmed copy, which is why that page now takes an optional `playerId` prop. A second "profile card" would look identical the day it shipped and drift the first time either side gained a chart. |
| `components/ComparePopup.jsx` | UI | ⭐ **Compare up to three players from inside the draft room (M9).** Two states in one dialog: pick (the same pool list as the panel below the board) then compare (last season's stats through `/stats/compare`, leader highlighted, direction from the registry). States on its face that the numbers are last season's — there are no 2026 projections in any free feed. |
| **`components/compare/`** | UI | ⭐ **Player Comparison's pieces (November 2026)**: `CompareBanners` (the player page's team banner in miniature per player, the face ringed in the series colour every chart below uses, role label, PPG and points with finish chips, the season picker; and the add-a-player card), `CompareProfiles` (three cards: a pizza per player, one radar with a player in front, and the strips; a pizza takes its player's own position's slices, the radar and strips the stats every compared position shares), `CompareTable` (the stat table, option S4: players as rows, shaded by percentile with the percentile beneath, sortable, the best in each column underlined in its player's colour), `WeekByWeek` (`RollingCard`: each player's average to date or over the last three games after every game, name cards at the right end, a crosshair readout; `FinishesCard`: every week's finish on the finish bands with the top-band counts and the average finish). |
| **`components/home/`** | UI | ⭐ **The Command Center cards (M10)**, split out because eight cards in one file is how eight slightly different treatments of the same thing appear. Since December 2026 the page is built from `HubParts`, `ScoreMarquee`, `PlayerSearchHero`, `LeaderCards`, `WeekLeadersRail`, `HeadToHeadDuel`, `FinishesTracker`, `MatchupsCard`, `ShootoutLeaderboard` and `ExploreTools`, with the motion pieces in `fx.jsx`; the rest of the October and November cards are kept, unused. |
| `components/home/primitives.jsx` | UI | The shared furniture: card, head, segmented `Tabs`, `Band` (two columns from 1,100px that stretch to the taller one, December 2026) and `Chapter` (a section heading with a line under it), `PlayerCell`, and one set of loading/empty/error states so no card invents its own. Also `ScrollTable`, which carries a `min-width`: **a table with no minimum shrinks to its container instead of overflowing**, so in the narrow rail the columns collapse into each other and `overflow-x` has nothing to scroll. Also ⭐ **`FillBox`** (October 2026): the part of a card that takes the height its stretched band leaves it, drawing `children(size)` in an absolutely placed box so the measured contents never feed back into the band's height. Every two-column band has one card that fills this way, which is how no column ends short of the other. `CardLink` sits at the card's foot (`mt-auto`), so spare height lands above the link. |
| `components/home/HubParts.jsx` | UI | ⭐ **The furniture of the December 2026 home page.** `HubCard` (title, one faint line, an arrow in the corner, a footer link, and the **lift on hover**: `.home-lift` in `index.css` raises it 3px and tints its border, the one effect Nate kept from the Start Here mockup) with `CardOverlay`, a link or button stretched over the whole card at z-0, so the card opens anywhere while its own controls sit above it (`ABOVE`, the `GameCardLink` pattern). Also `SectionHead`, `SlidingTabs` (a segmented control whose highlight slides to the picked tab, measured, so it follows Geist's widths), `Face`, `Logo`, `HubState` (one loading, empty and error treatment) and the name shorteners. |
| `components/home/ScoreMarquee.jsx` | UI | ⭐ **The moving score ticker (December 2026, from the Bento mockup; round 10 made it something to hold)**: one strip of games that moves on its own (about 3.6 seconds a game), run by `requestAnimationFrame` rather than a CSS animation so it can be **grabbed and dragged** either way, with a little glide on release and a pause before it moves again; a sideways trackpad swipe moves it too, and on a phone a vertical swipe still scrolls the page (`touch-action: pan-y`). A drag that ends on a game does not open it. It pauses under the pointer or on keyboard focus, and stands still (but still drags) with reduced motion set. A **week switch** (`SlidingTabs`) picks the week just played's finals or the coming week's slate, opening on the slate from the coming week's first game day (October's `openingView` rule), and **Full schedule** opens `/schedule/games` at the week showing. The switch is pinned at the strip's left end and the button at its right, in one row (on a phone the two share a row above the strip): Nate's pick of three layouts in round 10 (https://claude.ai/artifact/HrKBxrnXs8dqqcWJgSz45f). Drawn twice so the loop has no seam; the copy is hidden from screen readers and the tab order. Reads only `/games/scoreboard`. |
| `components/home/PlayerSearchHero.jsx` | UI | ⭐ **Find a player (December 2026, from the Start Here mockup)**, with no visible title since round 9 (the page's h1 is screen-reader only): a large search box (`usePlayerSearch`, debounced) with the match highlighted in each name, arrow keys, Enter, Escape, and Ctrl or Cmd+K to focus it from anywhere on the page. Empty, it lists the same **Trending** players as the chips under it (the week's best at each position and the biggest riser, passed in by `Home`), under one heading. A slow green arc runs round the box (`.home-beam`), still with reduced motion set. `z-10` keeps the open list above the hub cards below. |
| `components/home/LeaderCards.jsx` | UI | ⭐ **Season leaders, the four leader cards (December 2026, Nate's picks in rounds 7 and 8)**: **Fantasy** (the top six at a position in total points, PPG beside it, QB/RB/WR/TE tabs), **Receiving** (receivers or tight ends by YPRR, TPRR or red zone targets), **Running backs** (rush share, carries inside the 5 or route participation) and **Teams** (offenses by EPA per play, snaps per game or PROE). Each card puts its leader in a **spotlight** (a big face, the full name and the number in big type) and lists the next five under it; no bar behind the names (Nate turned the green one down, and a bar would read as "good" on a tendency like PROE). Player cards read `/stats/intelligence`: a rate with `require_minimum` (the leaderboards' Qualified chip), a count with `include_unqualified`. The team card reads `/teams/stats` with the team leaderboard's own parameters. Each card opens the board it summarises, on the stat shown. The copy is Nate's: "Season long leaders in points", "Leaders at WR" (or TE), "Leaders at RB" and "Team leaderboards" under the titles. Number columns are fixed in px so the rows line up. |
| `components/home/HeadToHeadDuel.jsx` | UI | ⭐ **Head to Head (December 2026, round 7's Duel with its two tabs on one card)**: both faces (76px) in team-colour rings with a soft glow (no stats-led count since round 10), points a game as a tug of war, then the **Headline** numbers with each player's finish at the position (`CARD_TILES`, `FinishChip`), then every **Percentile** (`CARD_PERCENTILES`) as **mirror bars** (round 9's pick): each player's own percentile as a bar growing out from the stat's name in his team colour, paler for whoever trails, with the percentile beside the number in the leaderboards' percentile ink. On a phone the stat name sits on its own line above its bars. Either player is swapped from a command-menu popover (shadcn/ui's Command, portalled): the position's top scorers before typing, search results after, held to the first player's position. One `/stats/intelligence` request for both, so both are ranked against the same pools. |
| `components/home/FinishesTracker.jsx` | UI | ⭐ **Weekly Finishes (December 2026, round 7's Tracker)**: a position's top scorers, each season a row of blocks (Tremor's tracker) coloured by the five finish bands, hatched for byes, with a tooltip per week; then a ring (Tremor's progress circle) for the share of his games in the **top 12 (RB, WR) or top 8 (QB, TE)**, Nate's numbers (`RING_TOP`), and PPG. It lists **18 players** (Nate's number) from the old grid's 40-row fetch, the rows spaced by a `FillBox` to end level with Head to Head beside it: 35.7px each beside a receiver, quarterback or tight end pair, 41.9px beside a back pair, never under 32px, and 36px on one column. On a phone the blocks drop their numbers. Same request as `WeeklyFinishesCard` (`/stats/weekly-finishes`). |
| `components/home/ShootoutLeaderboard.jsx` | UI | ⭐ **The Shootout Meter (December 2026, round 7's Leaderboard)**: the coming week's highest total as a featured card with Magic UI's border beam running round it and the total counting up, then every other game as a bar of its two implied totals in team colours (`gameColors`), grown in as it scrolls into view. Played games keep their row with the final score, unpriced games are counted under it. Reads only the scoreboard's `next` window, so it costs no request. Heat colours run blue to amber to orange, never green or red. |
| `components/home/fx.jsx` | UI | **The home page's motion pieces (December 2026)**, small copies of library components written against the `motion` package: `NumberTicker` and `BorderBeam` (Magic UI), `ProgressRing` and `Tracker` (Tremor), and `HoverTip`, the tooltip they share, portalled to the body. Each lands at once with reduced motion set. |
| `components/home/WeekLeadersRail.jsx` | UI | ⭐ **Week N leaders (December 2026, from the New home options mockup)**: the top three at each position as headshot cards on a team-colour gradient (logo, finish chip, points, the stat line from `utils/statLine.js`, the opponent and result), sorted by points, in a rail that scrolls sideways with back and forward buttons. Reads `/stats/week-leaders`, the Player Dashboard's request.. The finish chip sits on an opaque backing (`flex`, so it hugs the chip; as a block it took a 24px line height and showed as a band under the 19px chip). |
| `components/home/ExploreTools.jsx` | UI | **Explore the data (December 2026, from the Start Here mockup)**: a card for each of eight tools (Leaderboards, Player Dashboard, Player Comparison, Team Pages, Scatter, Swarm, Passing Network, Query Builder), each with a small drawn preview and Nate's one line on what it does, two across on a phone and four from md, lifting on hover. No data. |
| `components/home/ScoreTicker.jsx` | UI | ⚠️ **Not on the home page since December 2026**; kept. **One line of games across the top of the page, with a switch between Week N Final and Week N+1 Slate (October 2026)**. It replaced the Scores & Schedule card. Opens on the slate once the coming week's first game day has arrived (Thursday in a normal week) and on the finals before that. A slate game shows its kickoff and the spread on the favourite, or its final once played. Scrolls sideways inside itself rather than wrapping: arrows page it on desktop, a mouse can drag it, touch swipes it. |
| `components/home/HighlightedVizCard.jsx` | UI | ⚠️ **Not on the home page since December 2026**; kept. ⭐ **Highlighted Viz of the Week (October 2026)**: the pick is `HIGHLIGHTED_VIZ` (`kind`, season, weeks, passer, team), and the passer's name and every number are **read from the `/explore/network` response**, so the card cannot say something the chart does not show. Since November 2026 the network is drawn by `BroadcastField` across the whole card, with the five most-targeted receivers as a lower third inside the graphic and the passer's line as a row of numbers under it. The team's colours and logo come from `useTeamsList`. Exports through the same branded-image dialog at 1280 wide. `kind` is `"network"` today; it names the chart so a later week can feature another. |
| `components/home/BroadcastField.jsx` | UI | ⭐ **The passing network as a broadcast graphic (November 2026)**, picked from the restyle mockups (option A, https://claude.ai/artifact/LBQsMgDXgGDJ5RXz8h1E48): the field on its side, the quarterback in the shotgun behind the line, each receiver at his average depth of target (across, to scale) and toward the side he is targeted on more (up is the quarterback's left), lines sized by targets and coloured by EPA per target, a team-colour end zone with the logo, and the name set large on the field. The quarterback stands on the -5 and is a fixed obstacle when faces are pushed apart. Under the field, a **lower third** of the five most-targeted receivers (option D of https://claude.ai/artifact/DJJTHi6no9fhzdh45qjh2Z): team-colour tiles with face, share, targets, catches, yards, touchdowns and EPA per target where five tiles fit at 240px or more, a compact tile (no catches) from 176px, and rows in one panel below that. It is part of the SVG, so it exports with the field, and a tile lights its receiver on the field like his face does. Faces and their name plates are pushed apart as boxes. Drawn at its measured width. Provider-free for exports. (The three numbered callouts it launched with were removed on 2026-11-16.) |
| `components/home/FeaturedGameCards.jsx` | UI | ⚠️ **Not on the home page since December 2026**; kept. ⭐ **The featured games (October 2026, from the tweet card mockups)**: `TargetsAndCarriesCard` and `PossessionsCard` for a game just played (the game page's `TouchTimeline` and `DriveChart`, the tweet kit's A4 "Who got the ball" and A6) and `TaleOfTheTapeCard` for one coming up (`TapeTracks`, B3). Each chart draws at its card's measured width, so the same card reads in the wide column, the narrow one and on a phone. Fed by the same `/games/{id}`, `/recap` and `/preview` requests the game page makes, each a cached response, and each card links into that game's tab. |
| `components/home/AirYardsCard.jsx` | UI | ⚠️ **Not on the home page since October 2026** (the featured game recap took its slot); kept so it can return. Air-yard distributions for receivers with 25+ targets, deepest aDOT first: Target Analysis's `AirYardRidge` curves on one shared height scale (`useDensities`), ten shown, the rest a link away. It replaced the mockup's one-receiver target map: the home page question is "who is used deep and who underneath", which needs everyone at once. |
| `components/home/TeamLandscapeCard.jsx` | UI | ⚠️ **Not on the home page since October 2026**, for the same reason. Every team's pass rate on all plays against its neutral pass rate (`pass_rate` and `n_pass` from `/teams/stats`), on one shared range so the diagonal is true: below it, a team threw more than its neutral rate, usually from behind. Logos nudge apart where they overlap and click through to the team page. `LandscapeChart` has no router or query hooks, so the image export can render it. |
| `components/home/RecordBookCard.jsx` | UI | ⚠️ **Not on the home page since December 2026**; kept. ⭐ **This week's standout lines against every season since 2009 (October 2026)**, answered live by the Query Builder: a ranked "through Week N" list (a seasons search with `last_week`, by fantasy points unless the entry names a `stat`) and "one of N games" counts with this season's share. Entries are `RECORD_BOOK`; only the selection is written there, the counts and lines are the search results. |
| `components/home/MatchupsCard.jsx` | UI | Back on the home page in December 2026's round 7, beside the Shootout Meter in the week's preview. The coming week's softest and toughest matchups at each position, read from the four strength-of-schedule boards for that one week (`weekMatchups`). Difficulty is the SOS board's 0-100, **higher is harder**, never a rank, tinted the board's way, and the basis is stated (early in a season it is last season's defenses). Four teams a list at the least; when the band stretches the card it lists as many as fit (`listLength`, from the measured 76.5px column and 33.5px row, four across from 1,280px and two by two below). |
| `components/home/EnvironmentsCard.jsx` | UI | ⚠️ **Not on the home page since October 2026** (the tale of the tape took its slot); kept. The coming week's offenses by implied team total: the Vegas board's `TeamEnvironmentRail`, top twelve, from the scoreboard's own games (`utils/vegas.js`). |
| `components/home/SlateCard.jsx` | UI | ⚠️ **Not on the home page since December 2026**; kept. **The coming week's games (October 2026, from mockup B)**, each a compact card: kickoff, total, both teams with record, the spread on the favorite, implied points, and the split drawn in **team colours pulled toward `--fg`** (so a near-black brand colour still shows on the dark card). **By kickoff** groups by slot, with one-game slots sharing the top row and the multi-game windows below; **By total** ranks every game, unpriced last. A Sunday kickoff before noon ET is labelled **International** here only, so the Schedule page's `slotOf` is unchanged. Never more than four across. No request of its own: the scoreboard's `next` window carries the games and records. |
| `components/home/BandHeading.jsx` | UI | ⚠️ **Not on the home page since December 2026**; kept. The heading over a band of cards ("Week 4 · Preview"): an accent eyebrow, a title and one faint line, outside the glass with a divider beneath. |
| `components/home/ScoreboardCard.jsx` | UI | ⚠️ **Not on the home page since October 2026** (the ticker replaced it); the component is kept so it can return. The rail's scoreboard. Tabs are labelled by **week number** (“Week 18” / “Week 1”) because that is what a manager calls them; which weeks those are comes from `/games/scoreboard`. **One line per game: away and logo, then the date above the score or kickoff, then logo and home** — each score beside its own team, and the losing side's abbreviation and score dim together. It replaced a row with the score at the card's far edge and only the winning number bold, which made a result a left-right-left read. The middle column is a fixed width so logos line up down the list; a missing logo keeps an empty box. Spread and total (or "Final") sit beneath. Capped and scrolling — a full week is 16 games. Each side carries the team's **season record** (from the window's `records` map) on the far side of its abbreviation, so the abbreviation stays next to its own logo and the two halves of the row stay mirror images. |
| `components/home/WeeklyFinishesCard.jsx` | UI | ⭐ **Weekly Finishes (October 2026, replacing Trending Players and Last Week's Scoring)**: a position's top scorers by total points (`FINISH_LIMITS`: 20 QBs and TEs, 30 RBs and WRs; the endpoint picks them with `sort=total`) as a player-by-week grid, every cell the player's finish that week, **coloured exactly as a finish chip is** (`finishTier`, the five per-position bands, October 2026; it was a continuous scale anchored on the league's lineup before). Top counts weeks in the best band (Top 12 for receivers, Top 8 for backs) and Duds weeks in the worst. Hatched cells are byes, dots are missed games and blank cells are games not played yet, all decided by the endpoint from the schedule. The grid stops at the coming week (`last_week` + 1), so it shares its band with the Record Book; its minimum width grows a cell a week, and late in a season it scrolls inside the card. With `fill` (two columns) it lists as many players as the band leaves room for, ten at the least, from a 40-row fetch (`FINISH_FETCH`); on one column it keeps `FINISH_LIMITS`. Either way it shows the most points first and re-sorts only what is shown. Total (the default), PPG, Top and Duds sort; Top and Duds are counted in the browser from the bands. Below md the names shorten and the column pins. The games floor is 9 of 18 weeks, scaled to the weeks played (`utils/qualify.js`). ⚠️ Not on the home page since December 2026 (`FinishesTracker` replaced it); kept, and its `FINISH_FETCH` is still the tracker's fetch size. |
| `components/home/TrendingCard.jsx` | UI | ⚠️ **Not on the home page since October 2026**; kept for the same reason. The live trending board, rendered only once the endpoint has rows (about seven weeks into a season). Rows are **dumbbells** — an earlier draft drew "before" as a second stacked bar and it was invisible, since every row is a move in one direction. Paging is a bottom-centred chevron+dot control (absolutely-positioned link beside it, so the pager centres against the *card* rather than the space left over). Its preseason fallback — the hand-picked 2026 outlook — was removed when the standouts took the top slot. |
| `components/home/HeadToHeadCard.jsx` | UI | ⚠️ **Not on the home page since December 2026**; kept. **The reader picks the pair (October 2026)**: two searches, the second held to the first player's position (every row is a percentile within a position pool, the player page picker's reasoning), and a new first player at another position empties the second slot. The pair rides in `?h2h=`. The body is the player page's `HeadToHead` (the tweet kit's D6 card) in its compact form, fed by the same `usePlayerSeason` request the player page makes, with `weeks=` for the featured pair. It replaced the radar and its table toggle in October 2026. |
| `components/home/RankRaceCard.jsx` | UI | ⭐ **Rank Race (November 2026, replacing Floor and Ceiling)**, picked from the Highlighted Viz mockups (option 6, https://claude.ai/artifact/JwXNiAPFvEZK37dUiuG4gY): a position's top 10 in season points (QB/RB/WR/TE tabs, WR default) and each one's rank after every week, as a bump chart drawn at its measured width (`useElementWidth`). The longest-running leader (accent) and the biggest climber (blue) are drawn out, with no sentence over the chart (cut on 2026-11-16); hovering or tapping a line follows that player, and a click keeps him in focus with a link to his page. Grid lines are the position's `FINISH_BANDS`; ranks past 24 sit on a 25+ row with the number kept. Data is `/stats/rank-race` (`app/rank_race.py`), where a week's rank counts everyone at the position who had played. 430px tall at any width, so Weekly Finishes fills under it as before. ⚠️ Not on the home page since December 2026; it is to move to Explore in its own change. |
| `components/home/ShootoutMeterCard.jsx` | UI | ⭐ **Shootout Meter (November 2026, replacing the Tale of the Tape in the Week N Preview)**, picked from the Highlighted Viz mockups (option 14, https://claude.ai/artifact/CqRY3SnwR5uVxknMFBetas): the coming week's slate on one scale, each game a line between its two teams' implied totals (team-coloured rings from `gameColors`, the favourite's bigger), sorted by the total, the week's average team dashed (the only line under the title says so). Reads only the scoreboard's `next` window, so it costs no request. A game already played keeps its row with the final score; a game with no line is left off and counted. Each row opens its game page. Draws at its measured width. ⚠️ Not on the home page since December 2026 (`ShootoutLeaderboard` replaced it); kept. |
| `components/home/FloorCeilingCard.jsx` | UI | (Retired from the home page November 2026, kept.) **Floor and Ceiling (October 2026, replacing Expected vs Actual)**: every game the top 14 FLEX scorers by points per game have played, one row each on a shared points scale, ordered by **median game**. Each dot is a game in the reader's scoring (tooltip: week, points, positional finish), the tick is the median, and a band runs from worst to best, in the position's colour. Byes and missed games are left out. Data is `/stats/weekly-finishes?position=FLEX&sort=ppg`; the games floor is 12 of 18 weeks, scaled (`utils/qualify.js`). Below sm each strip drops to its own line under the name, since beside it a strip had about 110px. Chosen from five mockups: https://claude.ai/artifact/3aUrmKGGJuzLsecbKVEs1w |
| `components/home/BoardCards.jsx` | UI | The ranked tables (only the watchlist is on the home page; Last Week's Scoring was deleted in October 2026 when Weekly Finishes replaced it, and opportunity leaders and quarterbacks are kept so they can return): opportunity leaders, quarterbacks, watchlist. All are a board endpoint with a different column set, which is the point: the cards a manager checks weekly should not be a second implementation of the boards they can open in full. **My Players** is the one served by `/stats/intelligence` rather than the leaderboard (FOR is query-time), and each of its seven values carries its **percentile at that position** beneath it, the same pairing the boards use; a position a metric is not ranked in renders a dash, so a quarterback's target share stays visibly unranked rather than looking like a zero. |
| `components/PositionTag.jsx` | UI (base) | ⭐ **Position letters in the position's own colour (M9)** — the same `--position-*` tokens the board tints cells with, so a green WR in the player list and a green cell on the board are recognisably one fact. Colour is never the only channel: the letters are always there. |
| `components/BoardResizer.jsx` | UI | ⭐ **The split between the board and the pool (M9).** Which half you want depends on the moment — between picks the board is the interesting thing, on the clock it is the pool — so this lets the reader move the line rather than defending one split. It resizes only the *board*; the pool and roster are in normal flow beneath and follow it, which is why they travel together without being told to. Keyboard-operable (arrows, Home/End) and double-click to centre, with Expand/Collapse buttons beside *Compare* driving the same two extremes. Note it **focuses itself on pointer-down**: the `preventDefault()` that stops a drag selecting text also suppresses the focus a mousedown normally gives a tabbable element, which silently made the arrow keys unreachable. |
| `components/DraftBoardGrid.jsx` | UI | ⭐ **The draft board (M9)** — teams across, rounds down, every pick in its cell, tinted by position. The room's primary surface rather than a summary of it: "has anyone taken a tight end", "does team 4 already have three backs", "how far back is my next pick" are all *spatial* questions a scrolling feed cannot answer. Columns are teams, so a column is a roster; the pick *numbers* snake (team 1 holds 2.12 while team 12 holds 2.1), and each cell's arrow shows where the order goes next, which is what makes the turn at the end of a round legible. ⚠️ Its cell math is the exact inverse of `snakeOrder()` in `utils/draftBots` — if the two drift, every pick renders in the wrong cell while the draft itself stays correct. Team headers are buttons: clicking one points the roster panel at that team, which is how "what has the guy picking in front of me got" gets answered. |
| `components/BoardImportDialog.jsx` | UI | ⭐ **Creating a board of your own (M9)** — upload a CSV in the strict template (`rank, player, position` required; `team`, `tier` optional), or clone the board on screen. Hands back **every row it could not match, with its rank**, rather than dropping it: a cheat sheet with a silent hole in it is worse than a rejected file. The file is read in the browser and posted as JSON text. |
| `components/ui/FilterBar.jsx` | UI (base) | ⭐ **The filter card on every board page (October 2026).** From md up, the row of controls it always was (the page passes its own classes, so desktop is unchanged). Below md it folds to one line stating the picks ("RB/WR/TE · 2026 · Full season · PPR", built with `summarize()`) and opens on a tap; open, the controls lay out two to a row (`.filter-fields` in `index.css`). `aside` puts a control beside the summary on a phone (the team boards' Offense/Defense); `footer` is a part of the card that never folds (the schedule's week rail, the scatter's position). `plain` drops the card from md up, leaving just the row: the leaderboards' pill row (November 2026). |
| `components/ui/PillSelect.jsx` | UI (base) | **A dropdown drawn as a pill with no label above it** (November 2026): the leaderboards' "2026 ▾ Full season ▾ PPR ▾" row. A native `<select>` sized to its value (`field-sizing: content`), the label in the tooltip and accessible name, the accent edge when the value is not the board's default (`changed`). Exports `PILL_CLASS` and `Caret` for the pill-shaped buttons (`TimeframeFilter variant="pill"`). `TeamFilter` takes `variant="pill"` too. |
| `components/ui/Popover.jsx` | UI (base) | **The leaderboards' anchored panels** (Filter, Display, Save view, Views). Portalled to `document.body` and placed `fixed` from the trigger's rect (the `backdrop-filter` containing-block trap), flips above when there is no room, follows the trigger on scroll, closes on Escape or an outside click. Hidden until placed, so it focuses a `data-autofocus` field itself (`autoFocus` cannot focus a hidden field). |
| `components/ui/ScrollRow.jsx` | UI (base) | A row that scrolls sideways when it does not fit: the tab strips on a phone. The edge hiding more fades, and the selected item is scrolled into view when the selection changes. Replaced wrapping, which turned five tabs in a rounded track into a two-line blob. |
| `components/ui/Dialog.jsx` | UI (base) | ⭐ **The shared modal shell (M9)**: overlay, Escape, click-outside. **Portalled to `document.body`**, so no caller has to remember the `.glass-header` containing-block trap that clips a fixed overlay to the header. `bare` (December 2026) draws no panel, only the close button above the content, for content that is already a card: the home page opens its cards full size this way. |
| `components/FavoriteStar.jsx` | UI | ⭐ **The watchlist star (M5)** on player pages and every board row. Optimistic toggle. Hidden when signed out, so the Player column keeps its pre-M5 width for a visitor. |
| `components/WatchlistToggle.jsx` | UI | ⭐ **The "watchlist only" board filter (M5)** + its `useWatchlistFilter` hook. Disabled (not hidden) when nothing is starred, so the feature is discoverable from the boards. Emits `player_ids` for a **server-side** filter. |
| `components/SaveViewButton.jsx` | UI | ⭐ **"Save view" (M5)** on the Explore and Schedule pages (the leaderboards use `components/leaderboard/BoardViews.jsx` since November 2026): names the current route + query string. Saving under an existing name updates it. Validates the path against the board registry (the catalog check the backend deliberately leaves to the client). Signed in only. |
| `components/ui/NavDropdown.jsx` | UI (base) | The **Schedule ▾ / Leaderboards ▾ / Players ▾ / Explore ▾** nav menus. They open on hover (desktop) and click/tap (touch), and are keyboard/Escape accessible. Items come from `constants/boards.js`. Open/close behaviour is `hooks/useHoverMenu.js`; the panel's offset is **padding on a hoverable wrapper**, never a margin. |
| `components/schedule/WeekRail.jsx` | UI | ⭐ **The week picker for both schedule surfaces.** A `<select>` can say "Week 12 · no lines" only once you have opened it; the rail says it for the whole season at once, as a meter under each week: how much of it is **played**, and for weeks ahead how much the market has **priced**. The state was also spelled out in words under the number ("final" / "live" / "priced" / "no line") until 2026-09-17, which was four characters of chrome per week saying what the meter and the hover text already said. Also exports `defaultWeek()`, the shared "which week do we open on" answer (the first unfinished week), which callers keep OUT of the URL. |
| `components/schedule/GameCard.jsx` | UI | One fixture as a card: both teams with logos, the score where it has been played and the spread where it has not (same slot — they answer the same question at different times), and the implied split beneath. |
| `components/schedule/ImpliedSplit.jsx` | UI | The implied-total bar. Splits a game's total by the spread so the scoring environment reads without arithmetic. ⚠️ Encodes the **split, not the size** — two games with the same spread and different totals draw the same bar, which is why the total is always printed between the figures. An unpriced game renders an empty track, never a 50/50, and since 2026-09-17 nothing else: the "no line yet" caption it used to carry is now the track's hover text, because in August that caption is most of the board. |
| `components/schedule/TeamEnvironmentRail.jsx` | UI | ⭐ **The Vegas board's summary half (direction F)**, now used only by the retired `EnvironmentsCard` (the Vegas board was removed in November 2026). Every offence this week, one bar each, ranked by implied total. One row per *distinct value* — the fix for a board that used to rank ~300 players on 32 numbers. Sub-median bars are drawn faint rather than in a second hue, because `--accent` already means "more points" here. |
| `components/schedule/kickoff.js` | util | Date and kickoff formatting plus `slotOf()` / `SLOT_ORDER`, the named windows a week is actually read in, and `todayEastern()` for comparing today with a `game_date`. The list starts at **Wednesday Night**, because a week occasionally opens on one (two in 2026) and those games belong at the top of the slate rather than in "Other" at the bottom. Kickoff is a naive time that always means Eastern, so it is formatted with a literal "ET" and never timezone-converted; dates are split by hand rather than parsed as a local `Date`, which would shift the day west of UTC. |
| `components/game/` | UI | ⭐ **The game page's pieces (October 2026).** `GameHeader` (both states, plus `TeamKey`/`TeamChip`), `GameCharts` (win probability with numbered swings and score markers, the possession strip, EPA by quarter, points against expected, where the points came from, the drive chart, the two-team EPA trend, and `TapeTracks`, the tale of the tape as rank tracks; `TouchTimeline` and `DriveChart` take an optional measured `width` for the home page's cards), `RecapTabs` and `PreviewTabs` (one component per tab), `parts` (panel frame, table cells, `lineText`), `colors.js` (**two chart colours per game** from each team's `color`/`color2`: a too-dark primary is lightened in HSL or swapped for a vivid second colour, and a home colour too close to the away one takes its second colour; `teamText` for text in a team colour) and `GameLink.jsx` (`GameCardLink`, an overlay that makes a whole game card a link while its team links stay on top, and `MaybeGameLink`). Targets & Runs and Team Stats reuse Explore's `NetworkChart` and `TeamTargetCard` and the team page's `RunLaneColumns` and `PassDepthField`, fed for the game's week. |
| `components/StatTable.jsx` | UI | The ranked table behind every board. Renders **sections** (a spanning header row over named column groups, keyed by position because a custom board can repeat a name and FPPG's leading section has none), and draws each cell by **`display`** (November 2026, `constants/boardDisplay.js`): the value with the cell tinted by its percentile, the percentile or the rank ("#12") beneath it, the value alone, or the percentile in its place. One smooth scale, **green at 100, yellow at 50, orange at 25, red at 0** (`utils/percentileScale.js`); a rank is coloured by its place in its own pool (`rankPools`), since tied players share a rank. A dash where a rank is deliberately withheld. **Headers and values are centred**: the sort arrow (↓ high to low, ↑ low to high, `sortOrder`) and a filtered column's funnel hang outside the label. `bare` drops the card for a table drawn inside one. Headers sort on click and carry `StatTooltip`. **Below md the rank, player, team and games collapse into one pinned column** (rank, short name, then position, team and games beneath, `.pin-col` in `index.css`), so the stats start on a phone's first screen and scroll beside the name. ⚠️ `signed` (positive/negative value tinting) is empty on the player leaderboards, where only percentiles carry colour; the Insight boards keep it, because there the sign *is* the finding. |
| `components/TokenPanel.jsx` | UI (dev only) | ⭐ **The editor half of the token studio** — one control per token (colour + alpha, slider, or raw text), a live WCAG contrast readout that composites the translucent surface over the background before scoring, and the copyable CSS. Re-declares every token at its *baseline* value on its own root, so setting `--fg` to the surface colour blanks the gallery but never the controls that would undo it. |
| `components/ScoringPill.jsx` | UI | ⭐ **The Command Center's scoring switcher**, as a single pill — "Scored in [PPR ▾]". It used to be a *link* to the leaderboard, which made the one global setting on the page the only thing you had to leave the page to change. A native `<select>` on purpose: four values, no search, and a custom menu would need portalling for the usual `backdrop-filter` reason. Options carry an explicit `--surface-solid` background or they inherit the translucent surface and go unreadable in dark. |
| `components/ScoringControl.jsx` | UI | The scoring picker: one dropdown over the four presets (PPR / Half / Standard / TE-Premium), emitting a scoring spec string. Takes a `label` (default "League Scoring"; the leaderboards say "Scoring") and `bare` to sit inside another filter row, which is where the leaderboards put it, beside Team. The **"Customize" per-stat weights panel and the league-profile bar beneath it were cut before launch** — what is left is a lens, switched as freely as a column sort, not a setting. |
| `components/InsightPanel.jsx` | UI | The player page's fantasy-intelligence panel: VORP / Opportunity Rating / Buy-Low / Sell-High with meters, the badges they imply ("Buy Low", "Sell High", "Elite Opportunity", "Below Replacement", "Small Sample"), and a collapsible **per-score breakdown** showing every weighted input with its value and percentile. |
| `components/ExportButton.jsx` | UI | **CSV export of the current view**, on every board and every Explore page. Writes the active filters/scoring/league into a header comment so a download is self-describing. |
| `components/SearchBox.jsx` | UI | Header player search: type a name, pick a result, jump to that player's profile. Two shapes: the fixed-width box in the desktop nav (160px from 1024px to 1079px, so the nav fits there with the Sign in button, then 192px, then 256px from xl), and `variant="row"`, the full-width phone search row, which focuses on open and calls `onDone` once a player is picked or Escape is pressed. |
| `components/MobileMenu.jsx` | UI | ⭐ **The site menu below lg (October 2026)**: every page in one panel, grouped as the desktop nav is, from the same lists (`NAV_GROUPS`, the Teams menu's `TEAM_ITEMS`, `EXPLORE_GROUP`), so a page added to a dropdown appears here with no second edit. All 32 logos by division under Teams, and a dark-mode switch and the account control at the foot. Chosen over a bottom tab bar (both mocked up), which fits five of the six sections and sits on top of Safari's own toolbar. Portalled, starts under the header (`MOBILE_HEADER_HEIGHT`), locks the page's scroll while open. |
| `components/ui/Select.jsx` | UI (base) | A styled labeled `<select>` dropdown used all over the filter bars. |
| **`components/leaderboard/`** | UI | ⭐ **The leaderboard page's pieces (September 2026).** `LeaderboardTabs.jsx`: the five presets plus Custom as links carrying the query string, so the group and filters survive a switch; Tracking is disabled for All; the Custom tab with no custom board yet starts one from what is on screen and opens the editor. `PositionGroupPicker.jsx`: the seven fixed groups as one segmented control (a group narrows the table, never the percentile pool). `ColumnEditor.jsx`: the **Edit Columns slide-out**, portalled to `document.body`, chosen from four mocked options. **On your board** (top) is the table's columns in order under the table's own section headers, dragged with pointer events (mouse, pen or finger) or moved with the arrow keys, with an × on each, plus Clear and Reset; a drag is previewed locally and committed once on release. **Add stats** (below) is the group's whole pool as chips, split by the page's five tabs with a count of what is on the board from each; search looks across every tab. A line at the bottom says what the last stat hovered or focused measures. Ordering and picking share one view, so there is no Reorder mode. It edits **live**, which is why it is a slide-out and not a modal: the board is the preview. In a mixed group, a stat only some positions have is dimmed and says who has it. Another table can pass its own `library` (tabs and stats) and `locked` columns, which is how the Query Builder uses it. November 2026 added the table toolbar's pieces: `StatFilter.jsx` (the **Filter** button, its editable chips and an at least / at most / between editor over the eight volume stats in `FILTER_STATS`: games, snaps, targets, carries, receptions, attempts, dropbacks, completions), `DisplayMenu.jsx` (**Display**: closed, the word beside a sample cell of the current mode; open, the five modes each with a sample cell; plus `PercentileLegend`) and `BoardViews.jsx` (**Save view** and the **Views** menu, which names the view on screen and marks it "(edited)" once changed, and says where views are kept). `LeaderboardTabs` gained `variant="underline"` and exports `UNDERLINE_TRACK` / `underlineTab` for the team boards. |
| **`components/team/`** | UI | ⭐ **The team pages and team boards (September 2026).** `TeamHeader`, `SeasonTrend` (game line, team to date, league to date dashed, middle-half band; defense flipped so up is better), `StatStrip` (a beeswarm of all 32 teams, better to the right), `TeamStatStrips` (offense and defense side by side), `TeamRankTable` (offense only, rank 1 = most), `PassDepthField` (bands coloured by how often the team throws there), `RunLaneColumns` (seven lanes, coloured by EPA rank), `PersonnelCards` (a formation per grouping), `DepthChartField` (the listed chart as a formation, `pos_slot` 1/2/8 = wide left/right/slot), `TeamPlayersTable`, `TeamSchedule`, `CoachingStaff`, `TeamsMenu`, `TeamColumnEditor`, `RankChip`, `Segmented`. Every rank uses the player boards' percentile colour through `utils/teamStats.js`. |
| **`components/explore/`** | UI | ⭐ **The Explore charts (September 2026)**, each one SVG with a viewBox so the page and an exported image draw the same thing. `TargetField` (the field every target map shares: `EveryTargetField`, `HeatField` (a separable Gaussian density per side, green to amber to red, or red more and green fewer against an average), `ZonesChart`, and `chartRoot` for placing one inside a combined export), `TargetMap` (the Zones / Heatmap / Every target card body with compare-to-average), `TargetCard` (the player and team page cards), `TargetDepthTable`, `TargetList` (depth-mix bars, air-yard ridges, the list export), `NetworkChart` (field and radial layouts, `shapeNetwork`), `ScatterPlot` (the player page's and Player Comparison's scatter: headshots, ties fanned out, one or a few players in front of the rest), `ScatterChart` (the Scatter page's own, its geometry from `utils/scatter.js`), `SwarmChart` (the player swarm, its geometry from `utils/swarm.js`), `ChartWatermark` (the mark both draw into two corners of themselves), `ChartRail` (the side rail Swarm and Scatter share: filters, position, marks and the Qualified chip, the export's size, the line under the chart), `HighlightPanel` (their named players and its search, one or two stats a row), `CompareVisuals` (scatter, maps, run lanes, carry outcomes, EPA-by-depth dot plot; the receivers' depth of target card was removed in November 2026), `QueryFilterCard`, `QueryResultsImage` (the Query Builder's results as an SVG table, for its image export only: drawn at final type size, column widths measured from their text, the sorted column shaded), `ExportImageButton` (the preview dialog, with **Copy image** beside Download wherever the browser can put a PNG on the clipboard, and an optional editable title), `ChartTooltip`, `SvgHeadshot` (clip ids from `useId`; the photo, or the player's initials when there is none) and `common` (header, chips, headshot, legend). ⚠️ **Initials are never drawn under a photo**: the headshots are cutouts on a transparent background, so the letters showed through around every player until October 2026. `Headshot` (HTML) and `SvgHeadshot` both show initials only when there is no url or the photo fails to load; `SvgHeadshot` keeps them in the markup, hidden, so an export that cannot fetch a photo shows them instead (`inlineImages` in `utils/exportImage.js`). Every avatar elsewhere (player page, both head-to-heads, Trending Players, the team players table, the mock draft roster) is a `Headshot`, so they share that fallback; the depth chart field draws its own initials. |
| `components/StatTooltip.jsx` | UI | ⭐ **Column-header tooltip (M12).** Replaces the native `title`, which waited ~1s and rendered in OS chrome — the one place a stat is explained looked like a system error and arrived after the reader had moved on. Shows in **90ms** (short enough to feel free, long enough not to strobe across a 35-column header row) with the full label, definition, the season window where a metric has one, and "Click to sort". Portalled to `document.body`. Exposes `useStatTooltip()`; `StatTable` owns the single instance. |
| `components/TeamFilter.jsx` | UI | ⭐ **Team filter (M12).** Filters the *stat lines*, so it means "played for this team in this window" — a traded player appears under both clubs for the weeks he actually played there, where `players.team_id` would put his whole season under his current club. ⚠️ Does **not** narrow the percentile pool. |
| `components/TimeframeFilter.jsx` | UI | ⭐ **The weeks picker (M12).** One control: an explicit set of weeks, or none for the full season. **Last 4 / Last 8** resolve to the last weeks *actually played*, read from `/games/weeks` — the one thing a bare week grid cannot express, since mid-season the reader would otherwise need to know what week it is. The button names the weeks rather than counting them ("Week 2", "Weeks 1, 2", with runs of three or more as "Weeks 1–4"), via the exported `formatWeeks()`. Portalled, for the `backdrop-filter` stacking reason. |
| `components/charts/FantasyTrendChart.jsx` | UI (chart) | Recharts bar chart of fantasy points by week on the player profile, with expected points overlaid as a dashed line. |
| `components/charts/TargetDepthChart.jsx` | UI (chart) | Targets vs catches per air-yard bucket (behind LOS / 0–9 / 10–19 / 20+) on the player page — where a receiver's opportunity actually lives. |
| `components/charts/UsageTrendChart.jsx` | UI (chart) | Weekly usage shares (snap / target / route or rush / opportunity) for one player. All series share one 0–100% axis — never a second y-scale. |
| **`hooks/`** | data | Custom React hooks — reusable stateful logic, mostly React Query wrappers around services. |
| `hooks/useLeaderboard.js` | data | Fetches the player leaderboard. |
| `hooks/usePlayer.js` | data | November 2026 adds a hook per player-page endpoint (`usePlayerWeeklyRanks`, `usePlayerByQuarterback`, `usePlayerSplits`, `usePlayerNextGame`, `usePlayerCarries`, `usePlayerRoutes`, `usePlayerCareerDetail` for the career with percentiles and reference lines, `usePlayerIndex` for the dashboard's search). Fetches a player profile, game log, **target-depth buckets** (`usePlayerTargetDepth`), the **season-by-season career** with its finishes (`usePlayerCareer`, M13, scoring-aware, so the spec is in the query key) and **one or two players' season rows with percentiles** (`usePlayerSeason`, M13, served by `/stats/intelligence`, which is what makes VORP and a matchup's shared pools possible in a single request). Takes `weeks=` for the home page's featured head-to-head. |
| `hooks/useExplore.js` | data | The Explore hooks: `usePassers`, `useNetwork`, `useTargetBoard`, `usePlayerTargets`, `useTeamTargets`, `usePlayerRuns`, `useQueryFields`, `useQuerySearch`, plus `usePlayersById` / `useHeadshots` (names and faces for rows that carry none). Still exports the M4 `useScatter` and `useCompare`, which the home page reads. |
| `hooks/usePlayerSearch.js` | data | Fetches header search results (fires only at ≥2 chars). |
| `hooks/useMetrics.js` | data | Fetches the metric registry from the backend; exposes a `supportsScoring` capability flag. Seeded with bundled constants so the UI is never blank. |
| `hooks/useRankings.js` | data | ⭐ **The draft API (M9)** — `useDraftSources` and `useRankings` are public and run signed out; `useRankingBoards`, `useRankingBoard` and `useMockDrafts` are account-scoped and disabled without one, so a visitor never fires a request that would 401. Board mutations invalidate `draft-sources` too, because a new board has to appear in the switcher immediately. |
| `hooks/useDraftBoard.js` | data | Fetches the Draft Value Board (M6.1) and strength of schedule (`useSos`, M6.3). |
| `hooks/useTeamStats.js` | data | ⭐ **The team surfaces.** `useTeamStats` (`/teams/stats`, every metric for every team with ranks), `useTeamBreakdown` (one team's trend, depth, lanes, personnel, staff), `useTeamPlayers` (the player leaderboard filtered to the team, headshots joined from `/players?player_ids=`), `useTeam` (M6.2 record, fixtures, SOS, depth chart) and `useTeamsList` (the 32 active teams, for the menu). |
| `hooks/useSeasons.js` | data | ⭐ **The seasons a board may offer, and the one it opens on (M6.0).** Fetches `/seasons`, seeded with a calendar-derived fallback so the first render is never an empty dropdown (the `useMetrics` pattern). `statsOnly` (default) hides seasons that exist on the schedule but have no stats yet. Replaced `SEASONS[0]`, a constant that would have left every board defaulting to last year the first September of a new season. |
| `hooks/useInsight.js` | data | Fetches the intelligence board (`useIntelligence`) and one player's scores (`usePlayerIntelligence`). |
| `hooks/usePlayerField.js` | data | ⭐ **What Swarm and Scatter stand on (December 2026)**: one request for every player at a position with every stat the page offers, the Qualified chip (`minimum=off`), each row as a chart point with his team's colours and face, and the highlighted players (`hl=`). |
| `hooks/useGames.js` | data | ⭐ **The schedule (M10)** — `useGames` (fixtures), `useGameWeeks` (a season's weeks with how much is played/priced), and `useScoreboard` (the home page's two-week window). | **Game pages (October 2026):** `useGame` (the header; no retry on a 404), `useGameRecap` and `useGamePreview` (keyed on scoring), and `useGamePlays`, which loads only when the Play-by-Play tab opens.
| `hooks/useTrending.js` | data | Fetches trending usage (M10) for one direction and window. |
| `hooks/useWeeklyFinishes.js` | data | Fetches one position's weekly finishes for the home page grid (`/stats/weekly-finishes`). |
| `hooks/useRankRace.js` | data | Fetches one position's rank race for the Rank Race card (off the home page since December 2026) (`/stats/rank-race`). |
| `hooks/useWeekLeaders.js` | data | Fetches the week just played's top scorers at each position (`/stats/week-leaders`), shared by the Player Dashboard and the home page's leaders rail and search suggestions, so the two pages share one cache entry. |
| `hooks/useAuth.jsx` | state | ⭐ **Auth state for the whole app (M5)** — `AuthProvider` + `useAuth`. Mirrors the Supabase session into React and drops cached `["account", …]` queries on any auth change, so one user's saved state can never flash in front of the next. Also tracks `isRecovering` (set by Supabase's `PASSWORD_RECOVERY` event) so the UI asks for a new password instead of behaving like a normal sign-in. Signed-out is a first-class state. |
| `hooks/useBoardViews.js` | data | ⭐ **Saved views for everyone (November 2026).** The account's views when signed in; signed out, a `localStorage` list (`secondlevel.savedViews`), so saving needs no account. On sign-in the local views are copied into the account once (a clashing name gets " 2") and the local list is emptied. `save` updates a view of the same name; `normalizeQuery` compares a view to the URL whatever its param order. |
| `hooks/useAccount.js` | data | ⭐ **React Query over the account API (M5)**: `useAccount`, `useFavorites` (with an optimistic star toggle), `useSavedViews`. All disabled when signed out, so a visitor never fires a request that would 401. `useLeagueProfiles` was removed with the profiles feature; the `/me/league-profiles` endpoints still stand, uncalled. |
| `hooks/useTableView.js` | state | ⭐ **One player-page table's view (September 2026)**: which leaderboard tab it shows, or its own custom column list, in the URL (`?career=expected&log_cols=...`) so a player link carries what each table showed, or in component state when the page is embedded in a dialog and the URL belongs to the page behind it. The leaderboard's model scaled to a table: editing a preset turns it Custom, an edit that lands back on the preset is that preset again, and Reset returns to the tab the custom list started from. `cols` is read raw so absent ("no custom table yet") and empty ("cleared") stay different. |
| `hooks/useLiveSearchParams.js` | state | ⭐ **The one way to write the query string (October 2026).** React Router's `useSearchParams`, with a setter whose updater starts from `window.location` rather than the last render's params, so several writes in one click compose instead of the last erasing the rest. `useUrlState`, `useScoring`, `useTableView`, Compare and the Query Builder all write through it. |
| `hooks/useUrlState.js` | state | ⭐ **A filter that lives in the query string (M5).** Keeps defaults out of the URL and validates against an optional whitelist, so a param carried over from another board falls back instead of wedging the view. Backfills the spine-C promise the 17 boards had never actually kept — and, since 2026-08-20, the Teams leaderboard and both Explore tools, which M5 had missed. **Every filter on every ranked view now lives here.** |
| `hooks/useScoring.js` | state | The active league scoring, resolved **URL param > `localStorage` > PPR**, and **normalised to one of the four presets** so a custom spec in an old link resolves to its bare preset rather than to a scoring the picker cannot display. The URL outranks storage deliberately: a shared `?scoring=` link must show *that* scoring to whoever opens it, or every share link silently lies. |
| `hooks/useLeague.js` | state | The **league context** (size + starting lineup) — now a constant returning `DEFAULT_LEAGUE`. It drove replacement level, which drove VORP; with VORP retired nothing on screen responds to it, but the API still takes a league spec. Kept as a hook so reinstating an editor is a change here and nowhere else. |
| `hooks/useTheme.js` | state | The active UI theme (light/dark), and the setter. **The `data-theme` attribute on `<html>` is the state**: the theme is read through `useThemeName`, and setting it writes the attribute and `localStorage` (`gridiron.theme`); defaults to dark. It used to be component state mirrored onto the attribute, which left the header's two theme controls (the desktop button, the phone menu's switch) each holding a copy. |
| `hooks/useElementWidth.js` | state | An element's rendered width, kept current by a `ResizeObserver`, for a chart that draws its viewBox at the size it is shown rather than scaling a fixed box (`PassDepthField`, whose labels fell to 7px scaled into a narrow card, and the home page's featured game cards). |
| `hooks/useElementSize.js` | state | The width and height together, for `FillBox`: content laid out for the box it was given. |
| `hooks/useMediaQuery.js` | state | Whether a media query matches, kept in step as the window resizes, plus `usePhone()` (below sm). Only for a phone needing a different *structure*: the charts that draw a phone-sized box (`NetworkChart`, `ScatterPlot`, `SeasonTrend`), the column editor's touch hint. Anything CSS can do stays in CSS. |
| `hooks/useThemeName.js` | state | The active theme read from `<html data-theme>` and subscribed to with a `MutationObserver`, so a chart that paints its own pixels (the heatmap) repaints on a switch, and answers correctly while an export renders in the other theme. |
| `hooks/useHoverMenu.js` | state | ⭐ **Open/close behaviour for the header hover menus** (`NavDropdown`; the Leaderboards mega menu that shared it was retired in September 2026). Fixes two bugs of geometry rather than state: no grace period (leaving the trigger closed the menu on the same frame, so the diagonal travel toward an item lost it) and a dead 6px gap belonging to neither element. A close is deferred ~260ms and cancelled on re-entry; callers carry the offset as padding on a hoverable wrapper. A module-level registry closes any sibling the moment another opens, so the delay never leaves two panels up. |
| `hooks/useDebounce.js` | util | Debounces a fast-changing value (used to throttle search-as-you-type). |
| **`services/`** | network | The **only** place HTTP calls live. One function per endpoint. |
| `services/api.js` | network | The shared axios instance; sets the base URL to `{VITE_API_BASE_URL}/api/v1`. A request interceptor attaches the Supabase access token as `Authorization: Bearer …` when there is one. Everything else imports this. |
| `services/supabase.js` | network | ⭐ **The Supabase client (M5), used *only* as a token issuer** — sign-up, password sign-in, magic link, password reset, and session refresh. It never reads or writes application data. Exports `authConfigured`, which is false (and the whole account UI absent) when the env vars are unset. |
| `services/account.js` | network | ⭐ **The account API (M5)**: `/me`, league profiles, favorites, saved views. |
| `services/stats.js` | network | `getLeaderboard(params)` → `/stats/leaderboard`; `getScatter(params)` → `/stats/scatter`; `getCompare(params)` → `/stats/compare`; `getDraftBoard(params)` → `/stats/draft-board`; `getSos(params)` → `/stats/sos`; `getTrending(params)` → `/stats/trending`; `getWeeklyFinishes(params)` → `/stats/weekly-finishes`; `getRankRace(params)` → `/stats/rank-race`; `getWeekLeaders(params)` → `/stats/week-leaders`. |
| `services/explore.js` | network | The Explore API: `getPassers`, `getNetwork`, `getTargetBoard`, `getPlayerTargets`, `getTeamTargets`, `getPlayerRuns`, `getQueryFields`, `runQuery`. |
| `services/draft.js` | network | ⭐ **The draft API (M9)**: `/draft/sources`, `/draft/rankings`, `/draft/mock-grade` (all public), plus `/me/ranking-boards` CRUD, the CSV import, and `/me/mock-drafts`. |
| `services/insight.js` | network | `getIntelligence(params)` → `/stats/intelligence`; `getPlayerIntelligence(id, params)` → `/players/{id}/intelligence`. |
| `services/players.js` | network | Player profile, game log, search, **target-depth**, the **career** call (M13), and the player page's weekly ranks, by-quarterback, splits, next game, carries, routes and the search index (November 2026). |
| `services/teams.js` | network | Teams list (`getTeams` keeps historical codes for filters; `getActiveTeams` is the 32 playing now), one team's page (M6.2), `getTeamStats` and `getTeamBreakdown`. |
| `services/metrics.js` | network | Fetches the metric registry. |
| `services/seasons.js` | network | Fetches the season list + current season (M6.0). |
| `services/games.js` | network | The schedule endpoints (M10): `getGames`, `getGameWeeks`, `getScoreboard`. | Game pages (October 2026): `getGame`, `getGameRecap`, `getGamePlays`, `getGamePreview`.
| **`constants/`** | config | App-wide constant data (no logic/network). |
| `constants/index.js` | config | Positions, `weekOptions(season)` (17 weeks before 2021, 18 after — M8), Insight timeframes, the metric label/format map (seed for `useMetrics`), and the team-leaderboard + game-log column sets. Seasons are **no longer a literal list** (M6.0): it holds `FIRST_SEASON` plus a calendar-derived `fallbackCurrentSeason()` / `FALLBACK_SEASONS`, used only until `/seasons` answers — components call `useSeasons()`. |
| `constants/boards.js` | config | **The nav.** `SCHEDULE_ITEMS` (Games and Strength of Schedule), `NAV_GROUPS` (Schedule, Leaderboards, and **Players** with `PLAYER_ITEMS`: the Player Dashboard and Player Comparison, November 2026), and `EXPLORE_ITEMS` with `EXPLORE_GROUP` (the five Explore pages with the names and subheadings Nate chose, rendered after Teams). `DRAFT_ITEMS` stays exported but out of the nav, hidden alongside `HIDDEN_SECTIONS` in `App.jsx`. The player boards live in `constants/leaderboards.js`. Insight (its three boards and `INSIGHT_TOOLS`) was removed in November 2026. |
| `constants/playerTabs.js` | config | ⭐ **What each position's tabs show (November 2026)**: the tabs, the banner's stats, the radar's stats, the role label and its rules (`roleLabel`, `ROLE_RULES`), the game chart's stats with their fixed axes and dashed lines (`GAME_STATS`, `GAME_CHART`: WR24, TE12, RB18, QB12 or the position average), the pizza charts' slices and category colours (`PIZZA_STATS`, `PIZZA_CATEGORIES`, mirrored by the tweet kit's `PIZZA_DEF`), the weekly grids' rows (`USAGE_ROWS`, `RANKED_ROWS`) and how the participation feed's route names fold into one tree. |
| `constants/similarity.js` | config | ⭐ **How "most similar" is computed**, in one place so it can be swapped: the stats per position with a weight each (all 1 today) and `closeness` = 100 minus the root-mean-square of the percentile gaps. Nate is writing his own formula; it replaces this file and nothing else. |
| `constants/playerPage.js` | config | **What a position's player page shows** (M13): the ten-stat headline and the player card's tiles and percentile rows (`CARD_TILES`, `CARD_PERCENTILES`, October 2026, which **mirror `tools/tweetkit/src/player.js`**: change both together), keyed by position and read through `forPosition` (WR fallback). Since September 2026 the season grid, career table and game log read the **leaderboard presets** instead: `seasonBoards()` for the season rows, `TABLE_VIEWS` for each table's URL key, default tab, the lead-block stats it leaves out and **the player page's own Fantasy tab** (the position's box score plus YPC, or Y/TGT and Y/REC, where the leaderboard's shows every phase), and `gameValue()` for per-game values. `SIGNED_COLUMNS` is the one list of stats shown with an explicit "+". |
| `constants/boardDisplay.js` | config | **The leaderboard's five Display modes** (November 2026): ids, the menu's names and lines, `DEFAULT_DISPLAY` (shaded, kept out of the URL) and `isShadedDisplay`. |
| `constants/leaderboards.js` | config | ⭐ **The player leaderboards (September 2026).** Also (November 2026) `FILTER_STATS`, the Filter's eight volume stats, and `DEFAULT_FILTERS`, the minimum each position group opens with. `LEADERBOARD_TABS` (the five presets, which are also the nav menu), `CUSTOM_TAB`, `POSITION_GROUPS` (default **RB/WR/TE**, kept out of the URL; All is an explicit `all`), and a **preset per position group per tab**: every stat has one home tab (only targets, carries and attempts repeat, as box score on Fantasy) and **FPPG leads every preset** under an unnamed header. WR/TE is the tight-end layout; RB/WR/TE is curated for flex; All has no Tracking. `groupPool()` merges the single-position presets into what Edit Columns offers and what a custom `cols=` is read against; `customSections()` keeps the user's order and gives neighbouring same-tab columns one header. Also `LEGACY_BOARD_REDIRECTS`. Next Gen's own CPOE, catch rate, intended air yards and air-yard share are deliberately absent. |
| `constants/teamStats.js` | config | ⭐ **The team surfaces' layout.** Short labels, the strip groups and rank-table groups on the team page, the pass depths and run lanes, and `TEAM_BOARD_TABS`: each tab's sections, default sort and whether it is sided. A column is a metric id or `[id, pinned side, header]`. Every stat has one home tab. |
| `constants/scoring.js` | config | League-scoring presets + editable weights, and the (de)serialize helpers that mirror the backend's scoring grammar. **Must stay in sync with `backend/app/scoring.py`.** |
| `constants/league.js` | config | League size + starting-lineup defaults and the (de)serialize helpers that mirror the backend's league grammar. **Must stay in sync with `backend/app/league.py`.** |
| `constants/storage.js` | config | The `localStorage` key for scoring, plus safe read/write helpers. |
| `constants/homeLayout.js` | config | ⭐ **How the home page is arranged (December 2026)**: `sections` (ticker, search, glance, myPlayers, leaders, season, preview, explore, top to bottom) and `glance` (the four leader cards, four across from 1,280px, two from md, one on a phone). Reordering is an edit here; the two `Band`s (Head to Head beside Weekly Finishes, Matchups beside the Shootout Meter) are built in `Home.jsx`. |
| `constants/signals.js` | config | ⚠️ **The hand-picked Command Center selections (M10, extended October 2026)**: `HIGHLIGHTED_VIZ`, `FEATURED_GAMES` (a recap and a preview, by game id), `RECORD_BOOK` (Query Builder searches), `EXPECTED_VS_ACTUAL` (the plot's picks, **not split by side**: which side a player is on is read from his own points over expected, so a pick that crosses par reclassifies itself instead of sitting under a heading that has stopped being true), and the featured head-to-head, all read against `SIGNALS_SEASON`. The selections are **hardcoded on purpose, with a known expiry**: a later pass decides whether they should be driven by the M3 regression indices or by something new. Only the *selection* is fixed; every number the cards show is fetched live in the reader's own scoring, so nothing here goes stale the way a pasted stat line would. |
| `constants/scatters.js` | config | ⭐ **The Scatter page's questions** (September 2026): per position (QB / RB / WR / TE), each an x and y, an optional bubble size and names for its corners. Curated rather than free axes: two metrics picked at random usually make a meaningless cloud. Also each stat's name as the page prints it (`SCATTER_STATS`), the title made of two of them (`scatterTitle`) and every stat a position uses (`scatterStatIds`). The player page and Player Comparison reuse the presets and print the question. ⚠️ **Import-free**: the tweet deck's F10 inlines it. A parked idea, not a rejected one: a trail to where each player was last season. |
| `constants/brand.js` | config | `SITE_URL`, `SITE_HANDLE` and `DATA_CREDIT` as every exported image prints them. One place because the domain is going to change and a downloaded PNG cannot be updated. |
| `constants/compare.js` | config | Player Comparison's examples, the weekly chart's stats, and the `players=id:season` URL grammar; `compareGroup` (which leaderboard preset fits a set of positions) and `compareKind` (which charts they get). |
| `constants/queryBuilder.js` | config | The Query Builder's examples (each a complete search), position, season-type, rookie and Top N options, the 100-row image cap, `parseWhere` / `formatWhere` for the `field:min:max` ranges the API takes, `rangeText`, and `searchTitle` / `searchSubtitle`, which put a search into words for an exported image. |
| `constants/designTokens.js` | config | ⭐ **The token registry behind `/styleguide`** — grouping, labels and control types for every theme variable, plus the contrast pairs worth watching. Includes the M9 **position identity** group (`--position-qb/rb/wr/te`, aliases of four already-validated series hues, plus the two per-theme cell-tint strengths). Deliberately holds **no values**: the studio reads those from the stylesheet, so this file cannot drift out of sync with `index.css`. Adding a token to the theme means adding one entry here. |
| **`utils/`** | util | Pure helpers. |
| `utils/format.js` | util | `formatStat(value, format)` — renders a number as int / N-decimals / percent, with an em-dash for nulls so columns stay aligned. Plus `ordinal` (21 → "21st"), `formatPercentile` (0.92 → "92nd", built on it) and `formatSigned` (explicit `+` on gaps). |
| `utils/percentileScale.js` | util | **The leaderboard's percentile colours** (November 2026): `percentileFill` (a cell tint, stronger toward the ends) and `percentileInk` (small text), both `color-mix` over the `--pctl-*` tokens in `index.css` so a theme switch needs no re-render; `rankPercentile` turns "#12 of 90" into a place on the same scale. |
| `utils/qualifiers.js`, `components/AsIfNumber.jsx` | util / UI | **How the site shows the rate minimums** (November 2026). `belowMinimum(row)`, `isAsIf(row, metric)` (from the API's `as_if`), `asIfNote(row, name, position)` (the line under a card: "Below the minimum: 65 of 96 routes (12 per team game). Open bubbles show where Palmer would rank among qualified receivers."), `rulesFor(positions)` for the Qualified chip. `AsIfNumber` is a small percentile or rank in a dashed pill. The open bubble itself is `PercentileBar open` (`cardParts.jsx`), the radar's dashed point (`page/Radar.jsx`), `asIfRing` on a leaderboard cell and `BelowMinTag` beside a name (`StatTable.jsx`). |
| `utils/teamStats.js` | util | `formatTeamStat` (the API's format codes), the rank colours (`rankInk`, `rankText`, `rankFill`, `rankSolid`, `rankStroke`: neutral at the median, green toward 1st, red toward last, so nothing needs a stat's direction), `teamsByDivision`, `divisionPlace` and `recordText`. |
| `utils/vegas.js` | util | `offensesFrom(games)`: one row per offense from a week's fixtures, ranked by implied total, unpriced games last ("no line" is not "a low total"). Used by the home page's Environments card (the Vegas board it was shared with was removed in November 2026). |
| `utils/availability.js` | util | ⭐ **Reading a metric's season window in the UI (M8).** `isMetricAvailable`, `describeAvailability` ("1999–2002, 2009–present"), and `firstAvailableColumn` — the sort fallback, because ranking by a stat the season has no data for orders the table arbitrarily. The windows come from the registry, never from constants here. |
| `utils/qualify.js` | util | **Minimum-games floors scaled to the season so far.** `weeksPlayed(season, scoreboard.last)` and `scaledMinGames(threshold, weeks, outOf)`. A floor is written for a full season (or a full window) and scaled proportionally — the client twin of `qualify_games` in `app/percentiles.py` — or the home page's opportunity and quarterback cards and the scatter builder sit empty for the first month of a season. Used by `Home` and `ScatterView`, both of which wait for the scoreboard rather than querying twice. |
| `utils/statLine.js` | util | `statLine(position, row)`: one game's line as a sentence fragment ("25/34, 308 yds, 4 TD", "23 car, 111 yds, 2 TD, 2 rec"), the position's own phase first and a second phase only when it mattered. Used by the home page's leaders rail and game of the week. |
| `utils/draftBots.js` | util | ⭐ **The mock-draft engine (M9)** — snake order, roster targets, the bot pick, and the lineup-slot assignment the roster panel and the position filters both read (`lineupSlots` / `assignToSlots`, mirroring `lineup_slots()` in `app/mock_draft.py`). Slots are filled in **draft order** here and by **expected points** in the grade, deliberately: this panel answers "what am I missing", and a lineup that rearranges itself every pick cannot. **Bots have no ADP** (no free source publishes one), so reach and fall are drawn from the consensus's *own disagreement*: a player two boards place 3rd and 14th moves a lot in the room, one they all place 2nd barely moves. Plus positional need against the league's starting lineup, a light positional-run effect, and the user's randomness dial. Pure functions, so the room can call them from an effect. |
| `utils/csv.js` | util | CSV export (M4): `toCsv` (with quote escaping), `buildBoardExport` (rows/columns for any ranked board), `downloadCsv`, `slugify`. |
| `utils/swarm.js` | util | ⭐ **The player swarm's geometry (November 2026)**: the packing, the percentile curve behind the gradient, labels, percentile marks, watermark placement and the team paint. ⚠️ **Import-free on purpose**: `tools/tweetkit/build.py` inlines it (and `constants/swarms.js`) for the deck's F9, and fails if an import appears. |
| `utils/scatter.js` | util | ⭐ **The Scatter page's geometry (December 2026)**, the two-stat twin of `swarm.js` and built on its scales and percentile curve. A dot is exactly where its numbers put it; tied players share the point out, a highlighted face that would cover another moves with a line back to its spot. Places the names, the corner captions and the two watermarks: a crop that removes one also cuts off the highest player or the one furthest right, or an axis. `outliers` picks the players furthest from the medians (or the diagonal). ⚠️ **Imports only from `./swarm.js`**: the tweet deck's F10 inlines it after `swarm.js` (`tools/tweetkit/build.py`). |
| `utils/headshot.js` | util | `sizedHeadshot(url, width)`: an NFL headshot at the size it is drawn (the CDN resizes on request). Used by the image export and `usePlayerField`. |
| `utils/explore.js` | util | Pure helpers for the Explore charts: the depth buckets and their colours, sides, names, EPA and percentile colours, axis ticks, medians, and the air-yard densities and histograms behind the heatmaps and curves. |
| `utils/exportImage.js` | util | ⭐ **Chart export (September 2026).** Renders a chart offscreen in the theme asked for, copies every element's computed paint onto a clone and restores the theme in one synchronous block (so the page never paints in the other theme), swaps headshots and logos for data URIs (both CDNs allow cross-origin reads, so the canvas stays clean), and draws it into a branded frame: title, subtitle, the 2L mark, a faint mark inside the plot, and a footer with the wordmark, `SITE_URL`, `SITE_HANDLE` and the data credit. Fit (at most 1.8x, or `fitScale`), Wide 16:9 or Square, dark or light. Images are shrunk before inlining (NFL headshots are requested resized from the CDN, then capped at 256px on the short side), and a frame too big for iOS Safari's 16.7 MP canvas is drawn at a lower scale. Returns the PNG as a blob for Copy image. |
| `utils/color.js` | util | Colour maths for the token studio: parse hex/`rgba()` into channels + alpha, format back the way `index.css` authors it, alpha-composite a layer stack, and score WCAG contrast. Used only by `/styleguide` — components consume tokens, they never reason about what one resolves to. |

---

## 5. `backend/` — the FastAPI API

**Stack:** FastAPI (web framework) + SQLAlchemy (ORM / database access) + Alembic
(database migrations) + Pydantic (data validation & response shapes). Python **3.12**.
Served by **uvicorn** on **port 8000**. All endpoints are prefixed `/api/v1`. Interactive
API docs are auto-generated at **`http://localhost:8000/docs`**.

### Backend root files

| File | Controls |
| --- | --- |
| `requirements.txt` | Python dependencies for the backend, tests included (`pytest`, `pytest-asyncio`, `httpx`) — one venv, so a test suite nobody has installed is a test suite nobody runs. **numpy** since September 2026, for the Query Builder's in-memory frame. |
| `pytest.ini` | Test configuration: `testpaths = tests`, and `pythonpath = .` so tests import the app the same way the app imports itself. |
| `alembic.ini` | Alembic (migrations) configuration. |
| `.env` | Local secrets: `DATABASE_URL`, `ENVIRONMENT`, `CORS_ORIGINS`, and optionally `SUPABASE_URL` / `SUPABASE_JWT_SECRET`. Git-ignored. |
| `.venv/` | The backend's private Python environment (git-ignored). |

### `backend/app/` — the application

| Path | What it does |
| --- | --- |
| `main.py` | **App entry point.** Creates the FastAPI app, configures CORS (which frontend origins may call it), and wires up all the routers under `/api/v1`. |
| `config.py` | Loads settings from environment variables / `.env` (database URL, environment, allowed CORS origins, **Supabase auth**) via Pydantic. In **development** it also allows any `localhost` port, so a dev server on an auto-assigned port isn't blocked by CORS. `auth_enabled` is false until `SUPABASE_URL` is set, which is what lets the whole public API run on a fresh checkout with no Supabase project. |
| `database.py` | Creates the SQLAlchemy engine + session factory, and the `get_db()` dependency every endpoint uses to get a database session. ⚠️ **The pool is bounded** (3 + 2 overflow, not SQLAlchemy's 5 + 10): fifteen connections from one instance is a large share of a free-tier session-mode pooler, and it starved a migration during a build. |
| `cache.py` | ⭐ **The engine cache.** Added after the Insight engine exhausted Supabase's Disk IO budget (September 2026): nothing the engine computes is stored, so every board, player page and draft page rebuilt the same pools from a table that does not fit in the free instance's memory. `VersionedCache` is a bounded in-process LRU keyed on the arguments **and a data version**: the insert/update/delete counters Postgres keeps for `player_stats`, `players`, `teams` and `games`, so any write (the pipeline, a migration, a hand-loaded routes file) forces a miss. No TTL to tune (a one-hour backstop only) and no ingest-side hook. Used by `intelligence.py` (week bounds, career totals, scored windows), `seasons.py` and `sos.py`. Requests missing the same entry at once **share one computation** (October 2026): the first computes, the rest wait for its value or its error, which cut a cold home-page visit from 503 MB of database pages to 319 MB (measured locally); a request never waits on its own computation, and one waiting past `WAIT_SECONDS` computes alone. Also holds **`cached_response`**, a decorator that caches a whole endpoint's encoded JSON body keyed on its query string plus the data version, used by `/stats/leaderboard`, `/stats/scatter`, `/stats/compare` and `/stats/sos` (and the Explore endpoints); it stores bytes, so a hit cannot be modified by the request that reads it, and an error is never stored. ⚠️ Only for results with no user data in them, cached values are shared (callers that modify one copy it first), and it is **off under `ENVIRONMENT=test`**, because a rolled-back test transaction never moves the counters. `DATA_TABLES` includes the Explore tables (`play_targets`, `player_run_lanes`), so a play-level write invalidates like any other. |
| `auth.py` | ⭐ **Supabase JWT verification (M5)** — the only place a token becomes an identity. Supports both **asymmetric** signing (public keys from the project's JWKS, the current Supabase default) and **legacy HS256**, chosen by the token header's `alg`, so a project can migrate without a code change. Checks signature, expiry, issuer, and audience, then **provisions the local `users` row just-in-time** — no webhook, no second source of truth. Deliberately knows **nothing about how the user signed in**: swapping Google OAuth for email auth changed one line here (a `display_name` fallback to the email's local part, since email sign-ups may carry no name). Exports `get_current_user` (401s) and `get_optional_user` (returns `None`). |
| `scoring.py` | ⭐ **The scoring-aware fantasy engine (architecture "spine A").** Turns a league-scoring string like `"ppr:pass_td=6,te_rec=1.5"` into a `ScoringConfig`, and computes fantasy points from raw stat components — both as a SQL expression (for sorting/ranking in the DB) and in Python (for display). Fantasy points are **computed live, never stored per-scoring.** |
| `league.py` | ⭐ **League context (M3).** Turns a league string like `"10:rb=2,flex=2"` into a `LeagueConfig` (teams + starting lineup) and derives the **replacement rank per position** — flex slots shared across RB/WR/TE in proportion to the lineup's flex-eligible starters, superflex credited to QB. The second per-request config alongside scoring; it's what makes *value* league-aware. |
| `metrics.py` | ⭐ **The metric registry (architecture "spine B").** One canonical definition per metric (id, label, short label, description, format, category, how it aggregates, which positions it applies to). The single source of truth for metric metadata — the leaderboard reads aggregation behavior from here, and the frontend fetches it via `/metrics`. **Adding a stat starts here.** Composite availability is stamped by `finalize_availability()` rather than at import time: resolving a composite's window needs the formula grammar in `custom_metrics.py`, which needs this module's registry, so **whichever of the two is imported second finishes the job**. Before M9 that cycle meant `import app.custom_metrics` (or anything reaching it first) raised outright, and the app only worked because `main.py` happened to import this module first — an ordering nothing stated and nothing enforced. |
| `aggregation.py` | The **shared season/window aggregation layer**: `avg_expr()` is the one place that decides whether an `avg` metric is a flat mean or a **volume-weighted** one (a stored per-game rate averaged flat lets a five-attempt game count as much as a forty-five-attempt one — see `MetricDef.weight_by`); which registry metrics are summed vs averaged vs per-game derived, and `finalize_row()`, which fills in the scoring-aware, expected-points, and composite/custom columns. Also `metric_expr()` — **the one place that maps any metric id to a SQL expression**, so the leaderboard's ORDER BY and the scatter's SELECT can never disagree about what a metric means. Used by the leaderboard, the intelligence engine, and both Explore endpoints. |
| `custom_metrics.py` | ⭐ **The custom-metric engine (M4)** — the third per-request config, after scoring and league. Parses `custom=name=formula[;…]` into a weighted sum over an optional divisor. Deliberately **structured, not free-form**: every term is a registry id, so there is no expression parser and no `eval`. Also holds `BUILTIN_COMPOSITES`, the registry's `composite` metrics parsed at import time — so a built-in and a user's metric run through one evaluator. See [`docs/design/M4-exploration-viz.md`](docs/design/M4-exploration-viz.md). |
| `availability.py` | ⭐ **Which seasons a metric has data in (M8).** The UI half of the pipeline module of the same name — ⚠️ **change both together.** The pipeline's copy decides what gets *stored*; this one decides what the UI *offers*, and it reaches the frontend on every `MetricDef`. Composite and per-game metrics **derive** their window by intersecting their inputs, so a new composite can never claim a season its own inputs lack. `tests/test_availability.py` fails if the two drift. |
| `team_stats.py` | ⭐ **The team metric registry and engine (September 2026).** `METRICS` (about 86 `TeamMetric`s: format, better direction per side, first season) computed from `team_game_stats` sums over any week window; `team_board()` ranks all 32 teams on both sides (competition ranking, 1 = best, or 1 = most for a tendency) with league means; `team_breakdown()` is one team's trend (game, to date, league to date, league middle half), pass depth, run lanes and groups, personnel and staff. Personnel comes from `team_personnel` by game, or for the season in progress from `team_personnel_season`, used only when the window holds every game it counts; both responses carry `personnel_through_week`. Fantasy points scored and allowed by position go through `points_expr`, so they follow the request's scoring. Loads are cached per data version. |
| `player_page.py` | ⭐ **The tabbed player page's query-time data (November 2026).** What no other endpoint answers: `weekly_ranks` (each game's stats ranked among everyone at the position that week, direction-corrected), `starting_quarterbacks` and `by_quarterback` (a receiver's games by the quarterback with the most attempts, as sums), `game_splits` (points per game home and away, favoured, by implied total, indoors, in the division, with each quarterback), `situation_splits` (every target, carry or dropback by down, score, field position and FTN's play type and formation, priced per play; 2025 on), `next_game` / `defense_allows` (the next fixture's header from `game_pages.game_header`, this week's consensus, and what that defense allowed to the position each game with the offense's most-used players at it), `search_index`, `week_leaders`, `carry_histogram` (every designed run by yards gained, his and every back's) and `route_tree`. Nothing stored; the router caches whole responses. |
| `explore.py` | ⭐ **The Explore tab's play-level views (September 2026).** Aggregates `play_targets` and `player_run_lanes` on the way out for any season, weeks and situation (`Window`): `passer_list`, `passing_network` (receivers by volume, depth, side and zone, the passer's box score, teammates for a side-by-side), `target_board` (every receiver's tally and one-yard air-yard histogram, cached), `target_detail` (one player's or team's targets), `league_average` (the pooled average target for a position or the league: zone and depth shares, heat per side, EPA by depth, cached), `run_lanes` and `league_run_average`. |
| `game_pages.py` | ⭐ **The game pages (October 2026).** `game_header` (both teams, the score by quarter rebuilt from `game_plays` with every regulation quarter shown, records through the game, rest days, who covered, the no-vig win chance), `game_recap` (win probability series and swings, scoring plays with their tries, drives, lead changes, EPA by quarter, the team box from `team_game_stats`, that week's team ranks, and every player's line **priced in the request's scoring** with his finish that week, from the same `points_expr` the game log ranks with), `game_play_list`, and `game_preview` (form against the spread read from each team's own side, the week's implied-total ranks, every meeting since 2009 with its top scorers, each roster's season week by week, this week's consensus rank from `player_rankings`, the injury report, points allowed by position via `sos.points_allowed`, and the team board's tape and tendencies). Also `short_play` / `scoring_text`, which turn play-by-play's text into chart labels. A game before `FIRST_GAME_PAGE_SEASON` raises `GameNotFound` (a 404). |
| `query_builder.py` | ⭐ **The Query Builder (September 2026).** Searches every player-game since 2009 from an **in-memory numpy copy** of `player_stats` (~98,000 rows, ~24 MB, streamed in chunks and loaded once per data version) rather than from Postgres, because every range change is a request and every filter card draws a histogram: answered from the table, each would read all of it, the Disk IO pattern `cache.py` exists for. `FIELDS` is the searchable stats (labels from the registry where it has them). Seasons aggregate as the leaderboards do (sums, flat means for shares, ratios of sums for rates, CPOE weighted by attempts). `last_week` (October 2026) cuts every season at the same week, so a seasons search compares the first N weeks of every year (the home page Record Book). A table shows the filtered stats, then `DEFAULT_COLUMNS` for the grain or the request's `columns` (October 2026). Fantasy points are the scoring engine's formula vectorised (`score_frame`), and the weekly finish is the game log's `RANK()` over the same pool, both pinned against the originals in `tests/test_explore.py`. |
| `seasons.py` | ⭐ **Which seasons exist, and which is current (M6.0).** "Current" = the newest season *with stats*, not the newest on the schedule — those differ for most of the year, and defaulting to the latter opens a board on an empty table. Shared by `/seasons` and the draft board. Also holds the **week** clock: `newest_played_week` (the newest week *mostly* final) and `next_unplayed_week` (the first week after it with a game to play), shared by the home scoreboard and the Vegas board's default week. ⚠️ And `week_bounds()` — the first and last week of a season *with stat lines*, which three surfaces used to ask separately and which is the most expensive cheap-looking query in the app: given accurate statistics Postgres walks the `week` index from both ends and discards other seasons, ~110 MB of random reads for a season in week 1. Cached per data version, and indexed for the cold read (migration `1dbc965aa956`) — a cache alone would leave the trap live for the first request after every write. |
| `vegas.py` | ⭐ **The Vegas board (M6.4).** Splits each game's spread and total into **implied team totals** — the points the market expects an offense to score, and the sharpest forward-looking read on how many fantasy points will exist. No odds API and no new columns: the lines arrive in the M6.0 schedule ingest, and implied totals are derived rather than stored. Handles *unpriced* as a first-class state — the market prices a few weeks out, so most of a season carries no line in August, and a null must never sort as a low total. Opens on the scoreboard's "next" week (`app/seasons.py`), so a Monday shows the coming week's lines rather than Monday night's one. |
| `sos.py` | ⭐ **Strength of schedule (M6.3).** Fantasy points allowed per game by each defense to each position, **computed through the scoring engine on every request** — a TE-premium league has a different hardest schedule for tight ends, so a stored rating would need a row per scoring context. Difficulty is a **0–100 percentile, higher is harder**, deliberately not a rank ("the number one defense against receivers" and "the number one schedule" point opposite ways). States its **basis** on every response: last season until four weeks of the current one exist, then the current one, never a blend. Byes are skipped, not averaged in as easy weeks. |
| `trending.py` | ⭐ **Trending usage (M10).** Ranks a **change** rather than a season: the last few weeks of usage against the pace set before them, which is the question a season total cannot answer. **The relevance floors are the feature, not a filter** — ranked on the raw snap-share swing the board's top was backup tight ends going from nothing to garbage time, because the largest relative moves in the league belong to players nobody can start. So a riser must clear a fantasy floor *in the recent window* and the move must appear in **opportunity share**, not only snaps (snaps rise in a blowout; carries and targets rise when a coach changes his mind). The falling side takes the mirror floor: the player must have mattered *before*. QB is deliberately out of scope — a starter plays every snap, so the signal does not exist for the position. |
| `rank_race.py` | **The rank race (November 2026)**, for the home page's Rank Race card and the tweet kit's C16: a position's top `limit` in season points with each one's rank after every week. A week's rank counts **everyone at the position who had played by then**, never only the leaders drawn, so "WR87 in Week 3" is real; no rank before a first game (`None`), a missed week keeps the total and lets others pass; ties share a rank. Reads the Query Builder's frame and scoring like `weekly_finishes.py`, so it costs no `player_stats` reads. |
| `touchdowns.py` | **Every offensive touchdown (November 2026)**, for the Every Touchdown viz and the tweet kit's A13, C14 and E5: one row per pass or rushing touchdown from `game_plays` (so 2025 on, like the game pages) with the yard line the play started on, the scorer and passer, a pass's air yards, YAC and side (`play_targets`), and a run's gap read from play-by-play's text. Return touchdowns are left out. Filters by weeks, team and game. |
| `weekly_finishes.py` | **Weekly finishes (October 2026)**, the home page grid: a position's (or `FLEX`, RB/WR/TE pooled, each still ranked at his own position) top scorers by total points (`sort=total`, or `ppg`) with their finish every week. Reads the Query Builder's in-memory frame and cached scoring (`get_frame`, `get_scored`), so the finish is the game log's `RANK()` and a request reads no `player_stats` pages; the one query is the season's schedule, for byes. ⚠️ **A bye comes from the schedule, never from a missing line**: a week with no line is a bye only if the team the player was on that week had no game (a traded player's byes follow him), still to come if that game has no score (Monday night on a Monday), and a missed game otherwise. Returns ranks, not tiers: tiers depend on the league's lineup, which the client owns. |
| `rankings.py` | ⭐ **Ranking boards (M9).** Carries `BOX_SCORE_COLUMNS` — last season's counting stats on every board row, ungated by `qualified` because a total is a fact a small sample cannot distort the way a per-game rate can. They cost nothing: the season aggregate behind the valuation columns already computes them. The source registry, the blend, and one board's rows. The registry is **fail-closed and that is the security property**: only sources marked `public` can be named in a request or returned by name, so a paywalled board dropped into the pipeline can leave the server *only* as one un-named input to an average. Private, unknown, another user's board and never-existed all produce the same 404. The blend **densely re-ranks each source before averaging** (raw ECR against a 1–200 list would let the wider scale decide) and imputes a player a board omits at that board's depth + 1 — which is also what lets boards of different depths blend without truncating to the shallowest. |
| `ranking_import.py` | ⭐ **Reading an uploaded board (M9).** Strict CSV — no column sniffing, because a guessed column produces a board subtly *not* the one someone uploaded. Names are matched, never guessed: name → position → team → who played most recently, and anything still ambiguous comes back to the user with its rank rather than being resolved by coin toss. (`players` holds four Mike Williamses at receiver.) |
| `mock_draft.py` | ⭐ **Grading a mock (M9).** The draft itself runs in the browser; this values the rosters it produced. Two measures, deliberately not one: the lineup is filled by expected **points** (who to start) and scored by expected **VORP** (who won the draft). Graded on *expected* rather than actual for the M6.1 reason — otherwise the grade rewards whoever drafted the most touchdown luck. An unvaluable pick scores zero rather than being imputed to replacement level, and each team's count of those travels with its score. |
| `draft_board.py` | ⭐ **The Draft Value Board engine (M6.1).** Joins a consensus snapshot to our expected-VORP valuation and computes the gap. Two rules carry the whole feature: **both ranks are counted over the same players** (ranking the market over everyone and ourselves over the subset who played inflates every gap — the first build showed a +301 "value" on a deep tight end), and the board **stops at draftable depth** (`teams x starters x 2`), past which the consensus is listing camp bodies. Also picks the consensus variant from the league config, so a superflex league gets superflex ranks unasked. |
| `intelligence.py` | ⭐ **The fantasy-intelligence engine (M3).** VORP, Fantasy Opportunity Rating, Positive-Regression (buy-low) Index, and Sell-High Index — built from percentile ranks within each position pool, plus career-baseline efficiency and usage trend. Also computes **expected VORP** (M6.1) — the same replacement-level maths run on expected points instead of actual, so it values opportunity rather than the finish it produced — and resolves trailing windows and produces the per-input `breakdown()` the player page renders. All weights and thresholds are constants at the top of the file; see [`docs/design/M3-fantasy-intelligence.md`](docs/design/M3-fantasy-intelligence.md). Scored windows, week bounds and **career totals** are cached per data version (`cache.py`). The career baseline sums raw scoring components once and prices them per request with `compute_points`, so one read of every earlier season serves every league's scoring. |
| **`models/`** | **SQLAlchemy ORM models** — Python classes mapped to database tables. |
| `models/base.py` | The shared `Base` class all models inherit from. |
| `models/team.py` | `teams` table (name, abbreviation, conference, division, logo, `color`). | Plus `color2` (October 2026), the second team colour the game pages draw one team in when both share a primary.
| `models/team_game_stats.py` | ⭐ `team_game_stats` (September 2026): **sums, never rates**, one row per team, game and side (`o` = the team's own plays, `d` = opponents' plays against it). Plays, EPA, successes, drives and their outcomes, down conversions, snaps, penalties, FTN charting counts, coverage, plus pass-depth and run-lane buckets as columns. Every rate on the team surfaces is `Σnumerator / Σdenominator` over the selected weeks. |
| `models/team_extras.py` | `team_personnel` (plays, dropbacks, EPA, successes and yards per offensive personnel grouping per game, from participation, 2016+) `team_personnel_season` (the season in progress, hand-supplied as season-to-date usage share, EPA per play and success rate per grouping, with the week it runs through) and `team_staff` (head coach and coordinators per team and season, each a list of `[name, note]`). |
| `models/player.py` | `players` table (name, position, team, headshot, …) plus the **roster-bio columns** (M6.0): birth date, height/weight, college, draft year/round/pick/team, rookie season, experience. `draft_team` is a bare abbreviation rather than a FK — it can name a franchise that no longer exists under that code (OAK, SD, STL). |
| `models/game.py` | `games` table (season, week, home/away teams, scores, date) plus the **betting-market columns** (M6.0): spread, total, moneylines, over/under odds, and roof/surface/division context. They arrive in the same `load_schedules` feed and are populated for *upcoming* games too, which is why the Vegas board needs no odds API. Implied team totals are derived at query time, never stored. M10 adds **`kickoff_time`** — a naive `TIME` that always means **Eastern**, the timezone nflverse publishes and every scoreboard in the sport quotes. The weekday is *not* stored: it is a pure function of `game_date`, and a second representation is a second way to be wrong. | Plus `stadium` (October 2026).
| `models/player_stats.py` | ⭐ `player_stats` table — **one row per player per game**, with ~50 stat columns (general, advanced, fantasy). The heart of the data. Season-level derived metrics (e.g. PPG) are deliberately **not** columns — they're computed in the API. |
| `models/player_target_depth.py` | `player_target_depth` table (M4) — targets and production at the grain **(player, game, depth bucket, direction)**. Exists because `air_yards` is stored as a per-game total and a total can't be un-summed into buckets. Direction is stored even though the shipped chart sums it away, so the directional grid needs no second migration. |
| `models/plays.py` | ⭐ **`play_targets` and `player_run_lanes` (September 2026)**, plus **`play_routes`** (the route the targeted receiver ran, participation 2016 on, a season behind) and **`play_charting`** (FTN's play action, screen, RPO, motion, no huddle, quarterback alignment and backfield count, 2025 on), November 2026. One row per targeted pass (passer, receiver, air yards, side, result, yards, EPA, down, field position) and one per player, game and run lane (designed carries, yards, successes, and how each ended: stuffed, 1-3, 4-9, 10+). `passer_id` and `receiver_id` carry no foreign key: a target to a fullback or a two-way player is still one of the quarterback's targets. |
| `models/game_detail.py` | ⭐ **`game_plays`, `game_drives` and `injury_reports` (October 2026)**, for the game pages, 2025 on (`FIRST_GAME_PAGE_SEASON`, mirrored in `pipeline/seasons.py` and `constants/index.js`). A play carries the running score after it and nflfastR's **spread-adjusted** home win probability before and after; a drive stores its yard lines from the offense's own goal line so every drive runs one direction. All three are **replaced, never upserted** (a stat correction renumbers plays; a player off an injury report stops appearing rather than turning healthy). `injury_reports.player_id` has no foreign key: the report names linemen and defenders. |
| `models/depth_chart.py` | `depth_chart_entries` table (M6.2) — where each skill-position player currently sits on their team's chart. **Current state, not history**: the feed publishes ~150 snapshots a season and this keeps one row per player from the newest, which is reversible because nflverse retains them all. The consequence lives in the pipeline — see `ingest_depth_charts.py`. |
| `models/player_ranking.py` | `player_rankings` table (M6.1) — one player's consensus rank from one source on one day. **Rankings, not projections**: the feed publishes ECR and its dispersion, never projected points, which is why the roadmap's `projections` table stays unbuilt. `scraped_at` is in the key because the upstream file is a snapshot overwritten in place — history accrues only from our first ingest and is not backfillable. |
| `models/draft.py` | ⭐ **The four draft tables (M9)** — `ranking_boards` + `ranking_board_entries` (a user's own board, uploaded or built), `mock_drafts` + `mock_draft_picks` (finished mocks). All user-owned, all **RLS-locked in their migration**. A *global* ranking source is deliberately not here: FantasyPros and the dropped expert boards live in `player_rankings`, which was multi-source from day one. A mock's grade is stored **as it was given** rather than recomputed on read — replacement level moves as data lands, and a history that silently re-grades itself is not a history. |
| `models/account.py` | ⭐ **The four account tables (M5)** — `users` (a thin mirror of the Supabase Auth subject, so the rest have a real FK), `league_profiles`, `favorites`, `saved_views`. Everything cascades from `users`, which is what makes account deletion a five-line handler. A **partial unique index** enforces at most one active profile per user in the database, not just in application logic. |
| `models/__init__.py` | Imports all models so Alembic and the app can see them. |
| **`schemas/`** | **Pydantic schemas** — define the *shape of JSON* going in/out of the API (separate from the DB models). |
| `schemas/player.py` | Player response shapes: the lean `PlayerOut` for search/list, and `PlayerDetailOut` for the profile — which adds the M6 bio columns plus a **computed `age`** (derived from `birth_date`, since a stored age is wrong the day after it is written). Split so search results don't carry a college and a draft slot per row. |
| `schemas/stats.py` | Stat-line (game log) response shape. Carries every stored column a leaderboard tab can show (first downs, sacks, PFR charting, Next Gen, the first-down expected components), so the player page's game log can show any tab one game at a time. |
| `schemas/team.py` | Team response shape (now with `logo_url` and `color`). |
| `schemas/game.py` | ⭐ **Game response shapes (M10).** `GameOut` carries the fixture, the result once it exists, and the market's view — including a resolved `favorite` / `favorite_spread`, so no client has to remember that a positive `spread_line` favours the *home* team. `ScoreboardOut` is the two-week home window, and each half names its own season because from January to September they straddle two. `ScoreboardWindow.records` maps team abbreviation to a **formatted** record ("2-0", "1-1-1") — a map rather than two fields on every game, because a record is a fact about the season and not about the fixture, and the tie is formatted once here rather than by every surface that shows one. |
| `schemas/common.py` | Shared pieces — e.g. the paginated-list envelope `{ data, total, page, … }`. |
| `schemas/account.py` | ⭐ **Account request/response shapes (M5)**, and where their validation lives. Profile specs are checked by parsing them through `scoring.py` / `league.py` — a profile that saves is a profile that will render. Saved-view paths are held to a **safety envelope** (single-slash, same-origin, known section, no scheme, no `..`); the 19-board catalog check stays on the frontend, which already owns the registry. ⚠️ `SAVED_VIEW_SECTIONS` must follow the site's sections: the September 2026 moves to `/leaderboards`, `/teams`, `/schedule` and `/players` were not added until November 2026, so every signed-in Save view on a leaderboard was refused in between. |
| `schemas/draft.py` | ⭐ **Draft request/response shapes (M9).** A board's entries carry **no rank field** — position in the list is the rank, so the ordering the editor holds is the only source of truth. A CSV arrives as a JSON string rather than multipart: a ranking board is a few tens of kilobytes, and multipart would mean a new dependency in a deployed service to carry less data than most of our responses. |
| **`routers/`** | **The API endpoints**, grouped by resource. Each file is a set of related routes. |
| `routers/health.py` | `GET /health` — confirms the API and DB are alive (used by Render's health check). Also **`GET /health/auth`**, which reports whether token verification is correctly wired: the expected issuer, the JWKS URL, and whether that document is actually fetchable. It exists because an unreachable JWKS, a wrong issuer, and a genuinely forged token all surface to a client as the same 401 — correct for security, useless for diagnosis. Everything it returns is already public (derivable from the anon key in the frontend bundle); the HS256 secret is reported only as a boolean. |
| `routers/players.py` | `GET /players` (search/list, plus **`player_ids`**, M10, resolve a known list of players in one request rather than one call each; the leaderboard is the wrong endpoint for that, since it aggregates stat lines and a player with none in the window vanishes), `/players/{id}` (profile, carries the M6 bio columns, a computed age, and the current **depth-chart slot** with its date), `/players/{id}/stats` (game log, each line also carries its **weekly finish** among the position, `position_rank` / `pool_size`, from one `RANK()` window query in the request's scoring; M13), `/players/{id}/career` (**M13**, season by season with each season's position finish, scoring-aware; see `app/career.py`), `/players/{id}/intelligence` (M3 scores + breakdown), `/players/{id}/target-depth` (M4 depth buckets). **November 2026, the tabbed player page:** `/players/index` (the dashboard's search index, declared before `/{id}`), `/players/{id}/weekly-ranks`, `/by-quarterback`, `/splits`, `/next-game`, `/carries` and `/routes`, all through `cached_response`; `/career` gains `percentiles=`, `lines=` and `line_rank=`; the game log gains a quarterback's per-game `pass_adot` from `play_targets`. |
| `routers/teams.py` | `GET /teams` (list), `/teams/leaderboard` (ranked team offense), `/teams/{id}/stats` (one team's season totals), and ⭐ **`/teams/{id}`** (M6.2 — the team page: record, fixtures with their betting lines and implied totals, and the current depth chart with each player's production **in the requested scoring**). The schedule is flattened to the team's own point of view, which means flipping the stored spread for away games — it is recorded home-team-first. Also carries the team's **strength of schedule** per position (M6.3). **`GET /teams/stats`** (every team metric, both sides, ranked, for a season and week window, in the request's scoring) and **`GET /teams/{id}/breakdown`** (trend, pass depth, run lanes, personnel, staff) serve the September 2026 team pages and boards; `GET /teams?active=true` lists only the 32 on the newest schedule. |
| `routers/stats.py` | ⭐ (November 2026: `GET /stats/week-leaders`, the week just played's top scorers at each position for the Player Dashboard.) `GET /stats/leaderboard`, the filterable player leaderboard. Two modes: **season aggregate** (one row per player) and **single week** (raw game lines). Uses the scoring engine + metric registry. The most important endpoint. Also `GET /stats/intelligence` (M3), the Insight board; it computes the whole position pool first (scores are relative), then sorts and paginates in Python. Plus the two M4 Explore endpoints: **`/stats/scatter`** (any two metrics, season or per-player-week, `rank_by` before capping, `position=FLEX`; routes through the intelligence engine only when an axis needs it) and **`/stats/compare`** (≤5 players, metrics intersected across their positions, plus percentiles and weekly series; `weeks=` narrows all three to an explicit set). Note the *endpoints* stay general: the **UI** is what's curated (`constants/scatters.js`), so a new chart needs no backend change. Plus **`/stats/draft-board`** (M6.1): consensus rank against our expected-VORP rank, and the gap; see `app/draft_board.py`. And **`/stats/sos`** (M6.3): every team's fixtures rated for one position over a window (full / rest of season / next 4 / fantasy playoffs), and **`/stats/vegas`** (M6.4), one week as either a ranked list of players or a slate of games. Plus **`/stats/trending`** (M10), who is gaining or losing work over a trailing window; see `app/trending.py`. And **`/stats/weekly-finishes`** (October 2026), a position's top scorers with their finish every week, for the home page grid; see `app/weekly_finishes.py`. And **`/stats/rank-race`** (November 2026), a position's leaders and their rank after every week, for the home page's Rank Race and the tweet kit; see `app/rank_race.py`. `/stats/intelligence` also takes **`ranks=`** (M13): a positional rank per requested metric, built into the same index as `percentiles=` so a rank and a percentile for one metric share a pool, with **`rank_pools`** (November 2026) saying how many players each rank is out of. And **`where=metric:min:max,...`** (November 2026, the Query Builder's grammar, `_parse_where`): stat filters applied after scoring and before paging, on output only, so a filter never moves a percentile; an unknown metric or a backwards range is a 400. The leaderboard, scatter, comparison, strength-of-schedule and weekly-finishes responses are cached whole, per query string and data version (`cached_response` in `cache.py`). |
| `routers/explore.py` | ⭐ **The Explore endpoints (September 2026)**: `GET /explore/passers`, `/explore/network`, `/explore/targets` (the board plus position averages), `/explore/players/{id}/targets` (`role=receiver|passer`), `/explore/teams/{id}/targets`, `/explore/players/{id}/runs`, `/explore/touchdowns` (November 2026: every offensive touchdown, by weeks, team or game; `app/touchdowns.py`), `/explore/query` and `/explore/query/fields`. Everything but the Query Builder is served through `cached_response`, since a passing network is the same for everyone who asks. |
| `routers/draft.py` | ⭐ **The draft endpoints (M9)**, in two routers. Public: `GET /draft/sources` (the boards this caller may pick), `GET /draft/rankings` (one board plus our valuation), `POST /draft/mock-grade` (needs no account — a mock is the feature, not the persistence). Account-scoped under `/me`: ranking-board CRUD, the CSV import, and mock-draft history. Follows the M5 rules exactly — no endpoint accepts a user id, and every lookup filters on owner *and* key. |
| `routers/games.py` | ⭐ **The schedule (M10)** — the endpoint this file listed as a target from the first milestone and nothing had built. `GET /games` (filter by season, week, team), `GET /games/weeks` (how much of each week is played and priced, so a picker can say what is behind a week before it is clicked), and **`GET /games/scoreboard`** — the week just played beside the week coming up. That pairing lives on the server because it depends on the season clock; a client reimplementing it would drift. **Schedule-shaped, so it defaults to the newest *scheduled* season**, not the newest played one. `_season_records()` tallies each team's completed regular-season games for the scoreboard; each window computes its own, because the two windows straddle two seasons from January to September. | **Game pages (October 2026):** `GET /games/{id}` (header), `/games/{id}/recap?scoring=`, `/games/{id}/plays` and `/games/{id}/preview?scoring=`, all served whole from the response cache.
| `routers/metrics.py` | `GET /metrics` — serves the whole metric registry to the frontend. |
| `routers/seasons.py` | ⭐ **`GET /seasons` (M6.0)** — every season in the database, and which one boards should open on. Replaced a hardcoded array in the frontend. **"Current" means the newest season with *stats*, not the newest on the schedule**: next season's fixtures land months before kickoff, so defaulting to the newest season outright would open the app on an empty table. Returns both facts (`has_stats`, `completed_games`) because stat boards and schedule-shaped surfaces need different answers. |
| `routers/account.py` | ⭐ **The account endpoints (M5)**: `/me` (+ `DELETE`, which ships now rather than later — collecting an identity means owing a way to revoke it), and CRUD for `/me/league-profiles`, `/me/favorites`, `/me/saved-views`. Every handler is scoped to the token's subject and **no endpoint accepts a user id**, so there is no request shape that reads another user's rows; a guessed id 404s exactly like a nonexistent one. |
| `utils/dates.py` | `age_in_years(birth_date)` — age derived, never stored, since a stored age is wrong the day after it is written. Shared by the player schema and the draft board. |

### `backend/tests/` — the test suite

Run with `.venv/bin/python -m pytest` from `backend/`. Needs only the local Postgres — no
Supabase project, no network, no `.env`. Started at the **auth boundary**, because M5 is
the first code in the project where a bug means one user reading another user's data.

| Path | What it does |
| --- | --- |
| `README.md` | What is covered, how the fixtures work, and the traps worth knowing before adding a test. |
| `conftest.py` | ⭐ **The harness.** Creates a throwaway `gridiron_test` database, migrates it with `alembic upgrade head`, and drops it at the end — the development database is never touched, and no test depends on ingested data. Each test runs in a transaction that is rolled back, with the session joined in `create_savepoint` mode so handler `commit()` calls behave normally and still leave no trace. Also pins the suite **offline**: an autouse fixture installs a JWKS client that fails like an unreachable endpoint. |
| `helpers.py` | Test constants and token minting. Imports nothing from `app`, because `conftest.py` reads these constants to build the environment *before* the first `import app` — `settings` and the engine are both built at import time. |
| `test_auth.py` | ⭐ Token verification with **real** signed tokens and nothing overridden — signature, expiry, issuer, audience, `alg=none`, the asymmetric ES256/JWKS path, algorithm confusion, and JIT provisioning (including the email-local-part `display_name` fallback). |
| `test_cross_user_isolation.py` | ⭐ **The file that matters most.** User B attempting to read, patch, and delete user A's profiles, saved views, and favorites. The answer is always **404, never 403** — a 403 confirms the id is real and turns the endpoint into an enumeration oracle. |
| `test_games.py` | ⭐ **The schedule endpoint (M10).** Pins the two things easiest to get backwards: **the sign of `spread_line`** (positive favours the *home* team — read it wrong and every underdog is labelled a favourite while the page looks fine), and the **two scoreboard windows**, including the offseason case where they straddle two seasons. Also that an unpriced game resolves to *no* favourite rather than a default side. |
| `test_player_page.py` | ⭐ **The tabbed player page.** Weekly ranks rank the week and flip a lower-is-better stat; the quarterback split reads the starter from attempts; game splits name quarterbacks only when there were two; situation splits count his targets and the team's, with FTN's play type and formation; the next game's bars take the two most-targeted receivers and state the defense's average; career lines are pooled, never averaged; the search index and week leaders; and the route tree. |
| `test_game_pages.py` | ⭐ **The game pages.** The scope constant agreeing in all three places; a 2024 game being a 404; the score by quarter (a scoreless quarter still shown) and who covered when the home favourite lost; points and finishes moving between PPR and standard; scoring plays carrying their tries and the lead-change count; an away game's line read from its own side in the preview's form; consensus ranks taken from the newest scrape; injuries ordered Out first, linemen included; and the play-text shorteners. |
| `test_engine_cache.py` | ⭐ **The engine cache.** A repeat call served without recomputing, a data write forcing a miss, LRU eviction, and the one-hour backstop; requests missing at once sharing one computation and its failure, without waiting on other entries, on themselves, or past `WAIT_SECONDS`; that `build_intelligence` hands out **copies** (the Insight endpoint writes percentiles onto its rows and sorts the list in place, and neither may reach the next request); and that the career baseline, now summed once and priced in Python, still prices a TE premium. Switches the cache on per test, since it is off under `ENVIRONMENT=test`. |
| `test_response_cache.py` | The response cache on `/stats/leaderboard`, `/stats/scatter`, `/stats/compare` and `/stats/sos`: a repeat request (in any parameter order) served without recomputing, two watchlists never sharing an answer, a data write forcing a miss, a 404 never stored, and a hit sending the same bytes as the uncached endpoint. |
| `test_player_list.py` | The `player_ids` filter (M10). Mostly there for the empty-list trap: an explicitly empty list must mean *none*, never "no filter" — the rule the watchlist depends on. |
| `test_trending.py` | ⭐ **The relevance floors (M10)** — the feature, so the tests are about them. A fixture of four backs: a real riser, a garbage-time backup with the biggest swing on the board and no fantasy value, one whose snaps rose while opportunity fell (the blowout case), and a genuine faller. ⚠️ Its stat lines set `fantasy_points_std`, because `compute_points` starts from that stored total and adds only the *delta* from standard weights — a fixture without it scores as though the player gained no yards, and silently tests nothing but receptions. |
| `test_rank_race.py` | The rank race: a week's rank counts the whole position, not the leaders drawn; no rank before a first game; a missed week keeps the total; ties share a rank; scoring reorders it. |
| `test_touchdowns.py` | Every offensive touchdown: return scores left out, the starting yard line, a pass's air yards and side, a run's gap, and the team, game and week filters. |
| `test_weekly_finishes.py` | The home page's weekly-finishes grid: every finish matches the game log in two scorings, a tight end stays out of the receivers' pool, a bye, a missed game and an unplayed week come back as three different things, a traded player's bye follows him, the FLEX pool keeps each player's own-position finish, rows sort by PPG behind a games floor, and a repeat request is served from the response cache. |
| `test_compare_weeks.py` | `weeks=` on `/stats/compare`: totals, games and the weekly series cover exactly the chosen weeks, the percentile pools are ranked over the same weeks, and a malformed week is a 400. |
| `test_rls.py` | ⭐ The row-level-security lockdown (`8f73b5b2b1a1`, `0fd5c30c9287`, `69b660509e58`), and the reason the suite migrates rather than using `create_all()`: this layer is a property of the *schema*, invisible to every request-level test. Asserts the mechanism, not the flag — a role standing in for PostgREST's `anon` is granted `SELECT`/`DELETE` and must still see nothing and destroy nothing. `test_no_public_table_is_left_unlocked` **enumerates the schema** rather than a hand-maintained list, so a table added without RLS fails the suite instead of shipping. |
| `test_non_finite_scrub.py` | ⭐ **The NaN guard.** Postgres `FLOAT` accepts IEEE NaN and NaN *propagates* through aggregates rather than being skipped like NULL, so one bad value made `AVG(target_share)` return NaN for the whole table with nothing raising. Tests `pipeline.db.scrub_non_finite` directly (no database — the invariant is a pure function), including that a real `0.0` survives, which a `if not value` guard would erase. The last two tests parse **db.py's own AST** to find every function that mutates a table and assert it scrubs first, so a new write helper fails the suite the day it lands rather than the day a NaN reaches a leaderboard. |
| `test_explore.py` | ⭐ **The Explore endpoints and the Query Builder.** That a target to an untracked receiver still counts; depth, side and zone buckets; situations and weeks; board filters that narrow the list but never the average; run lanes; and the Query Builder's aggregation (Σ before ÷), ties sharing a weekly finish, sorting only by shown columns, NULL never matching a range, and two pins against drift: **the weekly finish must equal the game log's** in three scorings, and **`score_frame` must equal `compute_points`**. |
| `app/percentiles.py` | ⭐ **Percentile ranks for board columns (M12)**, and **positional ranks** from the same pools (`ranks_for_row`, M13 — what a player page's headline shows as "WR4"). A rank is competition-ranked (ties share, the next skips) and direction-corrected exactly like the percentile, and it is read from the identical qualified pool so the two can never describe different players. One pool per (position, season), mid-rank, built on `intelligence.Pool` rather than a second implementation. Direction comes from the registry's `higher_is_better` and is inverted *before* reporting, so 95th always reads as good even for drops. ⚠️ The pool is deliberately **unfiltered** by team, watchlist or the caller's `min_games`, because narrowing a board must not change what a percentile means. `metric_pool_sizes` (November 2026) counts each (position, metric) pool, which is smaller than the position's head count wherever a stat is missing for some players. |
| `app/qualifiers.py` | ⭐ **Rate-stat minimums for the percentile pools (November 2026).** Per position, per team game: QB 7 dropbacks, RB 3 carries + targets, WR 12 routes, TE 2 targets (`MINIMUMS`). `is_gated` says which stats need it: every rate, read from the registry (a weighted mean, a `derived` with `per`, a composite divided by anything but games), plus `GATED_EXTRAS` per position (a QB's rushing yards per game; a back's rush, target, route and opportunity shares; a receiver's target, route and air-yard shares and WOPR). `Qualifier.for_window` counts each team's games, and its games with routes, from a per-season ledger of `player_stats` (cached per data version), so a week whose routes are not loaded yet does not count against receivers; with no routes at all a receiver uses 2 targets per team game. `PercentileIndex`, `/stats/compare`'s pools and `app/career.py` all take one. |
| `app/career.py` | ⭐ **Career seasons with their position finishes (M13).** Since November 2026 it also returns, on request, each season's **percentile** among the qualified players at the position and per season the position's **pooled rate** (`_pooled`, Σ/Σ, weighted by the registry's `weight_by`) and the **Nth-best qualified season** for the game charts' dashed lines, from the rows it already aggregates; a quarterback's depth of target comes from `play_targets`. One query grouped by `(player_id, season)` covers a whole career, rather than N leaderboard-sized aggregations for a 23-season quarterback. Two finishes on two pools, deliberately: **total points ranks everyone who played** (a season cut short still produced what it produced), while **per game ranks only players who qualified**, on the same `QUALIFY_FRACTION` rule the Insight and percentile pools use, so a two-game cameo at 28 PPG cannot post the league's best season. Scoring-aware, so a superflex league re-ranks the career. |
| `test_rankings.py` | ⭐ **The fail-closed source registry and the blend (M9).** Asserts the registry property directly — every listed source must be `public`, and a private source must 404 *identically* to one that never existed, so the endpoint is not an oracle for which paywalled boards we hold. Plus the arithmetic: each source densified before averaging, and a player listed by only one board still reaching the consensus (an earlier rule requiring two silently truncated the whole board to the depth of the shallowest source). |
| `test_ranking_boards.py` | ⭐ **User boards and CSV import (M9).** The wholesale-replace semantics (a player dragged off a board must actually be gone — the upsert failure mode), rank densification, and an import that reports what it could not match instead of dropping it. |
| `test_league_profiles.py` | CRUD, spec validation, the one-active-profile invariant (including the partial unique index itself), and successor promotion. |
| `test_saved_views.py` | CRUD and the path validation that keeps a stored URL on-site, including the current board sections. |
| `test_board_filters.py` | `where=` on `/stats/intelligence`: narrows rows and total, never moves a percentile or rank, refuses a malformed filter; `order=asc`; `rank_pools` and per-metric pool sizes. |
| `test_qualifiers.py` | The rate minimums: which stats are gated, each position's bar (routes counted over team games with routes, the routeless fallback), a player below it kept out of a rate pool but ranked as if qualified on his own row (`as_if`), counts keeping the games rule, and `require_minimum` narrowing the board without moving a percentile. |
| `test_favorites.py` | Idempotent add/remove, unknown players, the cap. |
| `test_account.py` | The account summary and the deletion cascade. |
| `test_health.py` | `/health` and `/health/auth` — including that the auth probe never returns the HS256 secret, and that a broken JWKS is *reported* rather than raised. |
| `test_harness.py` | Guards on the fixtures themselves: that the suite really is on the throwaway database, and that the schema is at the expected migration head. |

### `backend/alembic/` — database migrations

Alembic tracks the database schema as an ordered series of migration scripts, so any
machine (your laptop, Supabase) can be brought to the exact same schema with
`alembic upgrade head`.

| Path | What it does |
| --- | --- |
| `alembic/env.py` | Migration runtime config — points Alembic at the models + `DATABASE_URL`. |
| `alembic/versions/bd93cb7cea4b_*.py` | Migration #1 — **creates the core tables** (teams, games, players, player_stats). |
| `alembic/versions/c4e1a72b9f30_*.py` | ⭐ **M10 — `games.kickoff_time`.** One column: a naive TIME meaning Eastern, the wall-clock the league itself publishes. Deliberately not four — `weekday` is derivable from `game_date`, and `stadium` / `espn` have no surface asking for them. |
| `alembic/versions/d4c8e1f07a3b_*.py` | **`teams.logo_url`.** One nullable column holding nflverse's ESPN logo URL (`team_logo_espn`, which `ingest_teams.py` used to discard), hotlinked by the home scoreboard the way headshots are. |
| `alembic/versions/1dbc965aa956_*.py` | **`player_stats (season, season_type, week)`.** 712 kB, and the whole point is the leading `season`: without it Postgres answers `MIN(week)/MAX(week)` for one season by walking the single-column `week` index across all of them — ~110 MB of random reads for a season one week old, against 6 pages with it. `ix_player_stats_season` is left alone; dropping it is a separate judgement. |
| `alembic/versions/177a7137df5c_*.py` | ⭐ **Team pages.** Creates `team_game_stats`, `team_personnel` and `team_staff` (RLS on, `anon`/`authenticated` revoked, in the same migration) and adds `teams.color`. |
| `alembic/versions/311908bb9b96_*.py` | ⭐ **Explore.** Creates `play_targets` and `player_run_lanes` (RLS on, `anon`/`authenticated` revoked). |
| `alembic/versions/a1470d03b94d_*.py` | **2026 personnel.** Creates `team_personnel_season` (RLS on, `anon`/`authenticated` revoked). |
| `alembic/versions/cc1003cfc34f_*.py` | **Personnel from snap counts.** Adds `back_snaps`, `te_snaps`, `wr_snaps`, `two_back_snaps` to `team_game_stats`. |
| `alembic/versions/7922d74faa17_*.py` | ⭐ **Game pages.** Creates `game_plays`, `game_drives` and `injury_reports` (RLS on, `anon`/`authenticated` revoked), and adds `games.stadium` and `teams.color2`. |
| `alembic/versions/5b2e9c4d7a10_*.py` | **The players on each play.** Adds `passer_id`, `rusher_id`, `receiver_id`, `fumble_lost_id`, the play's passing, rushing and receiving yards, and its completion, interception, touchdown and two-point flags to `game_plays`, so a recap can price every play in any scoring. |
| `alembic/versions/9c4a1e7b2d58_*.py` | ⭐ **The player page's charting tables.** Creates `play_routes` and `play_charting` (RLS on, `anon`/`authenticated` revoked). |
| `alembic/versions/85d024666c8f_*.py` | ⭐ **Scope narrowed to 2009.** Deletes 52,146 stat lines and 2,646 games before 2009 — the M8 audit's own conclusion applied, since targets are unrecoverable 2003–2008 and expected points have no usable receiving side until 2009. Leaves `players` and `teams` alone: `load_players` republishes every retired player daily, so that delete would undo itself overnight. ⚠️ Frees pages without returning them — `VACUUM FULL player_stats` afterwards, by hand, since it cannot run in a transaction. |
| `alembic/versions/4a2fb3bf6c6b_*.py` | Migration #2 — adds a unique constraint on team abbreviation. |
| `alembic/versions/521f727f5461_*.py` | Migration #3 (M2) — adds the expected stat components, the three market-share columns, and carries inside the 10/5/2. |
| `alembic/versions/7852e5b550b0_*.py` | Migration #4 (M4) — creates `player_target_depth` (targets by depth bucket × direction). |
| `alembic/versions/990003c7c7cf_*.py` | Migration #5 (M5) — creates the four account tables (`users`, `league_profiles`, `favorites`, `saved_views`) with the one-active-profile partial index. |
| `alembic/versions/8f73b5b2b1a1_*.py` | Migration #6 (M5 security) — **enables RLS on the account tables and revokes `anon`/`authenticated`**. Required: Supabase serves the whole `public` schema through PostgREST, so without it those tables are readable and writable by anyone holding the (public) anon key, bypassing the API entirely. |
| `alembic/versions/7fa8428b7a1d_*.py` | Migration #7 (M6.0) — adds betting lines + game context to `games`, and roster bio to `players`. |
| `alembic/versions/319f1f54a7f0_*.py` | Migration #8 (M6.1) — creates `player_rankings` (consensus ECR, multi-source from day one). |
| `alembic/versions/a6763fb36779_*.py` | Migration #9 (M6.2) — creates `depth_chart_entries` (current state, replaced per team rather than upserted). |
| `alembic/versions/8530feb2c2ff_*.py` | Migration #10 (M6.5) — deletes the franchise rows that never play (LAR, OAK, SD, STL). |
| `alembic/versions/69b660509e58_*.py` | Migration #11 (security) — ⭐ **enables RLS and revokes `anon`/`authenticated` on every remaining table in `public`**: the seven NFL tables plus `alembic_version`. Closes the exemption `8f73b5b2b1a1` left for "public read-only reference data", which was never a privilege level — Supabase's default privileges grant `anon` **ALL**, so `player_target_depth`, `player_rankings` and `depth_chart_entries` were world-writable in production. Also revokes the *default* privileges, so the next table is not exposed merely by existing. |
| `alembic/versions/0fd5c30c9287_*.py` | Migration #12 (M9) — creates the four draft tables (`ranking_boards`, `ranking_board_entries`, `mock_drafts`, `mock_draft_picks`), **RLS-locked and revoked in the same migration**. |
| `alembic/script.py.mako` | Template used when generating a new migration. |

---

## 6. `pipeline/` — data ingestion

**Stack:** standalone Python 3.12 scripts using **`nflreadpy`** (wraps the free
nflverse NFL datasets). This is decoupled from the backend — it reflects table
definitions straight from the database rather than importing the backend's models,
so **the migrated schema is the single source of truth.** Every script is
**idempotent** (`INSERT … ON CONFLICT DO UPDATE`) — safe to run repeatedly.

| File | What it does |
| --- | --- |
| `README.md` | How to set up and run the pipeline, run order, and which columns each script fills. |
| `requirements.txt` | Pipeline Python dependencies. |
| `db.py` | Shared DB helpers: connection (⭐ **a bounded pool**: 2 + 1 overflow, plus a retried first connect, for the reason spelled out in §9), the idempotent `upsert` used by most scripts, **`replace_scoped()`** (M6.2: delete-and-rewrite whole groups in one transaction, for tables holding *current state* where a row that should vanish simply stops appearing in the source). ⭐ **Both write `WRITE_CHUNK_ROWS` (200) rows per statement inside one transaction, and neither rewrites what already matches**: `upsert` guards its update with `IS DISTINCT FROM`, `replace_scoped` skips a group whose stored rows are identical (see §9). Also `load_stat_keys()` (the guard that keeps enrichment passes from inserting half-empty stat lines), and the `--weeks` helpers (October 2026): `add_weeks_argument()`, `games_in_weeks()` and `only_games()` limit a stats-chain run to some weeks' games, and `newest_played_week()` is what the daily `recaps` job passes. |
| `seasons.py` | ⭐ **The season clock (M6.0).** Replaced `DEFAULT_SEASONS = list(range(2020, 2026))`, copied into every script and wrong from the next September. nflreadpy owns two rollovers and this reads both: the **roster** year turns over on 15 March (schedules, rosters, players, depth charts exist months before kickoff), the **stats** year at the first game. `clamp_seasons()` drops seasons a feed can't serve yet — the loaders take every season in one call, so one unstarted season would otherwise fail an entire scheduled run. `in_season()` is the two clocks agreeing. |
| `availability.py` | ⭐ **Which stored columns are trustworthy in which season (M8).** The feeds report a stat nobody measured as `0`, not as missing — so a 2004 receiver with 90 catches arrives carrying `targets = 0`, which sorts and averages and poisons every share derived from it. `mask_unavailable()` NULLs those at ingest, in one place, from **measured** windows: charted passing starts 2006, snaps 2013, routes 2016–2025 from the feed (the season in progress is hand-loaded by `ingest_routes.py`, which never masks), and targets are unrecoverable 2003–2008. Mirrored by `backend/app/availability.py`. |
| `franchises.py` | ⭐ **Which code a franchise used in a given season (M8).** `load_schedules` says `STL`; `load_player_stats` and `load_pbp` normalise the same team to today's `LA`. Unreconciled, `games` and `player_stats` point at different `teams` rows — so SOS credited every Rams stat line from 1999–2015 to the wrong defense. The mapping is **derived, never hardcoded**: a franchise is its nickname (36 codes, 32 nicknames, 3 relocations), and the code in use is whichever appears in that season's schedule. |
| `ingest_teams.py` | **Run 1st.** Keeps only teams that appear in the schedule for the seasons in scope — `load_teams()` publishes 36 franchise codes and just 32 play. The filter is derived from the schedule rather than an exclusion list, so it survives a relocation and a change of `FIRST_SEASON`. Loads all NFL teams (everything else resolves team IDs from here). | Also `color2`, the second team colour (October 2026).
| `ingest_players.py` | **Run 2nd.** Loads QB/RB/WR/TE players, now including the **roster-bio columns** (M6.0). Reads `latest_team`, so re-running is what follows free agency, trades and the draft. |
| `ingest_schedules.py` | **Run 3rd.** Loads games (schedule + results) for the given `--seasons`, plus the **betting lines and game context** (M6.0) and the **kickoff time** (M10 — present from 2000; the feed carries none for 1999). Defaults to the **roster** season range, so next season's fixtures enter the database as soon as nflverse publishes them. | Also the stadium name (October 2026).
| `ingest_stats.py` | **Run 4th.** Loads per-player, per-game stat lines. Also downloads play-by-play to derive red-zone metrics, carries inside the 10/5/2, and unrealized air yards (`--skip-pbp` to skip). |
| `ingest_expected.py` | **Run 5th** (enrichment). Expected stat *components* from `load_ff_opportunity` + the three market-share metrics. Only updates existing stat lines. |
| `ingest_usage.py` | **Run 6th** (enrichment). Snap counts (PFR, joined via a `pfr_id → gsis_id` crosswalk) and route usage (participation × play-by-play), then derives TPRR/YPRR — for the snap seasons too, so hand-loaded routes stay in step with stat corrections. `--skip-routes` for snaps only. |
| `ingest_routes.py` | ⭐ **In-season routes, hand-loaded.** No free feed has routes during a season, so a weekly charting export goes in `data/routes/` and this attaches it to existing stat lines: `routes_run`, `route_participation` over **dropbacks including scrambles** (against pass plays 10 of 282 players read over 100%), then `derive_route_rates`. Matches on team + normalised name with a unique-surname fallback, logs every miss by kind, and **cross-checks** the export's snaps/targets/carries without writing them. `--dry-run` writes nothing. Production is loaded by running it locally against the production database — the file is never in CI. |
| `data/routes/` | **Gitignored apart from its README** — the exports are licensed and the repo is public. Files are named `<season>-w<week>[-label].xlsx` (or `.csv`); several may cover one week and apply in name order. |
| `ingest_personnel.py` | **In-season personnel, hand-loaded.** Participation trails a season, so the season in progress arrives as season-to-date totals per team and grouping (usage %, plays, EPA per play, success rate) and is written to `team_personnel_season` as given, replacing each team's previous snapshot. Groupings are read from the header; `-` is NULL. Cross-checks each team's listed plays against play-by-play. `--dry-run` writes nothing. Loaded locally, never by CI. |
| `data/personnel/` | **Gitignored apart from its README**, like `data/routes/`. Files are named `<season>-w<through week>.xlsx`; only the newest per season is loaded. |
| `ingest_rankings.py` | **Run 8th** (M6.1). Consensus draft boards from the FantasyPros snapshot, joined to `gsis_id` through `load_ff_playerids`. ⭐ **`--weekly` (M9)** reads the ECR *archive* instead — 1.8M rows back to 2019, which unlike the snapshot is a real time series, so weekly history is backfillable. The archive carries no week number, so the week is **derived from the schedule**: a board scraped on date D belongs to the first week whose games have not all finished. No-ops before kickoff rather than downloading the archive daily all summer. Since October 2026 it also reads the **latest weekly file** (`load_ff_rankings("week")`, refreshed twice a day) for the current week's positional boards, so game previews have ranks before the archive lands on Thursday night. |
| `ingest_team_stats.py` | ⭐ **Team sums (September 2026).** Play-by-play, FTN charting (2022+), participation (coverage and personnel, 2016+ and a season behind), `load_team_stats` (penalties, turnovers) and snap counts (team snaps, plus the snaps backs, tight ends and receivers played, via `snap_sums`), summed to one row per team, game and side in `team_game_stats`, and per personnel grouping in `team_personnel`. Codes resolved through `franchises.py`; only games already in `games` are written. Runs after the player stats chain in the Wednesday job. `--snaps-only` rewrites just the snap columns on existing rows, for a backfill without play-by-play. |
| `ingest_plays.py` | ⭐ **Every target and every designed run by lane (September 2026)**, from play-by-play, 2009 on: `play_targets` and `player_run_lanes`. Both **replaced per game** (a stat correction can renumber a play). Runs after `ingest_stats.py`, since lanes are kept only for players with a stat line in that game. On the Wednesday stats job. | From 2025 (`FIRST_GAME_PAGE_SEASON`) the same download also writes **`game_plays`** and **`game_drives`** for the game pages, replaced per game; about 47,000 plays a season, 17 MB for 2025 and 2026 to Week 5.
| `ingest_injuries.py` | **The weekly injury reports** (`load_injuries`) for the game previews, into `injury_reports`, replaced per team-week; game-page seasons only. Runs daily in the roster job, since teams publish Wednesday to Friday (Monday to Wednesday for a Thursday game). |
| `ingest_charting.py` | ⭐ **FTN's play charting and the participation feed's routes (November 2026)** for the player page: `play_charting` from 2025 (play type and formation, weekly in season, on the Wednesday job) and `play_routes` (the targeted receiver's route; the feed trails a season, so the in-season job skips it and each February's season is loaded by hand, `--only routes`). Both replaced per game; a route only for a stored target, so it runs after `ingest_plays.py`. |
| `ingest_staff.py` | Head coaches and coordinators from the hand-kept `data/staff/team_staff.csv` (team, season, role hc/oc/dc, order, name, note; sourced from Wikipedia, since the feed's 2026 head coaches are wrong and it has no coordinators). Replaced per team and season. Daily job. |
| `ingest_depth_charts.py` | **Run 9th** (M6.2). The newest depth-chart snapshot, QB/RB/WR/TE. **The one ingest that is not an upsert** — it replaces each team's rows, because a cut player stops appearing in the feed rather than appearing with a worse rank, and an upsert would leave him at WR3 forever. |
| `ingest_expert_boards.py` | ⭐ **Expert CSV boards (M9).** Reads `data/rankings/*.csv` and blends them **anonymously** into the Second Level Consensus — several are paywalled, so the script refuses to write a source id the API publishes and never writes a display name. A single expert's rank goes in `ecr` with `sd`/`best`/`worst` left NULL: one person is not a consensus and a zero spread would claim perfect agreement. |
| `data/rankings/` | The drop folder for those boards, plus `TEMPLATE.csv` and a README stating the format — the same format the in-app upload accepts. Files are named `<source-id>_<YYYY-MM-DD>.csv`; the source id stays server-side and the date becomes `scraped_at`, which is in the key, so re-dropping the same board overwrites and a new date accrues history. |
| `ingest_target_depth.py` | **Run 7th** (M4). Aggregates play-by-play targets into `player_target_depth` by air-yard bucket × pass direction. Writes its own table rather than columns on `player_stats` — the grain is different. |
| `ingest_nextgen.py` | ⭐ **Run 10th** (M11, enrichment). NFL **Next Gen Stats** — 23 tracking-derived columns (`ngs_*`) across passing, receiving and rushing, from `load_nextgen_stats`. Joins on `player_gsis_id`, which *is* our `player_id`, so no crosswalk is needed; the game is resolved from `player_stats` because NGS carries no game id. Drops NGS's `week = 0` season-aggregate rows. ⚠️ **The weekly feed is a biased subset** — a row needs roughly 15 attempts / 5 targets / 10 carries, so a receiver's published weeks cover a median 79% of his targets. Documented in the script and in both availability tables rather than corrected. |
| `ingest_pfr.py` | ⭐ **Run 11th** (M12, enrichment). **Pro Football Reference advanced stats** (`load_pfr_advstats`, 2018+) — QB pressure and blitz counts, rushing yards before/after contact, broken tackles, drops, and passer rating when targeted. Keys on `pfr_player_id`, so it rebuilds the same crosswalk `ingest_usage.py` uses for snaps. Its percentages arrive as **0-1 fractions**, unlike NGS. ⚠️ Charts every player on the field including linemen, so it filters on `load_stat_keys()` — without that the insert trips the `players` foreign key. |

**Data scope:** positions **QB/RB/WR/TE**; seasons **2020 through the current
season**, computed rather than hardcoded (see `seasons.py`). The two halves diverge for
most of the year: the schedule reaches into the *upcoming* season (2026 fixtures and
their betting lines were loaded in August 2026) while stats stop at the last season
played. As of M2 every
advanced column is populated except `slot_snaps`, which no free data source provides
(see [`docs/design/M2-expanded-metrics.md`](docs/design/M2-expanded-metrics.md) §3 and
`pipeline/README.md`). Note that `routes_run` is *pass-play participation*, not charted
routes — the same doc explains what that over- and under-states.

---

## 7. The database

- **Engine:** PostgreSQL 16.
- **Local (development):** runs in Docker via `docker-compose.yml`. Credentials
  `gridiron` / `gridiron` / db `gridiron` on `localhost:5432`. Data lives in the
  `gridiron_pgdata` Docker volume and **survives reboots** — only
  `docker compose down -v` (note the `-v`) wipes it.
- **Production:** hosted on **Supabase**. The backend on Render connects to it via a
  `DATABASE_URL` set in Render's dashboard (never committed).
- **Schema:** twenty-six tables. Eighteen of NFL data (`teams`, `players`, `games`,
  `player_stats`, `player_target_depth`, `player_rankings`, `depth_chart_entries`, the
  team pages' `team_game_stats`, `team_personnel`, `team_personnel_season`, `team_staff`, the Explore tab's
  `play_targets` and `player_run_lanes`, the game pages' `game_plays`, `game_drives` and `injury_reports`, and the player page's `play_routes` and `play_charting`)
  and eight of **user** data: the M5 account four (`users`,
  `league_profiles`, `favorites`, `saved_views`) and the M9 draft four
  (`ranking_boards`, `ranking_board_entries`, `mock_drafts`, `mock_draft_picks`). All defined in
  `backend/app/models/` and created/altered via Alembic migrations. The full annotated
  schema, including every `player_stats` column, is in [`CLAUDE.md`](CLAUDE.md).
  `player_target_depth` (M4) is the one NFL table at a different grain — one row per
  player, game, depth bucket, and pass direction. M6.0 added columns but no tables:
  betting lines + context on `games`, roster bio on `players`. M6.1 added
  `player_rankings` — the one NFL table that holds an *opinion* rather than a measured
  fact, which is why its source and scrape date are part of its key.
  M9 added the four draft tables and **no new NFL table** — a global ranking source is
  another `source` in `player_rankings`, which was multi-source from day one. M10 added
  neither: one column (`games.kickoff_time`), because everything else the schedule tab
  and the Command Center needed was already stored or derivable. The Explore tab
  (September 2026) added the only play-grain table, `play_targets` (one row per targeted
  pass, ~17,000 a season), because the passing network, the heatmaps and the air-yard
  distributions need the play itself, and `player_run_lanes` (a back's designed runs per
  game and lane). Together about 90 MB for 2009 on. The game pages (October 2026) added
  `game_plays` (every play of a game, 2025 on, for the win probability, scoring plays and
  play-by-play), `game_drives` and `injury_reports`.
- **Account tables are a separate island.** They reference `players` (favorites) but
  nothing references *them*, and the pipeline never touches them — so a full re-ingest
  can't disturb user data. `users.user_id` is the Supabase Auth subject verbatim rather
  than a locally-generated id, because Supabase owns `auth.users` in a schema Alembic
  does not manage.
- ⚠️ **Every table in `public` keeps RLS enabled** — the M5 four in `8f73b5b2b1a1`,
  the M9 four in `0fd5c30c9287`, and everything else in `69b660509e58`. Supabase
  serves the whole `public` schema through PostgREST at `/rest/v1/`, and its default
  privileges grant `anon` **ALL** on new tables — so any table created *without* RLS is
  readable and writable by anyone holding the anon key, which ships in the public JS
  bundle. The backend and the pipeline are unaffected because both connect as the table
  owner, which bypasses RLS.
- ⚠️ **The NFL tables are not exempt, and that exemption was a real hole.** The original
  lockdown reasoned that reference data is "public read-only", which describes our
  intent rather than the privileges in force: `player_target_depth`, `player_rankings`
  and `depth_chart_entries` were each created after it and sat readable *and deletable*
  through PostgREST until Supabase's linter flagged them. RLS had been switched on for
  the original four tables **in the dashboard**, which is why the hole was invisible
  locally — an out-of-band fix protects the tables that exist the day it is clicked and
  exempts every one added later. Lock tables in the migration, never in the dashboard.

**Important schema rule (repeated everywhere for a reason):** per-game stats are
stored; **season-level derived metrics** (`fantasy_ppg_*`, `routes_run_per_game`) and
**per-scoring fantasy points** are **computed in the API by aggregating rows**, not
stored as columns. `red_zone_rush_share` is derived during ingestion.

---

## 8. Configuration & environment variables

Nothing secret is committed. Config flows from `.env` files (local) or the host's
dashboard (production).

| Variable | Used by | Local value | Production |
| --- | --- | --- | --- |
| `DATABASE_URL` | backend, pipeline | `postgresql://gridiron:gridiron@localhost:5432/gridiron` | Supabase connection string (set in Render dashboard) |
| `ENVIRONMENT` | backend | `development` | `production` |
| `CORS_ORIGINS` | backend | `http://localhost:5173` | the deployed Vercel URL (exact origins) |
| `CORS_ORIGIN_REGEX` | backend | *(unset — code default matches this project's Vercel URLs)* | override only to change the allowed-origin regex; lets Vercel **preview** deploys call the API |
| `VITE_API_BASE_URL` | frontend | `http://localhost:8000` | the deployed Render URL |
| `SUPABASE_URL` | backend | *(optional — unset disables accounts)* | `https://<project-ref>.supabase.co` (Render dashboard) |
| `SUPABASE_JWT_SECRET` | backend | *(optional)* | only for projects still signing HS256; newer ones verify from the public JWKS |
| `VITE_SUPABASE_URL` | frontend | *(optional)* | `https://<project-ref>.supabase.co` (Vercel) |
| `VITE_SUPABASE_ANON_KEY` | frontend | *(optional)* | the **publishable anon** key — never the `service_role` key, which must never reach a client bundle |
| `PIPELINE_CONNECT_ATTEMPTS`, `PIPELINE_CONNECT_RETRY_DELAY`, `PIPELINE_WRITE_CHUNK_ROWS` | pipeline | *(unset: 5 attempts, 15 seconds, 200 rows)* | unset. Tuning only, see §9 |

The four Supabase variables are optional by design: with them unset the app runs
exactly as it did before M5, minus the sign-in button, and the `/me` endpoints return
503 rather than a confusing 401. See
[`docs/design/M5-accounts-saved-state.md`](docs/design/M5-accounts-saved-state.md) §8
for the one-time Supabase setup — including **configuring a real SMTP sender**, which
is a launch requirement rather than a nicety, since sign-up confirmation, magic links,
and password resets all depend on mail arriving.

The template with all of these and copy instructions is [`.env.example`](.env.example).

---

## 9. Hosting & deployment

| Piece | Host | Config file | Notes |
| --- | --- | --- | --- |
| Frontend | **Vercel** | `frontend/vercel.json` | Auto-deploys on push to `main`. Live: https://secondlevel.app, served from `www.secondlevel.app` (the bare domain and the old https://gridiron-livid.vercel.app redirect there). The `www` origin must be in Render's `CORS_ORIGINS` and in Supabase Auth's Site URL and Redirect URLs. |
| Backend | **Render** | `render.yaml` | Auto-deploys on push to `main`. Live: https://gridiron-api-t6hz.onrender.com. Health check: `/api/v1/health`. |
| Database | **Supabase** | — | Managed Postgres; connection string set as a Render secret. |

Deploys are triggered by **pushing to `main`** — Vercel and Render each watch the
repo and rebuild automatically.

**Data refresh (M6.0):** `.github/workflows/pipeline.yml` runs the pipeline against
production on a schedule — **daily** for rosters and the schedule (which is where
betting lines arrive), **Wednesdays in-season** for the stats chain, after Monday night
and Tuesday's stat corrections have landed, and since October 2026 **daily in season
for the newest week only** (`recaps` job: stats, expected, usage, team sums and plays
with `--weeks`), so a game page's recap fills in the morning after the game. Split by perishability on purpose:
play-by-play is the largest download and the slowest-moving input, so a single nightly
job would spend most of its minutes re-deriving numbers that did not move. The stats job
idles all summer via `seasons.in_season()`. It needs one repo secret,
**`PIPELINE_DATABASE_URL`** — the first credential in CI that can *write* to production,
which is why it is scoped to this workflow and checked for explicitly rather than
failing four scripts deep.

⚠️ **Three processes share one small pooler, and all three are now bounded.** Supabase's
free plan runs a session-mode pooler that a single SQLAlchemy default pool (5 + 10
overflow) can take a large share of on its own. `backend/app/database.py` was capped
first, after a Render build could not check out a connection to migrate; the scheduled
pipeline was not, and on 2026-09-18 it failed on the first script of the day with the
same `(ECHECKOUTTIMEOUT) ... after 15000ms in Session mode`. `pipeline/db.py` is capped
at 2 + 1 (every ingest is serial, so that is ample) and retries its first connection,
the way `backend/scripts/migrate.sh` retries a migration. Two optional env vars tune it,
`PIPELINE_CONNECT_ATTEMPTS` (5) and `PIPELINE_CONNECT_RETRY_DELAY` (15 seconds); it still
raises once they are spent, so a genuinely unreachable database fails the run loudly.

⚠️ **Production cancels any statement that runs past about two minutes, and the limit is
per statement.** `pipeline/db.py` used to hand SQLAlchemy every row in one call, which it
packs into INSERTs of up to ~32,700 parameters: 667 rows of player_stats, 1,816 players,
2,725 rankings. When the Disk IO budget ran out in late September 2026 the database
slowed down, those statements crossed the limit, and four scheduled runs failed in four
days, the last of them taking production's Week 3 stats with it (the same upsert had taken
four seconds the week before). Both write helpers now send `WRITE_CHUNK_ROWS` (200) rows
per statement inside one transaction, so the write is still all or nothing and each piece
has the full two minutes. **And neither rewrites what already matches.** The roster job
sends all 8,297 players and 4,902 games every morning, and the stats job re-sends every
stat line of the season six times; every one of those was a new row version and new index
entries (player_stats has seven indexes), and moved the counters `backend/app/cache.py`
keys on, so the backend dropped its whole cache daily whether or not anything had changed.
`upsert` now updates only `WHERE stored IS DISTINCT FROM incoming`, and `replace_scoped`
compares each group's stored rows with the incoming ones and skips an identical group. On
a day nothing changed, measured locally, players went from 7.1 MB of WAL to 2.9 MB, games
from 3.3 to 0.9 and the season's stat lines from 2.4 to 0.65, and a second run moves no
counters at all. `replace_scoped` also deletes many groups per statement: one DELETE per
game was a full scan of `player_run_lanes` per game, since no index on it leads with
`game_id` (48 scans for the 2026 refresh through Week 3; now 6, or 12 if every game
changed).

Note how the two failures differ in how visible they are. A failed deploy leaves the
previous version serving and shows up as a red build; a failed pipeline run leaves the
site quietly stale, and nothing surfaces it until someone notices a missing score.

⚠️ **The two jobs are also serialised, and `needs: roster` is only half of it.** Bounding
each process's pool does not stop the two of them running at once. The staggered crons
(10:00 daily, 11:00 Wednesday) kept them apart, but `workflow_dispatch` matches *both*
job conditions, so a manual run put the stats chain and the rankings upsert on the
database together and both died on `canceling statement due to statement timeout`. The
stats job now `needs: roster`. The other half is the `!cancelled()` guard on its `if`:
the roster job runs on the 10:00 cron only, so on the Wednesday 11:00 stats cron it is
skipped, and a job that needs a skipped job is skipped too by default. Dropping that
guard would silently stop the weekly stats refresh, with nothing going red. A *failed*
roster job deliberately does not block the stats chain: rankings timing out should not
cost the week its player stats.

---

## 10. Local development quickstart

Full details in [`README.md`](README.md). The short version — three terminals:

```bash
# 1. Database (needs Docker Desktop running)
cd gridiron && docker compose up -d

# 2. Backend  → http://localhost:8000  (docs at /docs)
cd gridiron/backend && .venv/bin/uvicorn app.main:app --reload --port 8000

# 3. Frontend → http://localhost:5173
cd gridiron/frontend && npm run dev
```

Sanity check: `curl localhost:8000/api/v1/health` should return
`{"status":"ok","database":"connected"}`. For accounts, `/api/v1/health/auth` reports
whether token verification is wired correctly.

Backend tests (needs only the database from step 1 — the suite builds and drops its own
`gridiron_test`, so your data is never touched):

```bash
cd gridiron/backend && .venv/bin/python -m pytest
```

---

## 11. Key architectural concepts (the "why")

The roadmap defines three **spines** — foundations built first so features compose
instead of being retrofitted. You'll see these referenced in the code:

- **Spine A — Scoring-aware fantasy engine** (`backend/app/scoring.py`,
  `frontend/src/constants/scoring.js`). Store *raw stat components*; compute fantasy
  points from a scoring config at query time. This is what makes "your league's exact
  scoring, everywhere" possible — the product's #1 differentiator.
- **Spine B — Single metric registry** (`backend/app/metrics.py`, served via
  `/metrics`, consumed by `useMetrics`). One definition per metric, shared by every
  view. Replaces the old "add a metric in four places" problem.
- **Spine C — Stateless-first persistence** (`frontend/src/hooks/useScoring.js`,
  `frontend/src/hooks/useLeague.js`, `frontend/src/hooks/useUrlState.js`). State lives
  in the URL + `localStorage` (shareable, no login). **M5 layered accounts on top
  without changing this**: the resolution order is
  `URL > active league profile > localStorage > default`, and the URL wins on purpose —
  a shared `?scoring=` link must show *that* league to whoever opens it, or every share
  link silently lies. Nothing in the product is gated behind an account; signing in buys
  sync, naming, and more than one of a thing. M5 also had to *finish* this spine: the 17
  boards had kept their filters in `useState`, so a board link carried none of them
  (`useUrlState` fixed that).

M3 added a **second per-request config** next to scoring: **league context**
(`backend/app/league.py`, `frontend/src/constants/league.js`) — league size and
starting lineup. Scoring answers "how many points is this worth?"; league context
answers "worth more than *what*?". Any future value-based feature (the trade
calculator, dynasty value) needs both, and they thread through the API the same way.

See [`docs/ROADMAP.md`](docs/ROADMAP.md) for the full vision and milestone plan,
[`docs/design/M1-scoring-foundation.md`](docs/design/M1-scoring-foundation.md) for the
scoring engine + registry design,
[`docs/design/M2-expanded-metrics.md`](docs/design/M2-expanded-metrics.md) for expected
points, market share, and the snap/route enrichment, [`docs/design/M3-fantasy-intelligence.md`](docs/design/M3-fantasy-intelligence.md) for
the VORP / opportunity / buy-low / sell-high engine,
[`docs/design/M4-exploration-viz.md`](docs/design/M4-exploration-viz.md) for the
Explore tools and the custom-metric engine, and
[`docs/design/M5-accounts-saved-state.md`](docs/design/M5-accounts-saved-state.md) for
accounts, league profiles, favorites, and saved views (M5 — most recently shipped).

---

## 12. "Where do I change…?" — common tasks

A cheat sheet for the most frequent kinds of change. (When adding a **stored** metric,
CLAUDE.md's rule is to touch all four layers: schema → pipeline → API → frontend.)

| I want to… | Touch these |
| --- | --- |
| Add a new **stored stat** (a real column) | 1) `backend/app/models/player_stats.py` (column) → 2) new Alembic migration → 3) `pipeline/ingest_stats.py` (populate it) → 4) `backend/app/metrics.py` (registry entry) → 5) `frontend/src/constants/index.js` (label/column). |
| Add a **derived / scoring** metric (no column) | `backend/app/metrics.py` (registry entry, `aggregation="derived"` or `"scoring"`) + wire into `backend/app/aggregation.py` / `routers/stats.py`; expose in `frontend/src/constants/index.js`. |
| Add or tune an **Insight score** (M3) | `backend/app/intelligence.py` (the weights/terms are constants at the top) + a `backend/app/metrics.py` entry with `aggregation="intelligence"`; expose in `frontend/src/constants/index.js` and add it to a board's columns in `constants/boards.js` or a preset in `constants/leaderboards.js`. No DB or pipeline work — these are query-time. |
| Add a **composite** metric (a formula over existing metrics) | one `backend/app/metrics.py` entry with `aggregation="composite"` and a `formula` string — it's parsed and evaluated by `custom_metrics.py`, so there is no other code to write. Then a label in `frontend/src/constants/index.js` and the metric id in a board's columns. |
| Change how **fantasy points** are scored | `backend/app/scoring.py` **and** mirror it in `frontend/src/constants/scoring.js`. |
| Change **replacement level / league rules** | `backend/app/league.py` **and** mirror it in `frontend/src/constants/league.js`. |
| Change the **custom-metric grammar** | `backend/app/custom_metrics.py`. It has no frontend mirror today — the builder UI was deferred, and the engine's only current job is evaluating the registry's `composite` metrics. |
| Add or change a **pre-canned scatter** | `frontend/src/constants/scatters.js`: one entry under its position (x, y, optional size, the question it answers, names for the corners). Every id must be a registry metric that `/stats/intelligence` returns. A stat new to the page also needs a name in `SCATTER_STATS`. No backend change. |
| Add a **chart** | a component in `frontend/src/components/charts/`. Use the `--series-1..5` CSS tokens for categorical series (fixed order, never cycled) and theme variables for everything else — never hardcode a colour. Adding a 6th categorical hue needs re-validation, not a guess. |
| Change the **URL or handle on exported images** | `frontend/src/constants/brand.js`. The frame itself is `frontend/src/utils/exportImage.js`. |
| Add or rename a **swarm** | one entry in `frontend/src/constants/swarms.js` (a registry metric id and its name). The tweet deck's F9 offers every stat already and picks the name up at its next build. |
| Add a **Query Builder stat** | one `_field(...)` in `FIELDS` in `backend/app/query_builder.py` (a kind and its source columns; the frame loads any new source automatically). The page reads the list from `/explore/query/fields`. |
| Add a new **API endpoint** | a router in `backend/app/routers/` (+ register it in `main.py`), a Pydantic schema in `schemas/`, then a service in `frontend/src/services/` + a hook. |
| Add a new **page/screen** | a component in `frontend/src/pages/`, a route in `frontend/src/App.jsx`, a nav link in `components/Layout.jsx`. |
| Change what a **leaderboard tab** shows for a position | edit that group's preset in `frontend/src/constants/leaderboards.js` (and its default sort in `DEFAULT_SORT`). Edit Columns picks up any stat added to a single-position preset automatically, via `groupPool()`. |
| Change the **look/theme** | `frontend/src/index.css` (Mix tokens per theme + `.glass-*` classes) + `frontend/tailwind.config.js` (semantic token names and the two fonts). Use the `.glass-*` classes and `text-fg`/`text-muted`/`text-accent`/`border-line` tokens, never hardcoded theme colors. A font change also touches the six chart files that name a font and `WORDMARK_BASE_EM` in `components/Brand.jsx`. See [`docs/design/ui-theme-mix.md`](docs/design/ui-theme-mix.md). |
| **Tune** the look (rather than restructure it) | run `npm run dev` and open **`/styleguide`** — the token studio applies edits live across every surface at once and hands you the CSS to paste into `index.css`. Adding a *new* token to the theme means one entry in `frontend/src/constants/designTokens.js` so the studio can edit it too. |
| Add a **board filter that should survive sharing/saving** | use `useUrlState` in the view rather than `useState`, and give it a fallback (kept out of the URL) plus an optional whitelist. Saved views and share links then pick it up with no other change. |
| Add something to the **account** (a new saved thing) | 1) a model in `backend/app/models/account.py` (cascade from `users`) → 2) a migration → 3) schemas in `schemas/account.py` → 4) routes in `routers/account.py`, scoped to `get_current_user` and **never taking a user id** → 5) a service in `frontend/src/services/account.js` + a hook in `hooks/useAccount.js` keyed under `["account", …]`. |
| Change **data scope** (seasons, etc.) | re-run `pipeline/` scripts with new `--seasons`. The season *list* is no longer edited anywhere: the backend derives it from the data (`routers/seasons.py`) and the frontend reads it (`hooks/useSeasons.js`). Only `FIRST_SEASON` (in `pipeline/seasons.py`, mirrored in `backend/app/availability.py` and `constants/index.js`) is a decision rather than a fact — **2009** since September 2026, the first season every fantasy-first metric can be answered in (it was 1999 from M8, the floor of nflverse play-by-play, until migration `85d024666c8f` dropped those seasons). Widening it again means lowering all three and re-running the backfill. A *metric's* season window is a measured fact and lives in `availability.py` (both copies). |

---

## 13. Mini-glossary (for the fantasy/NFL newcomer)

- **PPR / Half-PPR / Standard** — scoring systems that award 1 / 0.5 / 0 fantasy points
  per reception. "TE-Premium" gives tight ends extra per catch.
- **Fantasy points** — a weighted score of a player's real stats (yards, TDs, etc.)
  under a league's scoring rules. Second Level computes these live from raw stats.
- **PPG** — fantasy **points per game** (a season total divided by games played).
- **EPA** — Expected Points Added; an advanced measure of a play's value.
- **VORP** — Value Over Replacement Player: points above the last *startable* player at
  the same position in your league. How you compare a tight end to a running back.
- **Replacement level** — the points-per-game of that last startable player. Depends on
  league size and starting lineup, which is why Second Level makes you set them.
- **Regression** — the tendency for unusually good or bad luck (especially touchdown
  rate) to fade back toward normal. "Buy low" and "sell high" are bets on it.
- **Target share / Air yards / Snap share / Routes run** — "opportunity" metrics: how
  much of a team's usage a player commands (predictive of future fantasy value).
- **Red-zone** — inside the opponent's 20-yard line, where scoring chances are high.
- **REG / POST** — regular season vs. playoffs (a filter on most endpoints).
- **nflverse / `nflreadpy`** — the free open-source NFL data source the pipeline uses.

---

## How this document is maintained

This is a **running document**. It should always reflect the current state of the
repo. Update it in the *same change* that alters the project's structure — specifically:

- A new top-level file or folder → add a row to [§2](#2-top-level-directory-map).
- A new backend router/model/schema, or a change to what one controls → update [§5](#5-backend--the-fastapi-api).
- A new frontend page/component/hook/service → update [§4](#4-frontend--the-react-web-app).
- A new pipeline script or ingestion change → update [§6](#6-pipeline--data-ingestion).
- A new environment variable → update [§8](#8-configuration--environment-variables).
- A deployment/hosting change → update [§9](#9-hosting--deployment).
- Bump the **Last updated** date at the top and add a line to the changelog below.
- Write new entries without em dashes (—), including the changelog's date separator.
  The rule and its two exceptions are under "Writing" in [`CLAUDE.md`](CLAUDE.md).

### Changelog

- **2026-12-14**: **Home page final tweaks.** The ticker keeps the pinned ends layout and `?ticker=` is gone. `FinishesTracker` always lists 18 players, spaced to Head to Head's height. New subheadings and footers on the four leader cards, and new lines on the Explore cards (the section's tagline is gone).
- **2026-12-14**: **Home page round 10** (https://claude.ai/artifact/HrKBxrnXs8dqqcWJgSz45f). `ScoreMarquee` rewritten to drag (rAF offset over two copies, momentum, wheel) with a finals/slate switch and Full schedule; its CSS animation left `index.css`, and three layouts sit behind a temporary `?ticker=` switch. `HeadToHeadDuel` keeps only the mirror bars (round 9, https://claude.ai/artifact/QXaNDcwCJAG8TXZnZTNNxY) and drops the stats-led count. `PlayerSearchHero` takes one `trending` list for the chips and the empty box. `WeekLeadersRail`'s chip backing fixed.
- **2026-12-12**: **Season leaders** (round 8, https://claude.ai/artifact/1T7szv14WKZMtxee1NHQYu).
  "Week N at a glance" is renamed "Season leaders" and its cards Fantasy, Receiving, Running backs
  and Teams. Each card spotlights its leader over the next five, and the green bar behind each name
  is gone (`components/home/LeaderCards.jsx`). Head to Head is tighter (`HeadToHeadDuel.jsx`: smaller
  faces, one line per percentile), so it and Weekly Finishes beside it drop from 1,269px to 804px.
- **2026-12-11**: **The home page on round 7's picks** (https://claude.ai/artifact/DRwD4AyCTBfSStcEZur6j5).
  Week N at a glance becomes four leader cards (`components/home/LeaderCards.jsx`: fantasy, receiving,
  rushing, teams); the week's leaders follow them; then Head to Head (`HeadToHeadDuel.jsx`, headline
  numbers and percentiles on one card) beside Weekly Finishes (`FinishesTracker.jsx`, a tracker per
  player with a top 12 or top 8 ring), then the week's preview, Matchups beside the Shootout Meter
  (`ShootoutLeaderboard.jsx`). Motion pieces in `components/home/fx.jsx`, on the new `motion` npm
  package. `primitives.jsx` gains `Band` and `Chapter`. Gone, never shipped: `GlanceCards.jsx` and
  `MiniCharts.jsx` (the six hub cards and "In charts"). The Rank Race leaves the page; it is to move to
  Explore separately. `constants/homeLayout.js` rewritten. No backend change.
- **2026-12-10**: **The home page rebuilt on Nate's round 3 layout**, in the Mix look
  (https://claude.ai/artifact/XFiYzvC88VwmC4V3L8PQa3, option 6). `pages/Home.jsx` and
  `constants/homeLayout.js` rewritten: seven full-width sections (a moving score ticker, Find a
  player, six hub cards for the week at a glance, the watchlist, four small charts that open full
  size, the week's leaders as headshot cards, a card per Explore tool). New in
  `components/home/`: `HubParts.jsx`, `ScoreMarquee.jsx`, `PlayerSearchHero.jsx`,
  `GlanceCards.jsx`, `MiniCharts.jsx`, `WeekLeadersRail.jsx`, `ExploreTools.jsx`. New
  `hooks/useWeekLeaders.js` (the Player Dashboard now uses it too) and `utils/statLine.js`.
  `components/ui/Dialog.jsx` gains `bare`. `src/index.css` gains the home page's hover lift,
  marquee and search arc, all still with reduced motion set. The Highlighted Viz, the featured
  game recap, Head to Head, the Record Book, Matchups, the slate and the band headings leave
  the page; their components are kept. No backend change.
- **2026-12-10**: **The Mix theme replaces Liquid Glass**, site-wide, chosen from five rounds of
  mockups. `src/index.css`: new neutrals for both themes (zinc greys, opaque cards, a hairline
  edge, a faint green glow at the top of the page), `--edge` and `--blur` removed, and the
  `.glass-*` classes keep their names but draw solid cards (`isolation: isolate` keeps each one
  a stacking context), 8px fields and pills, and an ink primary button. Geist and Geist Mono
  replace Inter and JetBrains Mono (`index.html`, `tailwind.config.js` and the six chart files
  that name a font); the wordmark's tracking is re-solved for Geist (`WORDMARK_BASE_EM`
  7.81 to 7.523). Clickable pills across 28 components go from round to 8px, segmented tracks
  to 10px with 6px tabs. The Schedule's game cards take the card fill. Every chart and every
  meaningful colour is unchanged. `/styleguide`'s registry drops the two removed tokens. New
  design note: `docs/design/ui-theme-mix.md`.
- **2026-12-02**: **Explore's Scatter on the Swarm's layout, and the tweet kit's F10.** `pages/ScatterView.jsx` rebuilt: the side
  rail, a dropdown of charts, dots in team colours by default, up to ten highlighted players, the Qualified
  chip and the two corner watermarks, on a plain background (no percentile gradient). New `components/explore/ScatterChart.jsx`,
  `ChartWatermark.jsx` (out of `SwarmChart`) and `ChartRail.jsx`, `hooks/usePlayerField.js` (out of
  `SwarmView`) and `utils/scatter.js`. `HighlightPanel` takes one or two stats a player. `ScatterPlot` keeps
  the player page and Player Comparison and loses its dots mode. The question chips, the "Name the outliers"
  toggle (now a "Top 5 outliers" shortcut), the "how many players" limit (`players=`) and the
  pinned-player bar are gone, and the chart has no percentile marks on its edges, only the medians;
  `q=` and `view=` keep their meaning. The kit's F10 (`tools/tweetkit/src/playerscatter.js`) is the same
  chart: `build.py` inlines `utils/scatter.js` (its one import, `./swarm.js`, read from the inlined swarm)
  and `constants/scatters.js`. No backend change, no migration.
- **2026-11-30**: **Explore's Swarm page and the tweet kit's F9.** New `pages/SwarmView.jsx`
  (`/explore/swarm`, second in the Explore menu), `components/explore/SwarmChart.jsx` and
  `HighlightPanel.jsx`, `utils/swarm.js`, `utils/headshot.js` (moved out of `exportImage.js`) and
  `constants/swarms.js`. `useIntelligenceRows` in `hooks/useInsight.js` reads every row of a scored
  window rather than one page. `composeImage` now calls a chart's `render` with `{ size, room }`, so
  a chart can draw itself to a fixed frame, and copies gradient stop colours; `SvgHeadshot` takes
  `ringDash` and `TimeframeFilter` a `label`. The kit's F9 is `tools/tweetkit/src/swarm.js`, with its
  data pulled in `pull.py`, shaped in `build_data.py` and shipped in a third file, `swarm.js`; a
  select control's options may carry a heading, and a card's `wide` may be a function of its options.
  No backend change, no migration.
- **2026-11-27**: **Tweet kit deck tweaks.** `tools/tweetkit/build.py` writes the headshots and logos to
  `img.js` (`window.KIT_IMG`) beside `index.html` instead of inlining them, since the page passed the 16 MB
  cap, and the README's publish step sends both. The reply-card pool adds anyone with 15 or more PPR points
  (`CARD_FLOOR` in `pull.py`), F8 gains a Pass catchers control, and most cards get shorter titles with fewer
  subheadings. Tools only; the app is unchanged.
- **2026-11-17**: **Radars, pizzas and Player Comparison**, from the mockups at
  https://claude.ai/artifact/DHznB1dxof45Z2zR7SJ3Q1. The Career and Compare radars print each player's own
  number under every label in that player's colour (R1), matching the Dashboard, where both percentiles sat
  before. Player Comparison is rebuilt on the player page's look: team banners (H1), the percentile profile as
  pizzas, one radar with a player in front and strips (V1-V3, three cards; the pizzas in D25's style with the
  player's headshot in the middle), rolling lines to date or over the
  last three (W1, `?window=`) and every week's finish on the finish bands (W2); new `components/compare/`,
  `components/player/PizzaChart.jsx` and `PercentileStrips.jsx`, and `PIZZA_STATS` in `constants/playerTabs.js`.
  The strips also join the player page's Compare tab. The stat table becomes the leaderboard turned on its side (S4, shaded with the
  percentile beneath, sortable), picked from S1 to S7 the same day. The tweet kit gains D25 (a pizza: the identity rose's quadrants and logo with The Athletic's
  badges and labels) and D26 (two half pizzas back to back) in `tools/tweetkit/src/pizza.js`, and its D22
  radar prints the numbers too. Later the same day: the receivers' Depth of target card leaves Player Comparison,
  and the kit gains D27 to D29 (`src/trio.js`), Player Comparison's three profile cards for one to three players:
  pizzas side by side with each headshot in the middle, one radar with a card per player, and portrait strips.
  Frontend and kit only.
- **2026-11-16**: **The Highlighted Viz gets its receivers back as a lower third**, from six table mockups
  (option D, https://claude.ai/artifact/DJJTHi6no9fhzdh45qjh2Z): `BroadcastField` hangs the five most-targeted
  receivers under the field as team-colour tiles (compact tiles, then rows, as the card narrows), inside the SVG
  so Export image carries them. The quarterback moves up to the -5, the "his left" and "his right" labels go,
  and the numbered callouts, their face badges and `networkCallouts()` are removed. The card keeps the passer's
  row of numbers. Also on the home page: the Rank Race loses the sentence under its title ("Josh Allen has been
  QB1 since Week 2...") and its footnote shortens to "The top 10 now. Click a line to follow it.", and the
  Shootout Meter's line becomes "Dashed line represents the average." Frontend only.
- **2026-11-13**: **The Highlighted Viz of the Week becomes a broadcast graphic**, picked from six restyles of
  the live passing network (option A, https://claude.ai/artifact/LBQsMgDXgGDJ5RXz8h1E48). New
  `components/home/BroadcastField.jsx` (with `networkCallouts()`); `HighlightedVizCard.jsx` draws it across the
  card with the passer's line under it, and the receiver table goes. `receiverTip` is exported from
  `NetworkChart.jsx` so both share the hover card, and `index.css` gains `--turf`. Two more of the restyles join
  the tweet kit: F7 (target share ring) and F8 (lineup cards in team colours with a heat grid of where each
  receiver is targeted), which needed the network pulls' 12 zones per receiver, now kept for all targets in
  `build_data.py`. No backend change.
- **2026-11-12**: **The Rank Race replaces Floor and Ceiling on the home page**, and three Highlighted Viz options
  join the tweet kit, picked from seven mockups (https://claude.ai/artifact/JwXNiAPFvEZK37dUiuG4gY). New
  `GET /stats/rank-race` (`app/rank_race.py`) and `GET /explore/touchdowns` (`app/touchdowns.py`), both public and
  cached whole, with `tests/test_rank_race.py` and `tests/test_touchdowns.py`. New
  `components/home/RankRaceCard.jsx` and `hooks/useRankRace.js`; `FloorCeilingCard.jsx` stays, unused. The tweet
  kit gains `src/viz.js`: A13 a game's touchdowns, C14 the week's, E5 a team's season coloured by scorer, C15 the
  start map and C16 the rank race (highlight any names, spotlight one); a player-type control's pool now gets the
  card's options. Then the **Shootout Meter replaces the Tale of the Tape** in the Week N Preview (new
  `components/home/ShootoutMeterCard.jsx`; the featured preview pick left `FEATURED_GAMES`, and
  `TaleOfTheTapeCard` stays in `FeaturedGameCards.jsx`, unused), and the kit gains C17 (shootout meter) and C18
  (every game's win probability, with a team picker). No migration.

- **2026-11-11**: **Rate-stat minimums for percentiles**, Nate's rules after a mockup of three presets. A rate,
  and a few shares per position, is ranked only among players at the position's minimum per team game (QB 7
  dropbacks, RB 3 carries + targets, WR 12 routes, TE 2 targets); counts keep the games rule. New
  `app/qualifiers.py`; `PercentileIndex` takes a `Qualifier` and reports `as_if` and `qualified_sizes`;
  `/stats/intelligence` gains `require_minimum` and every row a `minimum`; `/stats/compare` and `/players/{id}/career`
  pool the same way. The leaderboards' per-group default minimums (`DEFAULT_FILTERS`) are replaced by a removable
  **Qualified** chip (`minimum=off`), and a player below it shows tagged with dashed cells. Open bubbles on the player
  card, radar, head-to-head (player page and home), Player Comparison, Season Stats, the week grids' Season column, career profile, scatters'
  tooltips and My Players; the Explore Scatter and the Compare tab's "most similar" pool use the minimum. New
  `frontend/src/utils/qualifiers.js`, `components/AsIfNumber.jsx`, `tests/test_qualifiers.py`. Tweet kit: the same
  pools and open bubbles (`pctMark`, `asIfNote` in `src/core.js`). No migration.
- **2026-11-09**: **The leaderboards in the "Table toolbar" layout**, picked from two rounds of mockups.
  Player boards: underlined tabs with **Save view** and **Views** beside them, one row of label-less filter
  pills, then a card holding the table and its toolbar: **Filter** (stat filters, at least / at most /
  between, `where=`), **Display** (five modes: values shaded by percentile, values with the percentile or
  the rank "#12" beneath, values only, percentiles shaded; `display=`), Edit Columns and Export. One smooth
  percentile scale, green to yellow to orange to red (`--pctl-*` tokens, `utils/percentileScale.js`).
  Headers and values centred; a second header click reverses the sort (`order=`). **Saved views work signed
  out** (`hooks/useBoardViews.js`, in the browser, moved to the account on sign-in). The team boards take
  the same layout with "#" ranks and a CSV export, no shading. New: `components/leaderboard/StatFilter.jsx`,
  `DisplayMenu.jsx`, `BoardViews.jsx`, `components/ui/Popover.jsx`, `PillSelect.jsx`,
  `constants/boardDisplay.js`. Backend: `where=` and `rank_pools` on `/stats/intelligence`,
  `PercentileIndex.metric_pool_sizes`, and a fix to `SAVED_VIEW_SECTIONS`, which still listed the
  pre-September sections and refused every signed-in leaderboard save. Tests: `test_board_filters.py`,
  new paths in `test_saved_views.py`. No migration. Same day: each position group opens with a default
  minimum (`DEFAULT_FILTERS` in `constants/leaderboards.js`) shown as a removable chip, and the Filter offers
  only the eight volume stats (`FILTER_STATS`); `where=` accepts `games_played` (`WHERE_ROW_FIELDS`).
- **2026-11-06**: **Insight removed; Schedule trimmed to Games and Strength of Schedule.** The Insight menu
  and its three boards (Opportunity Rating, Buy Low, Sell High) are gone, with `pages/InsightView.jsx` and
  `components/PositionFilter.jsx` (its only user). **Strength of Schedule moves to `/schedule/sos`.** By Team
  and the Vegas board are removed (`pages/ScheduleGridView.jsx`, `pages/VegasView.jsx`,
  `components/schedule/OffenseCard.jsx`, `useVegas`, `getVegas`). Every old path redirects keeping its query
  (`RETIRED_PAGES`, `RETIRED_INSIGHT_BOARDS` in `App.jsx`): `/insight/sos` to `/schedule/sos`, the Vegas and
  By Team paths to `/schedule/games`, and the Insight boards (and `/insight/vorp`) to the Expected leaderboard
  tab at All. Frontend only: `/stats/intelligence` still serves every leaderboard tab and still computes the
  Insight scores, and `/stats/vegas` stays, uncalled by the site.
- **2026-11-05**: **The tweet kit gets the player page's visuals**: 14 new reply cards, D11 to D24, in a new
  `tools/tweetkit/src/playerpage.js`. Dashboard: the percentile profile (role, radar, percentile list), the game
  chart (every game hanging from the WR24 line, any of the position's stats) and Next game (what the defense
  allows). Stats and Opportunity: both week grids, running by lane with how runs end, and by quarterback.
  Splits: by situation and game splits. Career: the arc, the profile and this season against last. Compare:
  compare lines and most similar. Each card mirrors its component in `components/player/page/` and the lists
  in `constants/playerTabs.js` and `similarity.js` (`RADAR`, `WEEK_GRID`, `SIMILAR`, `GAME_LINES` in `pull.py`),
  so change both together. `pull.py` reads the player page's endpoints for every reply-card player, and
  `build_data.py` packs the game logs as arrays to keep the page under its 16 MB limit (14.8 MB).
- **2026-11-04**: **The Players tab.** A **Players** menu between Leaderboards and Teams holds the new
  **Player Dashboard** (`/players`, `pages/PlayerDashboard.jsx`: search every player since 2009, last week's
  leaders) and **Player Comparison**, moved from Explore (`/players/compare`; `/explore/compare` redirects). The
  player page becomes **six tabs** under a team-colour banner (`/players/:id/:tab?`, lazy-loaded): Dashboard,
  Stats, Opportunity, Splits, Career, Compare, each from ten rounds of mockups (`components/player/tabs/`,
  `components/player/page/`, `constants/playerTabs.js`, `constants/similarity.js`). The old player card and
  floor-and-ceiling strip are gone (their content is the banner and the profile box). Backend: `app/player_page.py`,
  seven routes on `routers/players.py`, `/stats/week-leaders`, percentiles and reference lines on `/career`, a QB's
  per-game `pass_adot` on the game log, and two registry rates (`pass_td_rate`, `interception_rate`). Two tables,
  `play_routes` and `play_charting` (migration `9c4a1e7b2d58`, RLS on), from new `pipeline/ingest_charting.py`
  (Wednesday job). `tests/test_player_page.py`.

- **2026-10-30**: **Every lost fumble charged; kickoff-recovery drives kept.** `ingest_stats.py` adds the
  lost fumbles nflverse's fantasy points skip (returns, laterals, fumbled snaps) and `_play_points` in
  `app/game_pages.py` prices them per play to match. `ingest_plays.py` drops a kickoff from the kicking
  team's drive when it recovers, so the drive is filed under the right team. Tweet kit: A10 writes out each
  receiver's targets, share and EPA per target, A11 shows each quarterback's face, A12 drops the weekly ranks.

- **2026-10-29**: **Tweet kit: B11 layouts (56 cards).** B12 puts the game's ranks in a strip under the title and B13 is
  the chart alone; B11 to B13 take a Min PPG and Min games, and B10's key players can be picked. Scatter corner labels
  now steer clear of plain dots as well as faces.
- **2026-10-28**: **Tweet kit matchup environment cards (54 cards).** Three previews: B9 one player's matchup, B10 one
  offense against the other defense, B11 the whole game against the week's others with every player by PPG and matchup.
  `build_data.py` now ships `allowed` (every QB, RB, WR and TE line against each defense, by week and position; it
  matches the site's matchup ranks exactly) and a derived quarterback Sack %. B1 trades its ATS notes, last meeting and
  players to watch for position matchups and unit against unit; B3 and B8 put 1st on the right; B7 takes any two
  quarterbacks and leads its percentiles with EPA total, EPA per play and CPOE (D8 and D9 share the list).
- **2026-10-28**: **The tweet kit grows to 51 cards**, many with no fantasy points. New `tools/tweetkit/src/explore.js`
  (section F: passing network, target analysis, league leaders, the race, team rankings, team scatters), recap cards
  A8 to A12 (score race, box score, both passing networks, both passing charts, a standout player), preview cards B7
  and B8 (quarterback matchup, how they play), and real-life player cards D8 to D10. B3's tale of the tape now sets
  offense against offense and defense against defense. Every scatter and league card takes a timeframe (season, last
  4, 3 or 2 weeks, newest week): `pull.py` asks for the Explore boards and networks one week at a time so the page sums
  any window, and asks `/stats/intelligence` and `/teams/stats` once per window for what no sum rebuilds. The review
  page's Dark/Light toggle moved into the sticky jump bar. No app code changed.
- **2026-10-26**: **No gaps on the home page.** Two-column bands stretch both columns to the taller one
  (`pages/Home.jsx`), and one card per band fills the difference with rows of its own through new `FillBox` in
  `components/home/primitives.jsx` (contents absolutely placed inside a measured box, so the fill never props the
  band open): Every possession's drive rows and the tale of the tape's rows grow (`rowHeight` on `DriveChart` and
  `TapeTracks`), Weekly Finishes lists as many players as fit (ten at the least, `fill`), and Matchups lists more
  teams. New `hooks/useElementSize.js`. The season band becomes Floor and Ceiling and Weekly Finishes beside Head to
  Head and the Record Book; the watchlist gets its own full-width row. `CardLink` pins to the foot of a stretched card.
- **2026-10-26**: **Featured games on the home page.** New `components/home/FeaturedGameCards.jsx`: who got the
  ball (titled Targets and carries) and every possession for a game just played, as their own row where Team
  Landscape and Air-Yard Distribution were, and
  the tale of the tape for a game coming up (where Week N Environments was). The picks are `FEATURED_GAMES` in
  `constants/signals.js`, with a fallback in `pages/Home.jsx` when a pick is not in the scoreboard's weeks.
  `components/game/GameCharts.jsx`: `TouchTimeline` and `DriveChart` take an optional measured `width`
  (unchanged on the game page without it), and new `TapeTracks` draws the tweet kit's B3 as rank tracks.
  `AirYardsCard`, `TeamLandscapeCard` and `EnvironmentsCard` leave the page; their components stay.
  The tweet kit's `pull.py` and `build_data.py` skip games not yet played. The Record Book moves beside Weekly
  Finishes, whose grid stops at the coming week (`last_week` + 1) with a minimum width set by its weeks.
- **2026-10-21**: **The tweet kit's player cards come to the site.** D1 becomes `components/player/PlayerCard.jsx`
  on the player page, replacing `SeasonRadar.jsx` and `PercentileLadder.jsx`; D6 becomes the rebuilt
  `components/player/HeadToHead.jsx`, replacing the margin table and `CompareRadar.jsx` on the player page and the
  radar on the home page's Head to Head card. `MarginTable.jsx` and `sides.js` are deleted, along with
  `RADAR_GROUPS`, `PERCENTILE_GROUPS`, `H2H_ROWS`, `COMPARE_AXES` and the signals file's `MATCHUP_METRICS*`. The
  home card moves from `/stats/compare` to the player page's `/stats/intelligence` request. Backend: one registry
  metric, `rushing_yards_per_game` (ranked among backs and quarterbacks), for the quarterback card's rushing row.
  The card then moved to the top of the page, replacing the header (`ProfileHeader` is gone): it carries the season
  and scoring pickers and the watchlist star, and says so when a player has no regular-season games. From lg it
  splits in two (tiles and weeks left, the percentile list right), and new `components/player/FloorCeiling.jsx`
  fills the left column under the weekly finish. **Every finish is now coloured by five bands set per position**
  (`FINISH_BANDS` in `FinishChip.jsx`), replacing the league-depth tiers (`startingDepth` is gone, and the finish
  surfaces no longer take a `league`); the home Weekly Finishes grid moves from its continuous scale to the same
  five steps, and the tweet kit's chips follow (`BANDS` in `tools/tweetkit/src/core.js`).

- **2026-10-21**: **`tools/tweetkit/` grows to 35 cards in five groups**, adding a team group (E1 to E4), every
  chart on the Scatter page as one card per position (C10 to C13, mirroring `constants/scatters.js`) and new recap,
  preview, weekly and player cards; D4 and B5 are retired. Every chart with faces draws through one `scatterPlot`
  and takes a highlight list, which the page edits with a name picker or a click on a dot (hovering one names it)
  and `render.mjs` takes as `--highlight`. `refresh.sh` rebuilds a week in one command. The
  page saves a card as a PNG through the artifact `downloads` capability or copies it to the clipboard: the SVG is
  copied with its colours written out and Inter and JetBrains Mono embedded, then drawn at 2x.
- **2026-10-20**: **Floor and Ceiling replaces Expected vs Actual** on the home page, chosen from five
  mockups (https://claude.ai/artifact/3aUrmKGGJuzLsecbKVEs1w). New `components/home/FloorCeilingCard.jsx`;
  `components/home/ExpectedActualCard.jsx` and `EXPECTED_VS_ACTUAL` in `constants/signals.js` are gone.
  `/stats/weekly-finishes` takes `position=FLEX` and returns each player's position. `/stats/compare`
  takes `weeks=`, which the head-to-head's featured pair uses (`FEATURED_MATCHUP.weeks`); new
  `tests/test_compare_weeks.py`.
- **2026-10-20**: **`tools/tweetkit/`**, tweet images from the local API, moved in from a scratchpad so the card
  options and how to make them are kept. Twenty templates in four groups (recaps A1 to A5, previews B1 to B4,
  weekly series C1 to C6, player reply cards D1 to D5), each a function that returns an SVG in the site's export
  frame. `pull.py`, `build_data.py`, `fetch_img.py` and `build.py` make the page; `render.mjs` writes PNGs and
  `check.mjs` runs every card against every game and player. The README lists every card and which were picked.
- **2026-10-16**: **Recap tabs reworked.** Summary drops the win probability caption and lists each team's
  top five scorers. The Fantasy tab is gone (an old `?tab=fantasy` link opens the Box Score). Box Score
  has eleven columns per phase, ending Snap %, FPTS and Finish, on one column grid shared by its three
  tables so every column lines up down the card; under each team's box score sits **against his
  average** (this game against his points per game coming in) and **points by quarter**, both teams'
  cards holding the same number of players so the rows end level. Every recap
  table header is bold. **Passing by depth** (`components/team/PassDepthField.jsx`, team pages too)
  draws at its card's measured width (new `hooks/useElementWidth.js`) rather than scaling a 460-wide
  box, which set its labels at 7 to 11px in a game page's quarter-width card, and stacks its labels in a
  narrow card; secondary text moved from faint to muted. On a recap it ranks the game among every
  offense's regular season (`rank_against=season` on `/teams/{id}/breakdown`), not that week's games. Usage becomes **Usage & Efficiency**:
  per team, Passing, Rushing and Receiving tables, each in Usage and Efficiency column groups on one
  shared column grid, with each phase's EPA and fantasy points per dropback, carry, target and route
  (that phase's points only, `points_by_phase` on the recap), and under them **who got the ball**:
  every target and carry on the game clock (`TouchTimeline`, from the recap's new `touches`, which
  match the stat lines on 8,098 of 8,099 2025-26 lines). Team Stats repacks onto four columns, and EPA by quarter becomes a grid tinted
  against the season's league rates (`league` on the recap). Migration `5b2e9c4d7a10` adds each play's
  passer, rusher, receiver and fumbler and what they were credited with to `game_plays`, filled by
  `ingest_plays.py`; `_play_points` in `game_pages.py` prices them. Chosen from the "Game Recap
  Options" mockup (F3, F4 and E2 kept).
- **2026-10-15**: **Recaps the morning after, and this week's ranks before Thursday.** A daily in-season
  `recaps` job in `pipeline.yml` runs `ingest_stats`, `ingest_expected`, `ingest_usage`, `ingest_team_stats`
  and `ingest_plays` for the newest played week only (new `--weeks` option on all five, via `db.py`'s
  `games_in_weeks` / `only_games` / `newest_played_week`); measured ~16,000 pages a run against ~54,000 for
  the season. `ingest_rankings.py --weekly` also reads `fp_latest_weekly`'s positional boards for the
  current week, so previews have consensus ranks from early in the week. The preview also tags limited
  and missed practices before a game status exists.
- **2026-10-14**: **Game pages.** Every game from 2025 on has a page at `/games/:gameId`: a recap once played
  (Summary with win probability, swings, scoring and possessions; Box Score; Fantasy; Usage; Targets & Runs;
  Team Stats; Drives; Play-by-Play) and a preview before (Matchup; Fantasy with this week's consensus rank and
  matchup; Usage Trends; Tale of the Tape; Depth Charts; History). New `app/game_pages.py`, four routes in
  `routers/games.py`, `models/game_detail.py` with `game_plays`, `game_drives` and `injury_reports`
  (migration `7922d74faa17`, RLS on, which also adds `games.stadium` and `teams.color2`), `pipeline/ingest_injuries.py`
  (daily), game plays and drives from `ingest_plays.py`, `tests/test_game_pages.py`, `pages/GamePage.jsx`
  (lazy-loaded) and `components/game/`. Games link to their page from the home ticker and slate, the Schedule
  cards and grid, team schedules and player game logs. Picked from three mockups (Game Center, with Fantasy
  Desk's Usage, Targets & Runs and Usage Trends tabs added and the defense and kicking box score left out).
- **2026-10-12**: **Weekly Finishes replaces Trending Players on the home page.** A full-width band above
  the Week N Preview: a position's top 30 by PPG, one cell per week holding the player's finish in the
  FinishChip tier colours, byes hatched, missed games dotted and unplayed weeks blank, with Top 12,
  Startable and Duds sortable on the right. Same day: Last Week's Scoring left too (its card is deleted from
  `BoardCards.jsx`), rows became 20 QBs and TEs and 30 RBs and WRs, Total replaced Startable, and cells moved
  from the FinishChip tiers to a green-yellow-red scale with a new `--scale-mid` yellow token (amber `--warn`
  tinted over a dark card read brown). Then: the top N is chosen and sorted by total points (`sort=` on the
  endpoint, `ppg` still available) and the footnote under the grid went. New `GET /stats/weekly-finishes` (`app/weekly_finishes.py`,
  response-cached, reads the Query Builder's in-memory frame so no stat-line reads; tests in
  `tests/test_weekly_finishes.py`), `hooks/useWeeklyFinishes.js` and `components/home/WeeklyFinishesCard.jsx`.
  `TrendingPlayersCard.jsx` and the `TRENDING_*` selections in `constants/signals.js` are deleted. The columns
  band is Expected vs Actual beside Head to Head (649px against 735px at 1,560, measured).

- **2026-10-10**: **Every page takes the home page's width.** `SHELL_WIDTH` in `components/Layout.jsx` goes
  from 1,280px to 1,560px, the width the home page already had, so `contentWidth()` no longer special-cases `/`
  and `HOME_LAYOUT.container` is gone. The header's inner row reads the same width, so the logo lines up with
  the content. Checked at a 1,680px window: no page overflows, and the charts that scale with their card grow
  about 20% taller (the scatter 617 to 760px).
- **2026-10-10**: **Headshots lose the initials behind them.** The photos are transparent cutouts, so the
  initials `Headshot` and `SvgHeadshot` drew underneath showed through around every player. Both now draw the
  photo or the initials, never both, and fall back to the initials when a photo fails to load. The player page
  header, both head-to-heads, Trending Players, the team players table and the mock draft roster now use
  `Headshot` (they showed one letter, or an empty disc, without a photo); the depth chart field and Expected vs
  Actual draw initials themselves. The home page's Highlighted Viz becomes Brock Purdy's season-long network
  (`HIGHLIGHTED_VIZ` in `constants/signals.js`).
- **2026-10-07**: **Query Builder results: Top N, Edit Columns and an image export; Copy image everywhere.**
  The results take `top=` (5 to 100, or All) and `cols=` (the columns after the filtered stats, edited in
  the leaderboard's `ColumnEditor`, which now takes a `library` and `locked` columns). `GET /explore/query`
  takes `columns=` and returns `default_columns`; the filtered stats now always lead, so a seasons search's
  Games column follows them (`app/query_builder.py`, test in `tests/test_explore.py`). Export image draws the
  first rows (up to 100) with new `components/explore/QueryResultsImage.jsx`, with an editable title. Every
  export dialog gains **Copy image**. `utils/exportImage.js` takes `fitScale` and `watermark`, returns a blob,
  shrinks inlined images (a 100-row table's first render went from 13.5 s to under 1 s) and caps the canvas
  under iOS Safari's limit.
- **2026-10-06**: **The site moves to secondlevel.app.** It serves from `www.secondlevel.app`, and the
  bare domain and the old `gridiron-livid.vercel.app` address redirect there. `SITE_URL` in `frontend/src/constants/brand.js` (printed on every exported chart),
  the README, §9 and `.env.example` name the new domain. Outside the repo, the domain was added to
  Render's `CORS_ORIGINS` and to Supabase Auth's Site URL and Redirect URLs.
- **2026-10-06**: **The Explore controls work again.** Picking a quarterback or season on the passing
  network, a question or position on the scatter, and a team or position on Target Analysis all did
  nothing, because each handler makes two or more URL writes and React Router's setter built every one
  from the same pre-click params, so the last write (usually a reset) erased the rest. New
  `hooks/useLiveSearchParams.js` builds each write on the live URL; `useUrlState`, `useScoring`,
  `useTableView`, `CompareView` and `QueryBuilderView` use it. Fixing that exposed a crash on the passing
  network's season change (the old season's network rendered with no quarterback), now guarded.
- **2026-10-04**: **Less database reading per visit**, after production slowed and the pipeline failed
  four days running on statement timeouts. `VersionedCache` (`backend/app/cache.py`) makes requests
  missing the same entry at once share one computation, and `/stats/sos` is cached whole
  (`cached_response`, new `_SOS_RESPONSES` in `routers/stats.py`). Measured on the local copy: a cold
  home-page visit read 503 MB of database pages and peaked the backend at 436 MB of memory, now 319 MB
  and 238 MB; a warm visit read 46 MB from the NFL tables, now 3 MB. Tests in `test_engine_cache.py`
  (five) and `test_response_cache.py` (two).
- **2026-10-03**: **The site works on a phone.** At 375px every page used to scroll sideways (the nav
  measured 615px) and every table opened on rank, name and team with no stats in view. Below 1024px the
  header is the lockup, search and a menu (`components/MobileMenu.jsx`, picked over a bottom tab bar from
  mockups). New `components/ui/FilterBar.jsx` folds each board's filters to a one-line summary below md,
  and `components/ui/ScrollRow.jsx` keeps tab strips on one scrolling line. Tables pin their player,
  team or season column below md (`StatTable`, team leaderboards, SOS, the team page's players, the
  career table and game log, Query Builder, Target Analysis, the passing network's receivers, Player
  Comparison). New `hooks/useMediaQuery.js` gives the passing network, the scatter, Expected vs Actual,
  the team trend and the player radar a phone-sized box, so their labels render near the size they are
  set at rather than at about half. Phone layouts for Last Week's Scoring, the slate (two across), the
  matchups card (one position at a time), Head to Head, Trending Players, the depth chart (a list), the
  Vegas offense cards and coaching staff. Edit Columns drags by the grip on touch and no longer opens
  the keyboard. `useTheme` now reads the `data-theme` attribute, so its two controls agree, and keeps
  Safari's `theme-color` in step. Desktop is unchanged: every page compared with main pixel by pixel at
  1280px and 1440px. No backend change.
- **2026-10-02**: **Score ticker gains a week switch.** `components/home/ScoreTicker.jsx` flips between
  Week N Final and Week N+1 Slate (option 1 of four mockups), opening on the slate from the coming week's
  first game day. `kickoff.js` gains `formatKickoffCompact()` and `todayEastern()`.
- **2026-10-01**: **Home page rebuilt as "Option C"** (picked from mockups on 2026 Week 3 data). New
  `components/home/`: `ScoreTicker`, `HighlightedVizCard` (Explore's passing network, large),
  `AirYardsCard` (WRs with 25+ targets), `TeamLandscapeCard`, `RecordBookCard`, and the Week N Preview:
  `BandHeading`, `SlateCard` (the week's games, from mockup B), `MatchupsCard` (from the SOS boards) and
  `EnvironmentsCard` (implied totals).
  `HeadToHeadCard` takes a reader-picked pair (`?h2h=`) with axes by position. `constants/homeLayout.js`
  moves from two columns to bands; `constants/signals.js` gains the new selections and the Week 3 picks.
  `offensesFrom` moves from `pages/VegasView.jsx` to `utils/vegas.js`. Backend: the Query Builder takes
  `last_week` (`app/query_builder.py`, `routers/explore.py`, test in `tests/test_explore.py`). The
  scoreboard, opportunity, quarterback and trending-usage cards leave the page; their components stay.
- **2026-09-30**: **Personnel from snap counts.** Four sums on `team_game_stats` (migration `cc1003cfc34f`):
  the snaps backs, tight ends and receivers played, and backs' snaps beyond one per snap. `snap_sums()`
  in `pipeline/ingest_team_stats.py` fills them (2013+, weekly) and `--snaps-only` backfills them without
  play-by-play. Four team metrics in `app/team_stats.py` (`back_play`, `te_play`, `wr_play`, `two_back`).
  The Personnel card (`components/team/PersonnelCards.jsx`) opens with a lineup bar and three ranked
  rows; the rank table and the Personnel leaderboard tab add them and hide grouping rows and columns
  a season has no data for. The hand-supplied `team_personnel_season` path is unchanged.
- **2026-09-30**: **Pipeline writes are small statements, and skip what already matches**
  (`pipeline/db.py`). Four scheduled runs in four days died on `canceling statement due to
  statement timeout`, the last one before writing 2026 Week 3's stat lines. The timeout is
  per statement and SQLAlchemy had been packing up to ~32,700 parameters into each INSERT;
  `upsert` and `replace_scoped` now send `WRITE_CHUNK_ROWS` (200, env
  `PIPELINE_WRITE_CHUNK_ROWS`) rows per statement inside one transaction. `upsert` updates
  only rows whose values differ (`IS DISTINCT FROM` over the columns being written, json
  compared as jsonb), and `replace_scoped` skips any group whose stored rows already
  match and deletes the rest many groups per statement rather than one (a per-game DELETE
  on `player_run_lanes` was a sequential scan each time). Both log how many rows they
  wrote and how many were already up to date. `ingest_usage.py`'s `derive_route_rates`,
  the one write outside `db.py`, gets the same guard. New `backend/tests/test_pipeline_writes.py`
  pins the chunking and, by `ctid`, that an unchanged row is never rewritten. See §9.
- **2026-09-29**: **2026 personnel and copy.** The season in progress's personnel arrives by hand as
  season-to-date totals, so it gets its own table, `team_personnel_season` (migration `a1470d03b94d`, RLS
  on), loaded by `pipeline/ingest_personnel.py` from the gitignored `pipeline/data/personnel/`.
  `app/team_stats.py` uses it for a window holding every game it counts and returns
  `personnel_through_week`; the personnel card, rank table and team leaderboards say "through Week N"
  when it runs behind the stats. The personnel card's league figure is now the mean of the teams'
  shares, like the rank table's. Shorter subheadings on the team leaderboards, team page cards and
  Explore pages; the Scatter and Passing Network pages have none.
- **2026-09-29**: **The Explore tab.** Five pages under a new **Explore ▾** after Teams, un-hidden from
  launch: **Scatter** (per-position questions over `/stats/intelligence`), **Passing Network** (field or
  radial, situations, same-team quarterbacks side by side), **Player Comparison** (up to five players in
  any seasons, the leaderboard's five tabs with leader pills, charts by position, weekly line and
  finishes), **Target Analysis** (depth mix and air-yard curves for a position, zones, heatmap and every
  target for one player) and **Query Builder** (games or seasons, stat ranges over histograms, counted per
  player). Every chart exports a branded PNG (`utils/exportImage.js`, URL and handle in
  `constants/brand.js`). The every-target map also joins the player page and the team page. New tables
  `play_targets` and `player_run_lanes` (migration `311908bb9b96`, RLS on) from
  `pipeline/ingest_plays.py` (added to the Wednesday job); `app/explore.py`, `app/query_builder.py`
  (numpy, in memory) and `routers/explore.py`; `tests/test_explore.py`. The pages are lazy-loaded.
  Removed the M4 `PlayerPicker` and the `MetricScatter`, `CompareTrendChart` and `CompareRadar` charts,
  which only the old Explore pages used.
- **2026-09-26**: **Team pages and team leaderboards.** Teams becomes a dropdown (Team
  Leaderboards, Team Pages, and all 32 logos by division). `/teams` is an index of every
  team by division; `/teams/:teamId` is rebuilt as one long page (header with EPA strips,
  season trend, players, team stat strips, rank table, passing by depth on a field,
  running by lane, personnel formations, depth chart as a formation, schedule, staff) in
  two columns balanced by measurement; `/teams/leaderboards/:tab` has eight tabs plus
  Custom. New tables `team_game_stats`, `team_personnel`, `team_staff` and `teams.color`
  (migration `177a7137df5c`, RLS on), `app/team_stats.py`, `GET /teams/stats` and
  `GET /teams/{id}/breakdown`, `pipeline/ingest_team_stats.py` (Wednesday job) and
  `pipeline/ingest_staff.py` (daily, from `data/staff/team_staff.csv`), and an `FTN` feed
  in `pipeline/seasons.py`. Frontend: `components/team/`, `hooks/useTeamStats.js`,
  `utils/teamStats.js`, `constants/teamStats.js`, `pages/TeamsIndex.jsx`,
  `pages/TeamLeaderboards.jsx`. Removed `pages/Teams.jsx` and `hooks/useTeamLeaderboard.js`
  (`useTeam` moved to `useTeamStats.js`); the old `/teams/leaderboard` endpoint is left in
  place, uncalled.
- **2026-09-24**: **The player leaderboards rebuilt as one page.** The fourteen M12 boards
  (four areas crossed with four lenses) become `/leaderboards/:tab`: five **preset tabs**
  (Fantasy, Usage, Efficiency, Expected, Tracking), a **Custom** tab, and a **position
  group** control (QB, RB, WR, TE, WR/TE, RB/WR/TE, All; default RB/WR/TE) that stays put
  across tabs. Every stat has one home tab, FPPG leads every preset, and seven stats that
  sat on no board get one (FP per route run, FP per carry, fumbles, fumbles lost, drops,
  drop rate, passer rating when targeted); Next Gen's own CPOE, catch rate, intended air
  yards and air-yard share stay off. **Edit Columns** opens a slide-out that adds, removes,
  searches and drag-reorders, live. Every tab is served by `/stats/intelligence` with
  percentiles for **every stat in the position group**, so a column change sends no
  request (measured: three edits and a drag, zero requests). New
  `constants/leaderboards.js`, `components/leaderboard/` (`LeaderboardTabs`,
  `PositionGroupPicker`, `ColumnEditor`); `pages/LeaderboardView.jsx` rewritten;
  `constants/boards.js` keeps only Insight, Schedule and the hidden sections, and
  `NAV_GROUPS` gains a Leaderboards dropdown. `components/BoardTabs.jsx` and
  `components/ui/MegaDropdown.jsx` removed. The old paths redirect to the matching tab and
  group with their filters (`LegacyBoard` in `App.jsx`), so saved views survive; the home
  page's and player page's board links point at the new paths. Frontend only: no
  migration, no API change. Follow-ups the same day: Scoring moved into the filter row
  beside Team; the menu's tab descriptions rewritten; the Timeframe button names its weeks
  ("Week 2", "Weeks 1, 2") instead of counting them, and two bugs there fixed (Clear
  wrote `weeks=[object Object]` into the URL, and early in a season weeks 1-2 were
  labelled "Last 4"); and the Edit Columns panel rebuilt as board-plus-library, the
  option picked from four mockups.
- **2026-09-24**: **The player page takes the leaderboard's five tabs.** Season Stats' three
  boards (Fantasy / Production / Advanced) become five rows, one per leaderboard tab, from
  the same presets (`seasonBoards()`); the ten-stat headline and the plain row labels are
  unchanged. The career table and the game log each get their own tab bar, Custom tab and
  Edit Columns (`TableViewBar`, state in `hooks/useTableView.js`, in the URL as
  `?career=`/`?log=` plus `_cols`), defaulting to Fantasy and Usage, with their fixed lead
  blocks kept and those stats left out of their tabs. `CAREER_GROUPS`, `GAMELOG_GROUPS` and
  `SEASON_BOARDS` are gone. Backend: `StatLineOut` gains the stored columns the game log
  was missing (first downs, sacks, PFR charting, most of Next Gen, the first-down expected
  components); additive, no migration. `ColumnEditor` takes `exclude`, `boardTitle` and
  `subtitle`; `LeaderboardTabs` takes `onSelect` and `size`. Option 2 of three mockups.
  Same day: the career and game log get the player page's own Fantasy tab per position
  (QB: CMP, ATT, PASS YD, PASS TD, INT, CAR, RUSH YD, YPC, RUSH TD; RB: CAR, RUSH YD, YPC,
  RUSH TD, TGT, REC, REC YD, REC TD; WR and TE: TGT, REC, REC YD, Y/TGT, Y/REC, REC TD), and
  the career's lead block gains Snap% to match the game log's.
- **2026-09-22**: **Response cache on the three uncached home-page endpoints.** Production
  started returning 502s and 503s on data endpoints while `/health` stayed up, the Disk
  IO starvation pattern again. Measured locally with the app's engine caches warm, one
  home-page visit still touched about 14,000 Postgres pages (~110 MB), all of it from
  `/stats/scatter` (~27 MB), `/stats/compare` (~24 MB) and four `/stats/leaderboard`
  calls (8 to 21 MB each), none of which were cached. New `cached_response` in
  `app/cache.py` stores each endpoint's encoded JSON body keyed on its query string and
  the data version; the same visit now touches none of those pages once warm. Bodies are
  byte-identical to the uncached endpoint, checked against `main` for every home-page
  call. New `tests/test_response_cache.py` (8 tests); 387 backend tests pass.

- **2026-09-22** — **Home page polish.** Four fixes. `GET /games/scoreboard` now returns
  a `records` map per window (`_season_records()` in `routers/games.py`) and the scoreboard
  shows each team's record beside its abbreviation. Expected vs Actual gets plainer copy and
  draws its par line in a new `--plot-rule` token — ⚠️ it used `--border-strong`, which is a
  glass *edge* and near-white on the light theme, so the line was invisible there; measured
  3.51:1 on dark and 10.80:1 on light now. The featured head-to-head becomes Jalen Coker
  against Tetairoa McMillan, two receivers on one offence, with 96px headshots and a
  **route-shaped axis set** (PPG, expected, targets, RTE%, red zone targets, ADOT, YPRR,
  TPRR) in place of the rushing axes the old committee pairing needed — the axes follow
  the matchup, not the other way round. Trending Players' headshots go to 56px, and its
  identity column to 215px so the longest name still clears the ellipsis. And
  `Layout.contentWidth()` becomes the single owner of the content column's width, read by
  both `<main>` and the credit bar, which fixes a footer that stayed at 1,280px after the
  home page moved to 1,560px. Verified aligned on `/`, `/teams`, `/fantasy/all`,
  `/insight/sos` and `/schedule/games`. 379 backend tests pass.

- **2026-09-22** — **The home page rearranged, and its arrangement made data.** The page
  ran 3,893px with 3,515px of that in one column and 445px in the rail. Every card's height
  was measured at nine column widths, four arrangements were built behind a `?layout=`
  switcher, and the two-column one with the boards moved into the rail was chosen: container
  1,560px, columns 983/561, **2,855px (27% shorter)**, and the rail carries real weight
  (1,591px) instead of one card. The others measured 1,970 (three columns), 2,667 (a
  full-width Trending Players over two) and 2,139 (the same hero over three); all are in git
  history. `constants/homeLayout.js` holds the result, `pages/Home.jsx` builds a keyed
  `cards` object and renders it, and `<main>` drops its 1280px cap on `/` so the page can own
  its width. Stacking to one column below 1,200px was tried and dropped: it avoids at most
  78px of sideways scroll on one card and costs ~2,100px of page height.

- **2026-09-22** — **Trending Players, and one plot for expected vs actual.** The Week
  Standouts card becomes `components/home/TrendingPlayersCard.jsx`: four stats per pick,
  **chosen per pick** rather than by position, with the change stated as an arrow and a
  delta instead of drawn as a dumbbell. A pick names its own basis (`TRENDING_BASIS`) —
  the same player last week, a teammate the same week, or no change at all and the
  season's positional ranks — so a back who took a job and a quarterback who has simply
  been good can share a card without either being misdescribed. The two rail signal cards
  are replaced by `components/home/ExpectedActualCard.jsx` in the wide column: the league
  as a faint cloud from `/stats/scatter`, par as the diagonal, the picks as headshots on
  collision-avoiding leaders, and the cause of each gap in a `StatTooltip` derived from
  the stored expected components. New `formatDelta()` in `utils/format.js` (a share moves
  in **percentage points**, not percent). No backend, migration or pipeline change: every
  number already had an endpoint. ⚠️ The sticky rail now holds only the scoreboard.

- **2026-09-21**: **The rebrand reaches the server and the docs.** The September 20 pass renamed
  every user-visible string in the frontend; this one covers what it did not reach. User-facing:
  the FastAPI app's title and its root `service` field (both render on the public `/docs` page),
  and `app/rankings.py`'s blend label, which is the board name the Draft surface shows once that
  section is un-hidden. Developer text: the READMEs, `render.yaml`, `docker-compose.yml`,
  `.env.example`, the workflow comments and every design doc. The standalone Word write-up is
  renamed to `Second-Level-Technical-Walkthrough.docx`, its own five mentions included.
  ⚠️ **The infrastructure identifiers are deliberately unchanged**: the Render service
  `gridiron-api`, the Postgres role/database `gridiron`, `gridiron_test`, and the `gridiron.*`
  localStorage keys. Each is a name two systems have agreed on, so renaming one is a coordinated
  migration rather than a rename, and none of them is visible to a reader. The two
  `docs/GridironIQ-*.xlsx` files keep their names for now because they had uncommitted edits.
  ⚠️ `config.py`'s `cors_origin_regex` still hardcodes the `gridiron-` Vercel prefix, which is
  the one rename that has to happen **with** the domain change rather than before it.

- **2026-09-20**: **The Second Level rebrand, wired in.** `components/Brand.jsx` replaces the
  placeholder arc-and-dot `BrandMark` that lived inside `Layout.jsx`; the header lockup is now a
  link to `/`. New `public/favicon.svg`, `apple-touch-icon.png` and `icon-512.png`, and the page
  title becomes "Second Level | Fantasy Football Data". Every user-visible "GridironIQ" string is
  renamed (17 across 16 files), including the **CSV download filenames**, which were `gridironiq-*`
  and are now `second-level-*`. ⚠️ **The `gridiron.*` localStorage keys are deliberately unchanged**
  (`gridiron.theme`, `gridiron.scoring`, `gridiron.mock`, `gridiron.styleguide.draft`): renaming a
  storage key does not migrate it, it silently resets every existing visitor's theme, scoring and
  in-progress mock draft. The full vector identity lives in `brand/second-level/`.
  The header lockup is **stacked** (mark over wordmark) at the artwork's own ratios; the wordmark's
  cap is floored at 9px because the canonical ratio puts it near 5px at header scale, and the
  tracking is solved from the target width so the lockup still spans what the artwork specifies.
  ⚠️ **The credit bar is no longer fixed.** It sits in normal flow at the end of the page, which
  removed both the reserved-height coupling in `Layout.jsx` and the measured-copy-length budget,
  and is what made room for the `SlashLockup` in it. It is a **`glass-card` constrained to the
  content width**, not a full-bleed band, so its edges line up with the boards above it. The
  bespoke `.glass-footer` rule is deleted.
- **2026-09-18**: **The pipeline's connection pool is bounded** (`pipeline/db.py`).
  It had been running SQLAlchemy's defaults, up to 15 connections, against the same
  free-tier session-mode pooler `backend/app/database.py` caps itself to 5 for, and that
  is what failed the scheduled run that morning: `(ECHECKOUTTIMEOUT) ... after 15000ms in
  Session mode`, 35 seconds in, on `ingest_teams.py`. Now 2 + 1, since every ingest is
  serial, with `pool_recycle` matching the backend and a retried first connect mirroring
  `scripts/migrate.sh` (`PIPELINE_CONNECT_ATTEMPTS`, `PIPELINE_CONNECT_RETRY_DELAY`; it
  still raises once they are spent). The comment in `app/database.py` had said the cap
  "leaves headroom for the pipeline", which was true of the backend and never enforced on
  the pipeline itself. Alongside it, `.github/workflows/pipeline.yml` gained
  **`needs: roster`** on the stats job plus a `!cancelled()` guard on its `if`, after a
  manual dispatch ran both jobs together and both died on a statement timeout: the crons
  had been staggered to keep them apart, but `workflow_dispatch` matches both. The guard
  is required because the roster job is skipped on the Wednesday stats cron, and a job
  needing a skipped job is skipped too. Finally `load_stat_keys()` takes the seasons
  being ingested: unfiltered it sequentially scanned all 98,186 rows of `player_stats`,
  once per enrichment script, to filter a feed covering 379 of them, and that is what
  timed out the stats chain even running alone. 5,802 buffer pages to 106. See §9.
- **2026-09-18**: **A fixed credit bar** (`components/Footer.jsx`, `.glass-footer` in
  `index.css`, mounted in `Layout.jsx`). One line naming the feeds every number on the
  site comes from, the NFL's ownership of its own marks, a disclaimer of affiliation,
  and `SecondLevelFF@gmail.com`. Three things are measured rather than guessed: the
  bar's height at each breakpoint (37 / 57 / 157px), which sets `main`'s `pb-*` steps
  and is why it goes back into normal flow below `sm`; and the link colour, since
  `--accent` measures 2.44:1 on the light theme's surface and `--faint` 2.64:1, so the
  bar is `--muted` text with `--fg` links on a `--muted` underline. The shell became a
  flex column so a short page still pushes the bar down.

- **2026-09-17**: **Four small surface fixes.** The week rail dropped its state words
  ("final" / "live" / "priced" / "no line") and kept the meter and the hover text, which
  already said it; an unpriced game card dropped its "no line yet" caption the same way,
  leaving the empty bar to say it. `SLOT_ORDER` gained **Wednesday Night** at the top, so the two 2026
  Wednesday games head their slate instead of landing in "Other" below Monday. The
  player page's game log now covers the **whole season**: `buildSeasonLog()` in
  `GameLog.jsx` merges his stat lines onto his team's fixtures, so weeks still to come
  are rows of dashes and the bye is a greyed row. And **My Players** on the Command
  Center shows each value's percentile at that position beneath it, through the
  `percentiles=` param the boards already use.
- **2026-09-16**: **A writing rule, no em dashes.** Anything added to this file, or
  written anywhere else in the project, avoids the em dash because it reads as
  AI-generated. The rule lives under "Writing" in `CLAUDE.md`, and the maintenance list
  above now points to it. The same day, every em dash the site renders was replaced
  (about 120 strings across the frontend, the metric registry and both availability
  tables). Existing entries in this file were left as they are.
- **2026-09-15** — **Command Center: the scoring pill, and My Players rebuilt.** The
  "Scored in PPR · Change →" readout was a link to the leaderboard — the page's one
  global setting was the only thing you had to leave the page to change, and it
  re-prices every number on it. It is now `components/ScoringPill.jsx`, writing through
  `useScoring` (default still out of the URL, non-default still in it, still mirrored to
  `localStorage`). **My Players** gained the seven columns that make it a board rather
  than a glance — FPTS, FPPG, FOR, OPP%, TGT%, RTE%, RUSH% — and that moved it off
  `/stats/leaderboard`: **FOR has no stored column**, so the card is served by
  `/stats/intelligence`, where the watchlist is an output filter applied *after*
  scoring and a starred player's percentile still means "against his whole position".
  `include_unqualified` is passed so a starred player who missed games stays on his own
  card. Seven stat columns do not fit the 300px sticky rail, so the card moved to the
  wide column beneath Week standouts — the one deviation from M10's "watchlist is rail
  reference" layout, and an easy one to undo.

- **2026-09-15** — **Schedule tab redesign** (directions A and F+E from the mockups).
  **Games** is a slate of cards grouped by kickoff slot rather than a flat table: the
  old board hid the slot (a reader parses a week as Thursday / Sunday early / Sunday
  late / Sunday night / Monday and had to reconstruct that from timestamps), buried the
  implied totals in a shared "Implied A/H" cell, and gave a 52.5-point shootout the same
  visual weight as a 40.5-point slog. The week `<select>` became a **rail** carrying
  played/priced state per week, and the page opens on the first unfinished week instead
  of all 272 fixtures — resolved client-side and kept out of the URL, so a shared link
  carries a week only when the sender picked one. Across weeks it groups by week, which
  is what makes `?week=all&team=12` a readable single-team season. **Vegas** lost its
  Players/Games toggle for one scroll — `TeamEnvironmentRail` (every offence, one bar,
  ranked by implied total) over `OffenseCard`s (the same offences with their players as
  chips). Losing the toggle *was* the fix: the players view ranked ~300 rows on 32
  distinct values, so it opened with twelve San Francisco players in a row. New
  `components/schedule/`; no API change, since `/games` already carried logos and
  implied totals. Two colour bugs caught and now recorded as project rules: Tailwind's
  `/opacity` modifier renders **transparent** on this project's `var(--token)` colours
  (half of every split bar was invisible), and a solid `--accent` fill measures 2.83:1
  against white text in the light theme.

- **2026-09-15** — **Launch trim.** Four cuts and one fix, all frontend; no migration, no
  API change. **Custom scoring is gone**: the picker offers only PPR / Half / Standard /
  TE-Premium, and `parseScoring` now *normalises* rather than parses, so a
  `ppr:te_rec=1.5` left in an old link or in `localStorage` resolves to its bare preset
  instead of showing "PPR" over a table priced as something else. **League profiles went
  with it** (`LeagueProfileBar`, `useProfileSync`, `useLeagueProfiles`, the account
  menu's profile list) — a "profile" whose whole contents is one of four presets is a
  name for something that already fits in a dropdown; the `/me/league-profiles`
  endpoints still stand, uncalled, so reinstating them is a frontend change alone.
  **VORP is retired everywhere** — the `/insight/vorp` board, the four `vorp*` columns on
  every fantasy board, the player page's Value group and Insight tile, and the two
  scatter presets built on `vorp_ppg` (dropped rather than re-axised: the builder is
  curated, and picking a replacement y-axis to keep the slot filled is the arbitrary
  pairing the curation exists to prevent). That left `LeagueControl` driving nothing
  visible — replacement level was its only consumer — so the league-size and
  starting-lineup editor went too, and `useLeague` is now a constant. **Draft and Explore
  are hidden**: removed from the nav *and* redirected to `/` via `HIDDEN_SECTIONS`,
  because an un-linked section still has bookmarks and search results. Bundle: 1,217 kB →
  684 kB, since those pages are no longer imported. Finally, **the nav dropdowns were
  finicky and now are not** — new `hooks/useHoverMenu.js`: the menus closed on the same
  frame the pointer left the trigger, and sat 6px below it across a gap belonging to
  neither element, so the natural diagonal toward an item lost the menu twice over. A
  ~260ms cancellable grace period, the offset moved from margin to padding on a
  hoverable wrapper, and a registry so an opening menu closes its siblings at once.

- **2026-09-15** — **Scope narrowed to 2009, and the week-bounds trap.** Migration
  `85d024666c8f` deletes the 1999–2008 seasons (52,146 stat lines, 2,646 games) — the M8
  audit's own finding, that those seasons carry a box score and little else, applied:
  targets are unrecoverable 2003–2008 and expected points have no usable receiving side
  until 2009, so a third of the stat lines could not answer a fantasy question.
  `FIRST_SEASON` moves in all three places (`pipeline/seasons.py`,
  `backend/app/availability.py`, `frontend/src/constants/index.js`); the per-metric
  windows are **kept** so widening scope again stays safe. `players` and `teams` are
  untouched (`load_players` republishes every retired player daily, so deleting them
  undoes itself). With `VACUUM FULL` afterwards — the delete frees pages but does not
  return them — the local database went 238 MB → 121 MB and `player_stats` 140 → 44 MB.
  Also: `MIN(week)/MAX(week) WHERE season = …` is now `week_bounds()` in
  `app/seasons.py`, cached, instead of three copies (Insight windows, the trending card,
  the percentile denominator); it read ~110 MB per call for a season in week 1. The
  trending card fell from 117 MB to 0.1 MB on a repeat, and to 45 MB cold once migration
  `1dbc965aa956` added the `(season, season_type, week)` index — the cache alone would
  have left that read live after every pipeline write.
- **2026-09-15** — **Engine cache, after Supabase's Disk IO budget warning.** Measured per
  request on a full local copy: `/stats/intelligence` read ~165 MB of pages and draft
  rankings ~206 MB, almost all of it `fetch_career_efficiency` scanning every earlier
  season of `player_stats` for every request and every scoring config. New `app/cache.py`
  (a bounded LRU keyed on a data version read from `pg_stat_user_tables`) now fronts
  scored windows, week bounds and career totals in `app/intelligence.py`, plus
  `season_summary` and `team_summary`. The career baseline sums raw components once and is
  priced per request, bit-for-bit identical to the old SQL in five scoring configs. Repeat
  requests: Insight board 165 → 0.1 MB, draft rankings 206 → 21 MB, team page 26 → 3 MB; a
  new scoring or league on a warm season 165 → 18 MB. Restricting the baseline to the
  players being scored was tried and abandoned: their older lines sit on ~60% of the
  table's pages. New `tests/test_engine_cache.py` (11 tests).
- **2026-09-15** — **Docs brought current after #25 shipped.** ROADMAP gains the M13 and
  2026-rollover sections and a decision-log entry for hand-loaded routes; its data table
  and `docs/design/M8-historical-depth.md` no longer call the participation feed ended; the
  M10 design note records the retired outlook mode and the scoreboard redraw; CLAUDE.md's
  status list and test count (367) are current. Production routes for 2026 Week 1 were
  loaded from a local machine (282 stat lines). Deleted `frontend/ARCHITECTURE.md`, a
  stale copy of this file last updated at M6.4 that nothing linked to.
- **2026-09-15** — **Command Center, Week 1.** New `components/home/StandoutsCard.jsx` takes the
  top slot: five hand-picked players (`WEEKLY_STANDOUTS`) and one week of usage with each
  value's positional rank as a `FinishChip`. `TrendingCard` is live-only now — its preseason
  outlook mode and `OPPORTUNITY_OUTLOOK` were removed. The scoreboard rows are one line per
  game with the date above the score or kickoff and team logos, from new column
  `teams.logo_url` (migration `d4c8e1f07a3b`, filled by `ingest_teams.py`, served on every
  game as `home_logo_url` / `away_logo_url`). The head-to-head table is now
  `components/player/MarginTable.jsx`, shared with the player page. Last Week's Scoring gains
  a FLEX tab and touchdowns in its stat line; the signal cards and head-to-head carry 2026
  Week 1 picks.
- **2026-09-14** — **In-season routes + the Vegas default week.** New `pipeline/ingest_routes.py`
  loads routes run from a hand-supplied weekly charting export in `pipeline/data/routes/`
  (gitignored — licensed data, public repo; production is loaded locally), writing
  `routes_run` and `route_participation` over dropbacks and re-deriving TPRR/YPRR; the
  registry's routes-per-game and FP/RR follow at query time. `ingest_usage.py`'s
  `derive_route_rates` is now public and runs for snap seasons too. `openpyxl` joins the
  pipeline requirements. The week clock moved into `app/seasons.py`
  (`newest_played_week` / `next_unplayed_week`), and the Vegas board opens on the same
  "next" week as the scoreboard.
- **2026-09-14** — **2026 season rollover.** `/games/scoreboard` now calls a week "last" once
  *most* of its games are final and "next" the first week after it, so Monday of Week 1 reads
  Week 1 / Week 2 instead of Week 1 twice. New `utils/qualify.js` scales the home page's and
  the scatter builder's minimum-games floors to the weeks played. The signal cards and the
  featured head-to-head pin to `SIGNALS_SEASON` (2025), the season their hand-picked players
  describe. Two M12 regressions fixed on the way: `InsightView` referenced an undefined
  `lastWeeks` and crashed every board it serves, and six retired board paths — still linked
  from the home page and player page — rendered a blank app; they redirect via
  `RETIRED_BOARDS` in `App.jsx`. No migration.
- **2026-09-12** — **M13: five-step finish colours.** `FinishChip` goes dark green → light green →
  yellow → light red → dark red; the old single "outside" tier splits at one league's worth of
  ranks past the starting line. Frontend only.
- **2026-09-12** — **M13: position-aware finishes + new radar slices.** `FinishChip` now tiers by
  how deep the league starts each position (mirroring `replacement_ranks` without the bench)
  instead of one league-sized tier for everyone, so QB22 and TE22 read as unstartable. The
  season radar's slices were redrawn per position, with one new registry composite,
  `fantasy_points_per_carry`. The player header's dated depth-chart badge was removed.
- **2026-09-12** — **M13: finish chips.** New `components/player/FinishChip.jsx` colours every
  positional finish on the career table and the game log by league-sized tiers, and the game
  log's Finish column moved next to Pts. Frontend only.
- **2026-09-12** — **M13: game log by position.** The game log gets its own column lists
  (`GAMELOG_GROUPS` in `constants/playerPage.js`, split from the career table's) with a new
  Advanced group per position, and a **weekly finish** column: `/players/{id}/stats` now
  returns `position_rank` / `pool_size` on every line, computed by `_weekly_finishes` in
  `routers/players.py` as one window query in the request's scoring. `StatLineOut` gains the
  six stored columns the new groups read (contact yards, RYOE, bad-throw rate, receiver
  drops, intended air yards). New test `backend/tests/test_weekly_finish.py` pins ties,
  the position-only pool, and re-ranking under a different scoring. Also corrected a wrong
  M13 claim: Y/REC, Y/TGT and YPRR are stored per game, so they are no longer re-derived.
  **No migration.**

- **2026-09-12** — **M13: season headline + board rows.** The season-stats card becomes a
  ten-stat headline with positional ranks over the three boards as stacked rows sharing one
  scrollbar (`components/player/SeasonStatGrid.jsx`; the per-position lists are
  `HEADLINE_STATS` in `constants/playerPage.js`). Backend: `/stats/intelligence` gains
  `ranks=`, served by a new `PercentileIndex.ranks_for_row` in `app/percentiles.py` from the
  pools percentiles already use, and one new registry composite,
  `fantasy_points_per_route_run` (`fantasy_points/routes_run`, so it follows the league's
  scoring and exists wherever routes do). New pure unit test
  `backend/tests/test_positional_ranks.py` pins rank direction, ties and pool
  qualification. **No migration.** Also: the percentile panel's bullet lost its quartile
  bands, and the game log moved directly under the career table.

- **2026-09-07** — **M13: the player page rebuilt.** One new backend module (`app/career.py`)
  and one new endpoint (`GET /players/{id}/career`) — season by season with each season's
  finish among the position, re-ranked in the caller's scoring, on two deliberately
  different pools (total points ranks everyone who played; per game ranks only players who
  qualified). **No migration and no new stored column**: everything else the page needs was
  already reachable, and the season row now comes from `/stats/intelligence` because that is
  the only endpoint carrying both the stored columns and the query-time ones (VORP) *plus*
  percentiles — which also means a comparison's two players share one request and therefore
  identical pools. Frontend: a new `constants/playerPage.js` (every position-specific column
  list on the page, in one place) and `components/player/*` — career table, season stat grid,
  season radar, percentile ladder, head-to-head, compare radar, compare picker, game log.
  `StatTooltip` gained an overridable `hint`, since nothing on this page sorts. ⚠️ The rebuild
  **orphaned** `components/InsightPanel.jsx`, `components/charts/{FantasyTrendChart,
  UsageTrendChart,TargetDepthChart}.jsx` and the `SUMMARY_STATS` / `GAMELOG_COLUMN_SETS`
  constants — the old page was their only caller. They are left in place, not deleted:
  re-homing the M4 usage and target-depth charts is a decision, not a cleanup.

- **2026-09-06** — **Migrations automated, on the second attempt — confirmed live in
  aa60162.** The build log named the real cause, and it was not the one guessed here:
  not egress, but `ECHECKOUTTIMEOUT` — the build reached Supabase and could not check
  out a connection from its session-mode pooler. A build runs while the previous version still serves,
  and SQLAlchemy's default pool is fifteen connections. `app/database.py` is now capped
  at five, and `backend/scripts/migrate.sh` retries the transient case while still
  exiting non-zero on a genuine failure.
- **2026-09-06** — **Migration automation attempted and reverted.** `alembic upgrade
  head` in Render's build command failed the build ("Exited with status 1") and was
  rolled back the same day — a broken deploy path is worse than the manual step it was
  replacing. The failure also exposed a verification error worth remembering: the
  deploy was reported here as succeeding because `/health` returned 200 and the metric
  count was right, but that was the *previous* build still serving, which is exactly
  what a failed build is supposed to leave running. **Checking that a deploy worked
  means checking the deploy, not the endpoint.** `render.yaml` now records what was
  ruled out and what to try next.
- **2026-09-06** — **Migrations run on deploy.** `render.yaml`'s build command gained
  `python -m alembic upgrade head`. There had never been a migration step, so every
  schema change was applied to Supabase by hand and nothing failed loudly if someone
  forgot — the deploy went out against a schema missing its columns and every query
  500'd. `preDeployCommand` would be the right hook but is paid-only, so the build
  command is the free-plan alternative Render's own docs point to. Verified locally:
  the command runs from `rootDir`, is a no-op at head, and exits non-zero on a bad
  connection so a failed migration aborts the deploy.
- **2026-09-06** — **M11 + M12 deployed, and the docs caught up.** Merged as #23; the
  three migrations were applied to Supabase by hand *before* the merge, because
  `render.yaml` has no `alembic upgrade head` and never has — worth fixing, since every
  future schema change carries the same manual step. Production backfilled in four
  chunks. Documentation pass: the file map still described the pre-M12 world (17 boards,
  five dropdowns) and seven M12 components existed only in this changelog, never in the
  map a newcomer reads; `docs/ROADMAP.md` had no M11 or M12 entry at all.
- **2026-09-05** — **Trailing-window shortcuts, and the tiers are Area / Board.**
  "Last 4" and "Last 8" live inside the weeks picker and resolve to the last four or
  eight weeks *actually played*, read from `/games/weeks` — the one thing the removed
  rolling preset did that a bare week grid cannot, since mid-season the reader would
  otherwise have to know what week it is. The button reads "Last 4" when the selection
  matches that window and the week count otherwise.
- **2026-09-05** — **Two-tier board tabs, multi-select position, one timeframe control.**
  `BoardTabs` becomes phase-then-board: the second row never holds more than four items,
  nothing scrolls sideways, and the active phase is stated rather than inferred. The
  position filter is now a multi-select popover (`components/PositionFilter.jsx`) backed
  by a new `positions` parameter on both ranked endpoints — pools stay per position, so a
  tight end shown beside receivers is still ranked among tight ends. The rolling
  timeframe presets are gone: they were a second way to ask what the weeks picker already
  answers, and two controls for one choice invited the meaningless combination of both.
- **2026-09-05** — **In-page board tabs, instant tooltips, Insight boards aligned.**
  New `components/BoardTabs.jsx` puts all fourteen boards one click from each other
  without returning to the header — grouped by phase, the same map the nav menu teaches.
  New `components/StatTooltip.jsx` replaces the native `title` attribute, which waited
  about a second and rendered in OS chrome: the one place a stat is explained looked
  like a system error and arrived after the reader had moved on. It now shows in 90ms
  with the full label, the definition, the season window where a metric has one, and the
  hint that the header sorts. The four Insight boards gain sections and percentiles and
  drop their value tinting, so every ranked table in the product now behaves the same.
- **2026-09-05** — **Rushing and Receiving boards built out.** Rushing gains a fourth
  board (**Advanced** — Efficiency / Contact / Next Gen Stats), cut along the coverage
  seam like Passing: yards before contact measures the offensive line, yards after
  contact measures the back. Receiving goes the other way — **Advanced and Opportunity
  merge into one 26-column board**, because for a receiver the usage columns and the
  tracking columns answer the same question and splitting them meant flipping tabs to
  read one row. Two new derived metrics, `yards_per_carry` and `catch_rate` (the plain
  one, 1999+ and every player — NGS's catch % starts in 2016 and only ranks players it
  qualifies). The `insight` flag is now derived from a board's columns rather than set
  by hand. ⚠️ Fixed `epa_per_play`: `epa` totals all three phases but the denominator
  was attempts + carries, so a receiver's season was divided by his jet sweeps — Justin
  Jefferson's 2024 read 33.51 EPA per play. Targets added; the cost is inheriting the
  2003-2008 target blackout.
- **2026-09-04** — **Only percentiles carry colour on the player boards.** `signed` is
  now empty on all 12: a tinted value competes with the percentile beneath it for the
  same meaning and loses, since the percentile is the one calibrated to the position.
  The three Insight boards keep it — there the sign *is* the finding. Also fixed
  `useMetrics` caching the registry with `staleTime: Infinity`, which made every metric
  added during a tab's lifetime render as its raw id with an unrounded value; and
  `formatStat` now rounds when it has no format spec rather than printing the float.
- **2026-09-04** — **Passing boards finished.** Production gains raw `completion_pct`
  and drops sacks; Efficiency reordered and Y/A + Y/C cut to one decimal; NGS expected
  completion % moved into the Expected section. Advanced repeats the Efficiency block
  (the board exists to explain those numbers) and reorganises into Efficiency / Ball
  Placement / Pressure. **Passing Opportunity deleted** — two columns, one of which
  described a change in share the position barely has. Value tinting (`signed`) cleared
  on both passing boards: only percentiles carry colour there.
- **2026-09-04** — **Leaderboards menu, phase-first.** The three nav dropdowns
  (Fantasy / NFL Production / Opportunity) become **one "Leaderboards" tab** opening a
  Baseball-Savant-style mega menu: a column per phase (Passing / Rushing / Receiving /
  All), listing the board types inside it — because people arrive wanting receivers and
  *then* choose a lens. New `components/ui/MegaDropdown.jsx`; `LEADERBOARD_MENU` in
  `constants/boards.js`. **Routes are deliberately unchanged** and still grouped by type
  (`/nfl/receiving`): a route is what a saved view stores, and this is a presentation
  change. Passing Production split in two — **Production** (19 cols, answers to 1999)
  and a new **Passing Advanced** (13 cols, NGS 2016+ / PFR 2018+), cut along the
  coverage seam so neither board is half-empty on an old season. New `yards_per_attempt`
  and `yards_per_completion`. ⚠️ Also fixed a latent bug: `RATE_METRICS` was never in
  `ALLOWED_METRICS`, so every `per`-based metric — `epa_per_play` since M10 — rendered
  a column whose header 400'd when clicked.
- **2026-09-04** — **M12 board tuning.** `/fantasy/all` and `/fantasy/passing` re-columned
  to spec; new `dropbacks` composite (attempts + sacks, 1999+) now that sacks are stored.
  `fixedPosition` hides the Position filter on boards that are about one position — the
  three passing boards are QB-only and also ignore a stale `?position=`. Scoring and
  league size merged into one **League Settings** card (`components/LeagueSettings.jsx`,
  with `bare` variants of both controls) across all five pages that showed the pair.
  Position tags moved ahead of the team and now use the draft room's `--position-*`
  colours, so team codes align down the column. Value columns (VORP family, points over
  expected) no longer tint positive/negative — `signed` is for metrics whose *sign* is
  the finding, and VORP is negative for most of the league by construction.
- **2026-09-03** — **M12 follow-up.** `LeagueConfig.bench` — bench spots now drive
  replacement level, which moves WR replacement from WR42 to WR74 in a 12-team league
  with six bench spots and reorders VORP rather than rescaling it. Multi-week selection
  on both ranked endpoints (`weeks=3,7,12`), with a portalled week-picker popover
  (`components/TimeframeFilter.jsx`) replacing the single-week `Select`; the "Sort by"
  picker is gone, since headers sort. `PERCENTILE_POSITIONS` withholds a rank where the
  ranking is meaningless (passing among non-QBs, rushing among receivers) and the UI
  shows a dash. `useUrlState` now accepts an updater function.
- **2026-09-03** — **M12: Player Leaderboards.** The 17 old boards are replaced by **12**,
  in three nav groups (Fantasy / NFL Production / Opportunity × All / Passing / Rushing /
  Receiving), generated from a stat taxonomy Nate categorized. Columns are grouped into
  **sections** that render as a spanning header row, and every value carries its
  **percentile within that player's own position for that season** as a sub-value —
  new `app/percentiles.py`, served by both `/stats/leaderboard` and `/stats/intelligence`.
  Six boards route through the intelligence endpoint because they carry a query-time
  column (VORP, buy/sell, usage trend). Added a **team filter** to both endpoints, which
  narrows output only. Nineteen new stored columns (migration `a91f3c5e7d02`): first downs
  and sacks from `load_player_stats` (1999+, in the feed all along), expected first downs
  and completions from `load_ff_opportunity` (2009+), and ten Pro Football Reference
  advanced columns (2018+) via a new `pipeline/ingest_pfr.py`. `StatTable` gained sections,
  percentile sub-values and centre alignment.
- **2026-09-01** — **NaN guard at the write boundary.** `pipeline/db.py` gained
  `scrub_non_finite()`, called by both `upsert()` and `replace_scoped()`, coercing every
  NaN and ±Infinity to NULL before it reaches Postgres. `load_player_stats` publishes
  ~305,000 NaNs (`target_share`, `air_yards_share`, `wopr`, all in 1999–2008) and six
  infinities; the M8 availability mask had been catching all but one of them by
  coincidence, and the survivor — Steve Bono, 1999 week 9 — made `AVG(target_share)`
  return NaN for the entire table. Migration `b3f81a5c2d47` scrubs every float column on
  `player_stats` as a one-off data fix so production gets it too. New test file
  `tests/test_non_finite_scrub.py` (9 tests, 354 total) parses db.py's AST to find any
  function that mutates a table without scrubbing first.
- **2026-09-01** — **M11: Next Gen Stats.** Added 23 `ngs_*` columns to `player_stats`
  (migration `e2b7d4a91c60`) fed by a new `pipeline/ingest_nextgen.py`, from nflverse's
  scrape of nextgenstats.nfl.com (`load_nextgen_stats`, 2016+) — separation, cushion,
  YAC over expected, time to throw, aggressiveness, stacked-box rate and rush yards over
  expected among them. The official NGS API is a credentialed club portal, so this is the
  free path and the only one; raw tracking data stays out of reach. 23 registry entries in
  `app/metrics.py`, each carrying a `weight_by` so a stored per-week rate is never
  averaged flat, and a `NEXTGEN` window in **both** availability tables. Added to
  `.github/workflows/pipeline.yml` as the fourth enrichment pass. **Also corrected a
  stale fact**: the participation feed routes are built from is *not* discontinued — it
  lags one season because FTN delivers after the postseason, verified from data (45,184
  rows for 2025, ~5,100 stat lines with routes in every season 2016–2025). The
  `data_ceiling_column` mechanism had kept the app honest while the prose around it went
  stale; `pipeline/seasons.py`, both `availability.py` files and
  `docs/design/M8-historical-depth.md` are corrected. New reference:
  `docs/GridironIQ-stat-inventory.xlsx`.
- **2026-08-30** — **M10: games, trending usage, the Schedule tab, and the Command
  Center rebuild.** Four things that turned out to be one thing: the home page needed a
  scoreboard, which needed the `GET /api/v1/games` endpoint this document had listed as
  a target since the first milestone and nothing had built. Migration `c4e1a72b9f30`
  adds **one** column — `games.kickoff_time`, a naive TIME meaning Eastern. Deliberately
  only one: `weekday` is a pure function of `game_date`, and `stadium` / `espn` have no
  surface asking for them. New: `app/routers/games.py`, `app/schemas/game.py`,
  `app/trending.py` + `GET /stats/trending`, and the `epa_per_play` metric — which
  needed a small generalisation, since `derived` had hardcoded *games* as its
  denominator and a rate per opportunity needs to name its own (`MetricDef.per`).
  Frontend: `Home.jsx` rebuilt as the two-column Fantasy Desk over a new
  `components/home/` family, a **Schedule ▾** nav group (`GamesView`,
  `ScheduleGridView`, and the Vegas board moved from `/insight/vegas`, redirected), and
  `constants/signals.js` — hand-picked cards with a stated expiry. Full design note:
  [`docs/design/M10-command-center-schedule.md`](docs/design/M10-command-center-schedule.md).
  The Trending card
  carries a **preseason mode**: in August there is no trailing window to rank, so it
  shows a hand-picked 2026 opportunity outlook (on/off splits, season trajectories, and
  vacated target share) and switches to the live board on its own once the season has
  something to say. `GET /players` gained a `player_ids` filter to resolve that set in
  one request. 25 new tests. **Shipped to production 2026-08-31** — migration applied to
  Supabase *before* the merge, since `render.yaml` runs no migrations and the new code
  reads the column on every `/games` request. Followed by `ci: actions/checkout@v7` and
  `actions/setup-python@v7`, clearing the Node 20 deprecation warning. Then **CPOE was
  made attempt-weighted** — it had been a flat mean of per-game rates, contradicting the
  project's own "aggregate first, then combine" rule and overstating Drake Maye's 2025 by
  1.42. `MetricDef.weight_by` generalises the fix, and **eight** rate metrics now use it
  (CPOE, passer rating, aDOT, RACR, TPRR, YPRR, Y/TGT, Y/REC) — seven of them exact
  identities returning `Σtotal / Σweight`. Shares stay flat on purpose: "average weekly
  target share" is a real definition, and weighting it would redefine every Insight pool
  built on it.
- **2026-08-26** — **Security: RLS across the whole `public` schema** (`69b660509e58`).
  A Supabase linter alert (`rls_disabled_in_public`) turned out to be accurate and
  under-stated. `8f73b5b2b1a1` had locked the account tables and exempted the NFL ones
  as "public read-only reference data" — but Supabase's default privileges grant the
  publishable `anon` key **ALL** on tables in `public`, so read-only was never true of
  the privileges, only of our intent. Probing production with the bundle's own anon key
  showed `player_target_depth` (214,889 rows), `player_rankings` (4,390) and
  `depth_chart_entries` (904) fully exposed, while the original four tables were
  protected by RLS someone had enabled **in the dashboard** — which is why nothing was
  visible locally, and why the three tables created after that click were missed. The
  migration enables RLS and revokes `anon`/`authenticated` on all seven NFL tables plus
  `alembic_version`, and revokes the *default* privileges so a future table is not
  exposed merely by existing. `tests/test_rls.py` was inverted accordingly: it no longer
  pins the reference tables as exempt, and now enumerates the schema so a table added
  without RLS fails the suite.

- **2026-08-23** — **M9 follow-up: the mock draft became a board** (§4). The room now
  leads with a Sleeper-style grid — teams across, rounds down, every pick in its cell,
  tinted by position — with the player pool and roster beneath it, because the questions
  a drafter has mid-draft are spatial and a "recent picks" feed answered none of them.
  Position colour arrives as four new `--position-*` tokens aliasing already-validated
  series hues, plus `--cell-tint` / `--cell-tint-edge`, which differ per theme because a
  hue mixed with `transparent` darkens over a dark surface and lightens over a light
  one — one percentage genuinely cannot serve both. Measured after: cell text 5.0–10.7:1
  in both themes. The roster panel became real lineup slots with the empty ones visible,
  and the position filters now count slots filled rather than players held.
- **2026-08-23** — **M9: the draft surface** (§4, §5, §6, §7). A fifth nav dropdown,
  **Draft ▾**, holding Rankings, the Mock Draft room, and the Value Board moved out of
  Insight (`/insight/draft` redirects). Rankings defaults to the market rather than to
  us, with our expected-VORP valuation as a column beside it. "Consensus" is now a
  **blend** of every expert board held — each densely re-ranked before averaging, so a
  400-name board cannot outvote a 150-name one — and the blend is **anonymous by
  construction**: `app/rankings.py`'s source registry is fail-closed, so a paywalled CSV
  dropped into `pipeline/data/rankings/` reaches nobody by name. Users can upload a
  board (strict CSV, unmatched names reported with their ranks rather than dropped) or
  build one in a drag-and-drop editor; both need an account, while *reading* every board
  does not. The mock draft runs client-side against bots whose reach and fall come from
  the consensus's own disagreement rather than from ADP, which no free source publishes,
  and is graded server-side on expected VORP. Four RLS-locked tables (`0fd5c30c9287`),
  two new pipeline entry points (`ingest_expert_boards.py`, `ingest_rankings.py
  --weekly`, the latter deriving its week from the schedule), and a fix for a **latent
  import cycle** that made `import app.custom_metrics` fail unless `app.metrics` had been
  imported first. In-season the page becomes a weekly board; there is deliberately **no
  rest-of-season ranking**, because no free source publishes one and inventing one would
  be a projection wearing a ranking's clothes. See
  [`docs/design/M9-draft.md`](docs/design/M9-draft.md).
- **2026-08-23** — **M8: scope back to 1999, and metric availability** (§4, §5, §6, §7).
  27 seasons instead of six, ~150,000 stat lines instead of 36,000. The ingest was the
  easy half; the work was that **the data does not arrive all at once and the feeds
  report a stat nobody measured as `0`**. Two new mirrored modules
  (`pipeline/availability.py`, `backend/app/availability.py`) hold **measured** windows
  and NULL everything else at ingest: charted passing starts 2006, snaps 2013, routes
  2016–2025, expected points 2009, and targets are unrecoverable 2003–2008 because
  play-by-play names a receiver only on completions. `MetricDef.availability` carries
  the window to the UI, where boards dim unanswerable columns, disable them in the sort
  picker, fall back to a sortable one, and say why (`components/AvailabilityNotice.jsx`,
  `utils/availability.js`). Composite metrics **derive** their window from their inputs.
  Also fixed two bugs the range exposed and that were invisible at 2020 scope: season
  rows took the team from `players.team_id` (Torry Holt's 2004 was a Jacksonville
  season), and the schedule and stats feeds disagree about historical franchise codes
  (`STL` vs `LA`), which had been crediting every Rams stat line from 1999–2015 to the
  wrong defense in SOS — reconciled by `pipeline/franchises.py`, derived from nicknames
  and the schedule rather than a hardcoded list. `teams` now holds 35 rows (OAK, SD and
  STL played seasons in scope); the week picker follows the 17→18 week change in 2021.
  25 tests in `tests/test_availability.py`, including one that fails if the two
  availability tables drift. Full audit and evidence in
  [`docs/design/M8-historical-depth.md`](docs/design/M8-historical-depth.md).

- **2026-08-20** — **`teams` holds only teams that play** (§4, §5). `load_teams()`
  publishes 36 franchise codes — LAR, OAK, SD and STL sit beside LA, LV, LAC and LA —
  and all 36 were being ingested, so the SOS board ranked 36 teams with four empty
  schedules atop its "easiest" list and `GET /teams/{id}` returned a real 200 with no
  record, fixtures or depth chart. Three layers now: `ingest_teams.py` filters to teams
  appearing in the schedule (**derived, not a hardcoded exclusion list**, so it survives
  a relocation or a change of `FIRST_SEASON`), migration `8530feb2c2ff` deletes teams
  nothing references (**by reference count, not by name**, so it is a no-op on a fresh
  database and cannot destroy a franchise that a wider scope makes real), and
  `GET /teams/{id}` 404s for a team with no games in any season — deliberately *any*
  season, since a team with no fixtures in the season requested is an empty season, not
  a missing team.
- **2026-08-20** — **The last three views moved their filters into the URL** (§5).
  `Teams` (`type`, `metric`), `ScatterView` (`last_weeks`, `type`, `density`) and
  `CompareView` (`last_weeks`, `type`) had kept them in `useState`, so their links
  carried a partial view and a saved view of them stored little more than a path — the
  same gap M5 closed for the 17 boards and did not close here. All now use
  `useUrlState` with whitelists, and `season` keeps its M6.0 behaviour by passing
  `String(currentSeason)` as the fallback: the default stays out of the query string
  and still follows the season the API serves.
- **2026-08-20** — **M6.4 Vegas board — M6 complete** (§4, §5). New `/insight/vegas`:
  one week as a list of players ranked by their game's **implied team total**, or as the
  slate itself, on a toggle. **No new data and no odds API** — the lines came in with
  the M6.0 schedule ingest, and implied totals are derived (`total / 2 ± spread / 2`)
  rather than stored. Two things needed care: `spread_line` is stored from the *home*
  team's perspective, so the sign has to be flipped for the away side or the board
  recommends the offense expected to score least; and **unpriced is a state, not a
  zero** — the market had priced weeks 1–6 fully, week 7 half and the rest sporadically
  as of 2026-08-20, so a null line must never sort as a low total. The week picker
  labels how much of each week is priced. 14 tests in `tests/test_vegas.py`, including
  the implied-total arithmetic directly.
- **2026-08-20** — **M6.3 strength of schedule** (§4, §5). New `/insight/sos`: the
  canonical team × week grid, one position at a time, with fantasy-playoff and
  rest-of-season windows. **No new tables** — points allowed is an aggregation over
  `player_stats` joined to `games` for the opponent, run through the scoring engine per
  request, exactly like M3's scores and for the same reason. Difficulty is a 0–100
  percentile rather than a rank, because "the number one defense against receivers" and
  "the number one schedule" point opposite ways. Also lands as a strip on the team page
  and a column on the draft board. Found and fixed in passing: `teams` holds four inert
  rows for relocated franchises (LAR, OAK, SD, STL — zero games, zero stat lines), which
  would have ranked 36 teams and put four empty schedules atop the "easiest" list. 10
  tests in `tests/test_sos.py`.
- **2026-08-20** — **M6.2 depth charts + team pages** (§4, §5, §6, §7). The Teams tab
  stops being a dead end: `/teams/:teamId` shows a team's record, its fixtures with the
  betting line and implied total on each, and the current depth chart with every
  player's PPG **in the requested scoring**. New: `depth_chart_entries` (migration
  `a6763fb36779`), `pipeline/ingest_depth_charts.py`, `GET /teams/{id}`,
  `pages/TeamProfile.jsx`, and a dated depth-chart badge on the player page. Two
  decisions carry it: the table holds **current state**, so the ingest replaces each
  team's rows rather than upserting (`replace_scoped` — a cut player stops appearing in
  the feed instead of appearing with a worse rank, so an upsert would strand him at
  WR3), and the schedule is told **from the team's own point of view**, which means
  flipping the stored home-team spread on away games. 10 tests in
  `tests/test_team_page.py`.
- **2026-08-20** — **M6.1 Draft Value Board** (§4, §5, §6, §7). New `/insight/draft`
  puts expert consensus rank beside our own **expected-VORP** rank and shows the gap.
  New: `player_rankings` (migration `319f1f54a7f0`), `pipeline/ingest_rankings.py`,
  `app/draft_board.py`, `GET /stats/draft-board`, `pages/DraftBoardView.jsx`, and
  expected VORP in `app/intelligence.py`. Three decisions are load-bearing: the
  valuation is **expected** points, not actual, so a twelve-touchdown fluke does not
  read as value; **both ranks count the same players**, after a first build that ranked
  the market over 434 names and us over the 319 who had played and duly reported a +301
  "value" on a 35-year-old tight end; and the board **stops at draftable depth**, since
  93% of the consensus top 150 can be valued against ~60% past pick 200. 9 tests in
  `tests/test_draft_board.py`, aimed at exactly those invariants.
- **2026-08-20** — **M6.0 season readiness** (§4, §5, §6, §7, §9). The first milestone
  about data that is still changing, so three things had to stop being constants. The
  **season list** now comes from the database (`routers/seasons.py` → `hooks/useSeasons.js`),
  where "current" means the newest season *with stats* — the 2026 schedule sat in `games`
  all summer with no line recorded against it, and defaulting to it would have opened
  every board on an empty table. The **pipeline's season range** is computed from
  nflreadpy's two clocks (`pipeline/seasons.py`), with `clamp_seasons()` so a scheduled
  run between March and kickoff skips the unstarted season instead of failing. And the
  **refresh itself** is now scheduled (`.github/workflows/pipeline.yml`), split by
  perishability, which puts a production write credential in CI for the first time.
  Migration `7fa8428b7a1d` adds betting lines + game context to `games` and the
  roster-bio columns to `players` — both feeds we were already downloading and
  discarding. 2020–2026 schedules and lines backfilled; 6 new tests in
  `tests/test_seasons.py`.
- **2026-08-19** — **Design-token studio** (§4). New dev-only `/styleguide`
  (`pages/StyleGuide.jsx` + `components/TokenPanel.jsx` + `constants/designTokens.js` +
  `utils/color.js`): every Liquid Glass surface on one screen next to a live editor for
  the theme's CSS variables, with a WCAG readout and copyable CSS. Built so design
  tweaks stop requiring a code round-trip. Three decisions worth keeping: the registry
  holds **no values** (they are read from the stylesheet with `getComputedStyle`, so
  `index.css` stays the single source of truth); edits are inline custom properties on
  `<html>` **removed on unmount**, so a draft cannot leak into the app; and the panel
  pins itself to the baseline theme so a broken `--fg` cannot make its own undo
  invisible. Registered only under `import.meta.env.DEV` and verified absent from the
  production bundle. It ships nothing to users and changes no product behaviour.
- **2026-08-12** — **First CI** (§2). New `.github/workflows/backend-tests.yml` runs the
  backend suite on every pull request and on `main`, against a PostgreSQL 16 service
  container using the same credentials as `docker-compose.yml` — so CI runs the identical
  command a developer does, with no CI-only configuration to drift. Deliberately no
  `paths:` filter: scoping it to `backend/**` would mean the check never reports on
  documentation PRs, which silently blocks them the moment it becomes required.
- **2026-08-12** — **First automated tests** (§5). New `backend/tests/` — 150 tests
  covering the M5 auth boundary, which until now was verified by a throwaway script. The
  harness builds a throwaway `gridiron_test` with `alembic upgrade head` and drops it, so
  the development database is never touched and no test depends on ingested data; each
  test runs in a transaction rolled back at the end, and an autouse fixture keeps the
  suite off the network. `test_auth.py` uses **real signed tokens** against the real
  `get_current_user`; everything else overrides it, resolving the user through
  `Depends(get_db)` so `DELETE /me` can delete the instance its own session owns. Covers
  token verification (signature, expiry, issuer, audience, `alg=none`, the ES256/JWKS
  path, algorithm confusion), JIT provisioning, **cross-user isolation on every account
  endpoint**, the one-active-profile invariant, saved-view path rejection, the deletion
  cascade, `/health/auth`, and — the reason the suite migrates rather than using
  `create_all()` — the **RLS lockdown from `8f73b5b2b1a1`**, which adds no table or column
  and would otherwise have been invisible. New `backend/pytest.ini`; `pytest`,
  `pytest-asyncio`, `httpx` added to `requirements.txt`. Verified by breaking the app on
  purpose: 25 deliberate mutations, all caught. **Also fixed:** README and §2 described
  one shared `.venv/` at the repo root, but the backend has run from `backend/.venv/`
  since M5 added `PyJWT` — the documented command could not start the API.
- **2026-08-12** — M5 accounts **enabled in production**, plus the four fixes the
  rollout surfaced. `8f73b5b2b1a1` enables RLS on the account tables (Supabase serves
  `public` through PostgREST, so Alembic-made tables were world-readable via the public
  anon key). `services/supabase.js` now reduces `VITE_SUPABASE_URL` to the project URL
  and warns, instead of letting an endpoint suffix send auth calls to PostgREST. New
  **`GET /api/v1/health/auth`** reports issuer / JWKS URL / reachability, because a bad
  signature, an unreachable JWKS and a wrong issuer are one indistinguishable 401.
  `AuthDialog` now separates Supabase's hour-long email quota from generic rate limits.
  Stale Google-era wording cleaned out of `app/auth.py`, `routers/account.py`, and the
  M5 design note. See that note's §10 for the pattern behind all four.
- **2026-08-05** — M5 auth swapped to email, before merge. Google OAuth replaced by
  **email + password *and* magic link** (see the ROADMAP decision log). New
  `components/AuthDialog.jsx` (sign-in / sign-up / magic link / forgot / check-inbox /
  set-new-password), rewritten `services/supabase.js`, and `hooks/useAuth.jsx` now
  tracks `isRecovering` from Supabase's `PASSWORD_RECOVERY` event. Backend change was
  one line — a `display_name` fallback to the email's local part — which is the payoff
  from `app/auth.py` never knowing how the user signed in. Two bugs found and fixed by
  looking: the dialog needed a **portal** (the header's `backdrop-filter` was clipping
  a `position: fixed` overlay), and it had to mount in the *signed-in* branch too
  (a reset link signs you in). Setup no longer needs a Google OAuth app, but now
  requires a real **SMTP sender**.
- **2026-08-05** — M5: accounts & saved state. **Auth:** `app/auth.py` verifies
  Supabase-issued JWTs (asymmetric JWKS *and* legacy HS256) and provisions the local
  `users` mirror just-in-time; Supabase is used purely as a token issuer, so the
  frontend↔backend HTTP boundary is unchanged. **DB:** migration #5 (`990003c7c7cf`)
  adds four cascading tables — `users`, `league_profiles`, `favorites`, `saved_views`
  (`models/account.py`), with a partial unique index enforcing one active profile per
  user. **Backend:** `routers/account.py` (`/me` + CRUD, scoped entirely to the token
  subject, no endpoint takes a user id), `schemas/account.py`, and a `player_ids`
  watchlist filter threaded through `aggregation.window_filters` → the leaderboard
  (in SQL) and the Insight board (*after* scoring, so percentiles stay pool-relative).
  **Frontend:** `hooks/useAuth.jsx`, `useAccount.js`, `useProfileSync.js`,
  `useUrlState.js`; `services/supabase.js` + `account.js`; `components/AccountMenu`,
  `LeagueProfileBar`, `FavoriteStar`, `WatchlistToggle`, `SaveViewButton`;
  `constants/storage.js`; a "My Players" tile on Home. `useScoring`/`useLeague` gained
  the profile layer (URL still wins). **Also fixed:** the 17 boards kept their filters
  in `useState`, so a board link carried none of them — now URL-backed, which is what
  makes a saved view store more than a bare path. Four new optional env vars (§8). New
  design note: `docs/design/M5-accounts-saved-state.md`.
- **2026-08-04** — M4 revision after review. **Scatter builder is now curated**: no free
  axis/size pickers, replaced by `frontend/src/constants/scatters.js` — six position
  groups (All / QB / RB / WR / TE / Flex) with 19 pre-canned charts, each stating the
  question it answers. Players render as **headshot bubbles** (`MetricScatter`), fed by
  a new `headshot_url` on the scatter and compare payloads. `/stats/scatter` gained
  `rank_by` (so a capped plot shows the top N rather than an arbitrary slice — a latent
  bug) and `position=FLEX`. **Comparison table rebuilt**: percentile bars replaced by
  *lead margins* (leader's value plus how far clear of the runner-up, direction from the
  registry's `higher_is_better`), headshots in the header, a "leads N" tally, and
  backend-computed section grouping. Compared players now get only metrics that apply to
  **every** position involved (`_compare_metrics`), so QB-vs-WR no longer renders empty
  passing/receiving rows. The **custom-metric builder UI was removed** (deferred to a
  later milestone) — `constants/custom.js`, `hooks/useCustomMetrics.js` and
  `components/CustomMetricControl.jsx` deleted; the backend engine stays, because the
  registry's `composite` metrics are evaluated by it.

- **2026-07-30** — M4: exploration & viz. New **Explore ▾** nav group with two tools:
  `pages/ScatterView.jsx` (`/explore/scatter`) and `pages/CompareView.jsx`
  (`/explore/compare`), backed by new endpoints `GET /stats/scatter` and
  `GET /stats/compare`. New **custom-metric engine** (`backend/app/custom_metrics.py`)
  — a third per-request config alongside scoring
  and league, and a new `composite` registry aggregation that ships two built-ins
  (High-Value Touches / Game, Touches Per Snap) through the same evaluator.
  `aggregation.py` gained `metric_expr()`, the single metric→SQL mapping the
  leaderboard and scatter now share. New table `player_target_depth` (migration
  `7852e5b550b0`) fed by `pipeline/ingest_target_depth.py`, serving
  `GET /players/{id}/target-depth`. New charts: `MetricScatter`, `TargetDepthChart`,
  `UsageTrendChart`, `CompareTrendChart`, `CompareRadar`, plus `--series-1..5`
  categorical tokens in `index.css` (validated for colour-vision deficiency and
  contrast in both themes). CSV export (`utils/csv.js` + `components/ExportButton.jsx`)
  on all 17 boards and both Explore views. New design note:
  `docs/design/M4-exploration-viz.md`.

- **2026-07-30** — M3: fantasy intelligence. New backend modules `app/league.py`
  (league size + starting lineup → replacement rank per position) and
  `app/intelligence.py` (VORP, Fantasy Opportunity Rating, Positive-Regression Index,
  Sell-High Index, trailing windows, career-baseline efficiency, usage trend, and the
  explanation breakdown), plus `app/aggregation.py` — the season/window aggregate
  extracted out of `routers/stats.py` so the leaderboard and the new board share one
  implementation. Nine new registry entries (`insight` category, `intelligence`
  aggregation) and two endpoints: `GET /stats/intelligence`,
  `GET /players/{id}/intelligence`. **No migration** — every score is query-time.
  Frontend: a third nav dropdown (**Insight ▾**) with four boards
  (`/insight/vorp|opportunity|buy-low|sell-high`) rendered by a new
  `pages/InsightView.jsx`; new `components/LeagueControl.jsx`,
  `components/InsightPanel.jsx` (player-page scores, badges, per-input breakdown) and
  `components/StatTable.jsx` (extracted, now shared with `LeaderboardView`); new
  `hooks/useLeague.js`, `hooks/useInsight.js`, `services/insight.js`,
  `constants/league.js`; Home's M3 teasers replaced with live signal tiles. Also:
  `config.py` allows any localhost port in development (CORS) and `vite.config.js`
  honours `PORT`. New design note: `docs/design/M3-fantasy-intelligence.md`.
- **2026-07-29** — M2: expanded metrics & expected points. New pipeline scripts
  `ingest_expected.py` (expected components + market share, from `load_ff_opportunity`)
  and `ingest_usage.py` (snap counts + route usage); `ingest_stats.py` extended with
  carries inside 10/5/2 and unrealized air yards (`--skip-red-zone` → `--skip-pbp`);
  new `db.load_stat_keys()`. Backend: expected-points support in `app/scoring.py`, an
  `expected` aggregation + `modelled` flag in `app/metrics.py`, ranking for it in
  `routers/stats.py`, and a scoring-aware game log in `routers/players.py`. Migration
  #3 (`521f727f5461`). Frontend: a 13th board (`/fantasy/expected`), expected columns
  across the existing boards, and a scoring-aware player page with an Expected vs
  Actual panel + xFP overlay on `FantasyTrendChart`. New design note:
  `docs/design/M2-expanded-metrics.md`.
- **2026-07-28** — Leaderboard nav split. Replaced the single leaderboard with
  **Fantasy Leaderboards ▾** (Leaders / Passing / Receiving / Rushing) and **NFL
  Leaderboards ▾** (All / Passing / Receiving / Rushing × General/Advanced), driven
  by `constants/boards.js` + a generalized `pages/LeaderboardView.jsx` and a new
  `components/ui/NavDropdown.jsx`. Frontend-only (the leaderboard API already
  returns/ranks every registry metric). Also documented the `CORS_ORIGIN_REGEX`
  backend var (§8).
- **2026-07-28** — Liquid Glass theme + Command Center home. Added the light/dark
  Liquid Glass theme system (`src/index.css` tokens + `.glass-*` classes,
  `hooks/useTheme.js`, `components/ThemeToggle.jsx`, semantic Tailwind tokens, a
  pre-paint theme script in `index.html`); added the Command Center home
  (`pages/Home.jsx`) at `/` and moved the leaderboard to `/leaderboard`. New design
  note: `docs/design/ui-theme-liquid-glass.md`.
- **2026-07-22** — Initial architecture map created, reflecting the state after M1
  (scoring engine + metric registry): documented all three apps, the DB, config,
  hosting, the three architecture spines, and the "where do I change…?" cheat sheet.
