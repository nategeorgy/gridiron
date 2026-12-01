// Swarm: every player at a position on one stat, as a vertical bee swarm on the percentile
// gradient, with up to ten of them named.
//
// The swarms are pre-built per position (constants/swarms.js). The data is the
// leaderboard's own (/stats/intelligence), so a timeframe re-aggregates exactly as the
// boards do and a percentile here is the one printed there. One request holds every player
// and every one of the position's stats: changing the swarm, the marks, the Qualified chip
// or a highlight never goes back to the server.
import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { Select } from "../components/ui/Select";
import { FilterBar, summarize } from "../components/ui/FilterBar";
import { Segmented } from "../components/team/Segmented";
import { ScoringControl } from "../components/ScoringControl";
import { TimeframeFilter, formatWeeks } from "../components/TimeframeFilter";
import { ExportImageButton } from "../components/explore/ExportImageButton";
import { ChartTooltip, TipCard, useChartTooltip } from "../components/explore/ChartTooltip";
import { ChartState, ExploreHeader, Field, Foot } from "../components/explore/common";
import { HighlightPanel } from "../components/explore/HighlightPanel";
import { SwarmChart } from "../components/explore/SwarmChart";
import { DEFAULT_HIGHLIGHTS, MAX_HIGHLIGHTS, SCORING_SWARMS, SWARMS, SWARM_POSITIONS } from "../constants/swarms";
import { scoringLabel } from "../constants/scoring";
import { usePlayersById } from "../hooks/useExplore";
import { useElementWidth } from "../hooks/useElementWidth";
import { useIntelligenceRows } from "../hooks/useInsight";
import { useLeague } from "../hooks/useLeague";
import { useMediaQuery, usePhone } from "../hooks/useMediaQuery";
import { useMetrics } from "../hooks/useMetrics";
import { useScoring } from "../hooks/useScoring";
import { useSeasons } from "../hooks/useSeasons";
import { useUrlState } from "../hooks/useUrlState";
import { getTeams } from "../services/teams";
import { isMetricAvailable, unavailableReason } from "../utils/availability";
import { formatSigned, formatStat } from "../utils/format";
import { sizedHeadshot } from "../utils/headshot";
import { LEGEND_STOPS, percentileColor } from "../utils/percentileScale";
import { MINIMUM_RULES, belowMinimum, isAsIf, minimumRule } from "../utils/qualifiers";

// Written to the URL when every highlight has been removed: an absent `hl` means the
// default five, which is a different thing from none.
const NO_ONE = "none";
// The exported chart is laid out this much smaller than the room it has, then enlarged, so
// its type reads at the size a post shows it.
const EXPORT_ZOOM = 1.42;
const HEADSHOT_WIDTH = 216;

function PercentileLegend() {
  const gradient = LEGEND_STOPS.map((stop) => percentileColor(stop)).join(", ");
  return (
    <div className="stat-num flex items-center gap-2 text-[11px] text-faint" aria-hidden="true">
      0
      <span className="block h-2 w-16 rounded-full sm:w-[104px]" style={{ background: `linear-gradient(90deg, ${gradient})` }} />
      100 pctl
    </div>
  );
}

export function SwarmView({ board }) {
  const phone = usePhone();
  const rail = useMediaQuery("(min-width: 1024px)");
  const { seasonOptions, currentSeason } = useSeasons();
  const [position, setPosition] = useUrlState("pos", "WR", SWARM_POSITIONS);
  const [stat, setStat] = useUrlState("stat", SWARMS[position][0].id, SWARMS[position].map((entry) => entry.id));
  const [season, setSeason] = useUrlState("season", String(currentSeason));
  const [weeks, setWeeks] = useUrlState("weeks", "");
  const [marks, setMarks] = useUrlState("marks", "dots", ["dots", "heads"]);
  const [minimum, setMinimum] = useUrlState("minimum", "", ["off"]);
  const [picked, setPicked] = useUrlState("hl", "");
  const [scoring, setScoring] = useScoring();
  const [league] = useLeague();
  const { metrics } = useMetrics();
  const tip = useChartTooltip();
  const [chartRef, chartWidth] = useElementWidth();

  const swarms = SWARMS[position];
  const swarm = swarms.find((entry) => entry.id === stat) ?? swarms[0];
  const metric = metrics[swarm.id];
  const qualifiedOnly = minimum !== "off";

  const params = useMemo(() => ({
    season: Number(season),
    ...(weeks ? { weeks } : {}),
    season_type: "REG",
    positions: position,
    metric: "fantasy_points",
    order: "desc",
    scoring,
    league,
    percentiles: SWARMS[position].map((entry) => entry.id).join(","),
  }), [season, weeks, position, scoring, league]);
  const { data, rows, isLoading, isError, isPlaceholderData } = useIntelligenceRows(params);

  const { data: teamsData } = useQuery({ queryKey: ["teams"], queryFn: getTeams, staleTime: Infinity });
  const teams = useMemo(() => Object.fromEntries((teamsData?.data ?? teamsData ?? []).map((team) => [team.abbreviation, team])), [teamsData]);
  const pickedIds = useMemo(() => (picked && picked !== NO_ONE ? picked.split(",").filter(Boolean).slice(0, MAX_HIGHLIGHTS) : []), [picked]);
  // The default five first, so a long list never pushes a named player past the id cap.
  const faceIds = useMemo(() => [...pickedIds, ...rows.map((row) => row.player_id)], [pickedIds, rows]);
  const players = usePlayersById(faceIds.slice(0, 200));

  // Everyone in the window the chip allows, whether or not they have this stat.
  const pool = useMemo(() => (qualifiedOnly ? rows.filter((row) => !belowMinimum(row)) : rows), [rows, qualifiedOnly]);
  const points = useMemo(() => pool
    .filter((row) => row[swarm.id] !== null && row[swarm.id] !== undefined)
    .map((row) => ({
      id: row.player_id,
      name: row.name,
      team: row.team_abbreviation,
      color: teams[row.team_abbreviation]?.color,
      color2: teams[row.team_abbreviation]?.color2,
      headshot_url: sizedHeadshot(players[row.player_id]?.headshot_url, HEADSHOT_WIDTH),
      games: row.games_played,
      value: row[swarm.id],
      percentile: row.percentiles?.[swarm.id] ?? null,
      open: isAsIf(row, swarm.id),
    })), [pool, swarm.id, teams, players]);
  // A charted stat not loaded for the weeks picked reads the same for everyone (Pro Football
  // Reference's arrive on Wednesday): that is no data, not a swarm.
  const flat = points.length > 1 && points.every((point) => point.value === points[0].value);
  const drawable = points.length > 0 && !flat;
  const higherIsBetter = metric?.higher_is_better !== false;
  const byId = useMemo(() => Object.fromEntries(points.map((point) => [point.id, point])), [points]);

  const topScorers = useMemo(
    () => rows.filter((row) => !belowMinimum(row)).slice(0, DEFAULT_HIGHLIGHTS).map((row) => row.player_id),
    [rows],
  );
  const topInStat = useMemo(() => {
    const better = higherIsBetter ? 1 : -1;
    return points.filter((point) => !point.open).sort((a, b) => better * (b.value - a.value)).slice(0, DEFAULT_HIGHLIGHTS).map((point) => point.id);
  }, [points, higherIsBetter]);
  const highlighted = useMemo(() => (picked === NO_ONE ? [] : pickedIds.length ? pickedIds : topScorers), [picked, pickedIds, topScorers]);
  const entries = highlighted.map((id) => ({ id, point: byId[id] ?? null, name: byId[id]?.name ?? players[id]?.name ?? "" }));

  const setHighlights = (ids) => setPicked(ids.length ? ids.join(",") : NO_ONE);
  const full = highlighted.length >= MAX_HIGHLIGHTS;
  const addHighlight = (id) => { if (!full && !highlighted.includes(id)) setHighlights([...highlighted, id]); };
  const removeHighlight = (id) => setHighlights(highlighted.filter((entry) => entry !== id));
  const toggleHighlight = (point) => (highlighted.includes(point.id) ? removeHighlight(point.id) : addHighlight(point.id));

  const pickPosition = (next) => {
    setPosition(next);
    if (!SWARMS[next].some((entry) => entry.id === swarm.id)) setStat("");
    setPicked("");
  };

  const format = (value) => (swarm.signed ? formatSigned(value, metric?.format) : formatStat(value, metric?.format));
  const rankOf = (point) => 1 + points.filter((other) => (higherIsBetter ? other.value > point.value : other.value < point.value)).length;
  const tipFor = (point) => (
    <TipCard
      player={point}
      sub={`${position} · ${point.team} · ${point.games} game${point.games === 1 ? "" : "s"}`}
      rows={[
        [swarm.label, format(point.value), point.percentile, point.open],
        ["Rank", `#${rankOf(point)} of ${points.length}`],
      ]}
      note={highlighted.includes(point.id) ? "Click to remove the highlight" : full ? `${MAX_HIGHLIGHTS} highlighted. Remove one to add another` : "Click to highlight"}
    />
  );

  const when = weeks ? formatWeeks(weeks.split(",").map(Number)) : "Full season";
  const counted = `${points.length} ${qualifiedOnly ? "qualified " : ""}${position}${points.length === 1 ? "" : "s"}`;
  const subtitle = `${counted} · ${season} · ${when}`;
  const chart = (size, extra = {}) => (
    <SwarmChart
      points={points}
      format={format}
      axisFormat={metric?.format}
      higherIsBetter={higherIsBetter}
      heads={marks === "heads"}
      highlighted={highlighted}
      label={`${swarm.label}, ${counted}`}
      {...size}
      {...extra}
    />
  );
  // The image is drawn to the frame's own shape, so a wide one is not a tall chart shrunk.
  const exportChart = ({ room } = {}) => chart(room
    ? { width: Math.round(room.width / EXPORT_ZOOM), height: Math.round(room.height / EXPORT_ZOOM) }
    : { width: 1060, height: 830 });
  const height = phone ? 580 : Math.round(Math.max(600, Math.min(780, chartWidth * 0.82)));

  const highlightPanel = (
    <HighlightPanel
      entries={entries}
      candidates={points.filter((point) => !highlighted.includes(point.id))}
      format={format}
      position={position}
      max={MAX_HIGHLIGHTS}
      onAdd={addHighlight}
      onRemove={removeHighlight}
      shortcuts={[
        { label: `Top 5 in ${swarm.label}`, onClick: () => setHighlights(topInStat) },
        { label: "Top 5 fantasy scorers", onClick: () => setPicked("") },
        { label: "Clear", onClick: () => setPicked(NO_ONE) },
      ]}
    />
  );

  return (
    <div className="space-y-4">
      <ExploreHeader title={board.title} description={board.description} />

      <div className="grid items-start gap-4 lg:grid-cols-[340px_minmax(0,1fr)]">
        <div className="grid min-w-0 gap-4">
          {/* Ends where its last control does, the rail's width, rather than at the page's edge. */}
          <div className="min-w-0 md:max-w-[340px]">
            <FilterBar
              className="grid grid-cols-[82px_minmax(0,1fr)_112px] gap-2 p-3.5 md:[&_.glass-input]:w-full md:[&_.glass-input]:min-w-0 md:[&_.glass-input]:px-2.5 md:[&_.glass-input]:text-[13px]"
              summary={summarize(season, when, scoringLabel(scoring))}
            >
              <Select label="Season" value={season} onChange={(value) => { setSeason(value); setWeeks(""); }} options={seasonOptions} />
              <TimeframeFilter weeks={weeks} season={season} onChange={setWeeks} label="Weeks" />
              <ScoringControl scoring={scoring} onChange={setScoring} label="Scoring" bare />
            </FilterBar>
          </div>

          <section className="glass-card grid gap-4 p-4" aria-label="Swarm options">
            <div className="flex flex-col items-start gap-1">
              <Field label="Position">
                <Segmented label="Position" value={position} onChange={pickPosition}
                  options={SWARM_POSITIONS.map((value) => ({ value, label: value }))} />
              </Field>
            </div>
            <div className="[&_select]:w-full">
              <Select label="Swarm" value={swarm.id} onChange={setStat}
                options={swarms.map((entry) => ({
                  value: entry.id,
                  label: entry.label,
                  disabled: !isMetricAvailable(metrics[entry.id], season),
                  hint: unavailableReason(metrics[entry.id], season) ?? undefined,
                }))} />
            </div>
            <Field label="Marks">
              <div className="flex flex-wrap items-center gap-2">
                <Segmented label="Marks" value={marks} onChange={setMarks}
                  options={[{ value: "dots", label: "Dots" }, { value: "heads", label: "Headshots" }]} />
                <button
                  type="button"
                  aria-pressed={qualifiedOnly}
                  onClick={() => setMinimum(qualifiedOnly ? "off" : "")}
                  title={`Only players at the minimum: ${minimumRule(data?.minimums?.[position] ?? MINIMUM_RULES[position])}`}
                  className={`rounded-full border px-3 py-1 text-xs font-medium transition ${qualifiedOnly ? "text-fg" : "border-dashed border-edge text-muted hover:text-fg"}`}
                  style={qualifiedOnly ? { borderColor: "color-mix(in srgb, var(--accent) 55%, transparent)", background: "color-mix(in srgb, var(--accent) 12%, transparent)" } : undefined}
                >
                  {qualifiedOnly ? <>Qualified <span aria-hidden="true" className="text-faint">×</span></> : "+ Qualified"}
                </button>
              </div>
            </Field>
            {rail && <div className="border-t border-line pt-4">{highlightPanel}</div>}
          </section>
        </div>

        <section className={`glass-card min-w-0 p-4 transition ${isPlaceholderData ? "opacity-70" : ""}`}>
          <div className="mb-2 flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
            <div className="min-w-0">
              <h2 className="text-base font-semibold tracking-tight text-fg">{swarm.label}</h2>
              <div className="stat-num mt-0.5 text-[11.5px] text-faint">{subtitle}</div>
            </div>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
              <PercentileLegend />
              <ExportImageButton
                title={swarm.label}
                subtitle={SCORING_SWARMS.has(swarm.id) ? `${subtitle} · ${scoringLabel(scoring)}` : subtitle}
                render={exportChart}
                fitScale={EXPORT_ZOOM}
                watermark={false}
                disabled={!drawable}
              />
            </div>
          </div>

          <div ref={chartRef}>
            {isLoading || isError || !drawable ? (
              <ChartState isLoading={isLoading} isError={isError} isEmpty={!drawable} height={560}
                empty={unavailableReason(metric, season)
                  ?? (flat || pool.length ? `${swarm.label} isn't loaded for those weeks yet.` : `No ${qualifiedOnly ? "qualified " : ""}${position}s in those weeks yet.`)} />
            ) : chartWidth > 0 && chart({ width: chartWidth, height }, { compact: phone, capWidth: 940, tip, tipFor, onPick: toggleHighlight })}
          </div>

          {data && drawable && (
            <SwarmFoot data={data} points={points} pool={pool} position={position} swarm={swarm} season={season}
              weeks={weeks} scoring={scoring} qualifiedOnly={qualifiedOnly} />
          )}
        </section>

        {!rail && <section className="glass-card p-4">{highlightPanel}</section>}
      </div>
      <ChartTooltip tip={tip} />
    </div>
  );
}

/** The line under the chart: who is on it, in what window, and what the percentile is. */
function SwarmFoot({ data, points, pool, position, swarm, season, weeks, scoring, qualifiedOnly }) {
  const rule = minimumRule(data.minimums?.[position] ?? MINIMUM_RULES[position]);
  const games = `${data.min_games}+ game${data.min_games === 1 ? "" : "s"}`;
  const { week_from: from, week_to: to } = data.window ?? {};
  const window = weeks ? formatWeeks(weeks.split(",").map(Number)) : from === to ? `Week ${from}` : `Weeks ${from}–${to}`;
  const who = qualifiedOnly
    ? `${pool.length} qualified ${position}s (${rule} and ${games})`
    : `${pool.length} ${position}s (${games})`;
  const missing = pool.length - points.length;
  return (
    <Foot>
      {who}, {season} {window}, {scoringLabel(scoring)}. The percentile is amongst their position.
      {missing > 0 && (swarm.id.startsWith("ngs_")
        ? ` ${points.length} of them have Next Gen tracking for this stat.`
        : ` ${missing} of them ${missing === 1 ? "has" : "have"} no ${swarm.label.toLowerCase()}.`)}
      {points.some((point) => point.open) && ` Open dots are below the minimum (${rule}) and show where they would rank if qualified.`}
      {" "}Hover a player for their number; click to highlight.
    </Foot>
  );
}
