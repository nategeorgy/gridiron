// Scatter: every player at a position between two stats, with up to ten of them named.
//
// The charts are curated per position (constants/scatters.js): two metrics chosen at random
// usually make a meaningless cloud. The players, their percentiles and who is highlighted
// are usePlayerField, and the side rail's controls are ChartRail, both shared with Swarm.
import { useMemo } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Select } from "../components/ui/Select";
import { Segmented } from "../components/team/Segmented";
import { ExportButton } from "../components/ExportButton";
import { ExportImageButton } from "../components/explore/ExportImageButton";
import { ChartTooltip, TipCard, useChartTooltip } from "../components/explore/ChartTooltip";
import {
  EXPORT_ZOOM, MarksField, PercentileLegend, PositionField, RailFilters, chartHeight, clickNote, exportSize, fieldSummary,
  positionRule, weeksLabel,
} from "../components/explore/ChartRail";
import { ChartState, ExploreHeader, Foot, PlayerLine } from "../components/explore/common";
import { HighlightPanel } from "../components/explore/HighlightPanel";
import { ScatterChart } from "../components/explore/ScatterChart";
import { SCATTER_POSITIONS, SCATTER_PRESETS, midSentence, scatterPreset, scatterStat, scatterStatIds, scatterTitle } from "../constants/scatters";
import { DEFAULT_HIGHLIGHTS, MAX_HIGHLIGHTS, SCORING_SWARMS } from "../constants/swarms";
import { scoringLabel } from "../constants/scoring";
import { useElementWidth } from "../hooks/useElementWidth";
import { useMediaQuery, usePhone } from "../hooks/useMediaQuery";
import { useMetrics } from "../hooks/useMetrics";
import { usePlayerField } from "../hooks/usePlayerField";
import { useScoring } from "../hooks/useScoring";
import { useSeasons } from "../hooks/useSeasons";
import { useUrlState } from "../hooks/useUrlState";
import { percentileColor } from "../utils/explore";
import { isMetricAvailable, unavailableReason } from "../utils/availability";
import { formatSigned, formatStat } from "../utils/format";
import { isAsIf } from "../utils/qualifiers";
import { outliers } from "../utils/scatter";

const COMPARE_MAX = 5;
const present = (value) => value !== null && value !== undefined;

export function ScatterView({ board }) {
  const phone = usePhone();
  const rail = useMediaQuery("(min-width: 1024px)");
  const navigate = useNavigate();
  const { seasonOptions, currentSeason } = useSeasons();
  const [position, setPosition] = useUrlState("pos", "WR", SCATTER_POSITIONS);
  const [presetId, setPresetId] = useUrlState("q", SCATTER_PRESETS[position][0].id, SCATTER_PRESETS[position].map((entry) => entry.id));
  const [season, setSeason] = useUrlState("season", String(currentSeason));
  const [weeks, setWeeks] = useUrlState("weeks", "");
  const [marks, setMarks] = useUrlState("marks", "dots", ["dots", "heads"]);
  const [view, setView] = useUrlState("view", "chart", ["chart", "table"]);
  const [scoring, setScoring] = useScoring();
  const { metrics } = useMetrics();
  const tip = useChartTooltip();
  const [chartRef, chartWidth] = useElementWidth();

  const preset = scatterPreset(position, presetId);
  const title = scatterTitle(preset);
  const axisIds = useMemo(() => [preset.x, preset.y, ...(preset.size ? [preset.size] : [])], [preset]);

  const field = usePlayerField({ position, season, weeks, scoring, statIds: scatterStatIds(position) });
  const { data, pool, players, person, highlights, qualifiedOnly, isLoading, isError, isPlaceholderData } = field;
  const highlighted = highlights.ids;

  // Everyone in the window the chip allows who has both stats, most fantasy points first.
  const points = useMemo(() => pool
    .filter((row) => present(row[preset.x]) && present(row[preset.y]))
    .map((row, index) => ({
      ...person(row),
      position: row.position,
      rank: index + 1,
      x: row[preset.x],
      y: row[preset.y],
      size: preset.size ? row[preset.size] ?? null : null,
      percentiles: {
        x: row.percentiles?.[preset.x] ?? null,
        y: row.percentiles?.[preset.y] ?? null,
        size: preset.size ? row.percentiles?.[preset.size] ?? null : null,
      },
      asIf: axisIds.filter((id) => isAsIf(row, id)),
      open: isAsIf(row, preset.x) || isAsIf(row, preset.y),
    })), [pool, preset, axisIds, person]);
  const byId = useMemo(() => Object.fromEntries(points.map((point) => [point.id, point])), [points]);

  // A charted stat not loaded for the weeks picked reads the same for everyone (Pro Football
  // Reference's arrive on Wednesday): that is no data, not a scatter.
  const flatAxis = ["x", "y"].find((key) => points.length > 2 && points.every((point) => point[key] === points[0][key]));
  const drawable = points.length > 0 && !flatAxis;

  const statOf = (id) => {
    const { name, signed, whole } = scatterStat(id);
    const format = metrics[id]?.format;
    return {
      id, label: name, whole, axisFormat: format, short: metrics[id]?.short ?? name,
      format: (value) => (signed ? formatSigned(value, format) : formatStat(value, format)),
    };
  };
  const xStat = statOf(preset.x);
  const yStat = statOf(preset.y);
  const sizeStat = preset.size ? statOf(preset.size) : null;
  const stats = [["x", xStat], ["y", yStat], ...(sizeStat ? [["size", sizeStat]] : [])];

  const topIn = (key) => [...points].filter((point) => !point.open)
    .sort((a, b) => b[key] - a[key]).slice(0, DEFAULT_HIGHLIGHTS).map((point) => point.id);
  const furthest = () => outliers(points.filter((point) => !point.open), preset.identity, DEFAULT_HIGHLIGHTS).map((point) => point.id);
  const entries = highlighted.map((id) => ({ id, point: byId[id] ?? null, name: byId[id]?.name ?? players[id]?.name ?? "" }));
  const onChart = entries.filter((entry) => entry.point);

  const pickPosition = (next) => {
    setPosition(next);
    setPresetId("");
    highlights.reset();
  };

  const cell = (point, key, stat) => ({
    id: key, text: stat.format(point[key]), percentile: point.percentiles[key], open: point.asIf.includes(stat.id),
  });
  const tipFor = (point) => (
    <TipCard
      player={point}
      sub={`${position} · ${point.team} · ${point.games} game${point.games === 1 ? "" : "s"}`}
      rows={stats.map(([key, stat]) => [stat.label, stat.format(point[key]), point.percentiles[key], point.asIf.includes(stat.id)])}
      note={clickNote(highlights, point.id)}
    />
  );

  const noun = `${qualifiedOnly ? "qualified " : ""}${position}${points.length === 1 ? "" : "s"}`;
  const counted = `${points.length} ${noun}`;
  const subtitle = `${counted} · ${season} · ${weeksLabel(weeks)}`;
  // The image has no line under the chart, so its subtitle says what the page's line does.
  const imageSubtitle = [
    subtitle,
    axisIds.some((id) => SCORING_SWARMS.has(id)) && scoringLabel(scoring),
    sizeStat && `Sized by ${midSentence(sizeStat.label)}`,
  ].filter(Boolean).join(" · ");
  const chart = (size, extra = {}) => (
    <ScatterChart
      points={points}
      xStat={xStat}
      yStat={yStat}
      identity={preset.identity}
      corners={preset.corners}
      heads={marks === "heads"}
      highlighted={highlighted}
      label={`${title}, ${counted}`}
      {...size}
      {...extra}
    />
  );
  const exportChart = ({ room } = {}) => chart(exportSize(room));
  const height = chartHeight(chartWidth, phone);
  const missingStat = flatAxis === "y" || (pool.length > 0 && pool.every((row) => !present(row[preset.y]))) ? yStat : xStat;

  const highlightPanel = (
    <HighlightPanel
      entries={entries}
      candidates={points.filter((point) => !highlighted.includes(point.id))}
      cells={(point) => [cell(point, "x", xStat), cell(point, "y", yStat)]}
      headings={[xStat.short, yStat.short]}
      position={position}
      what="scatter"
      max={MAX_HIGHLIGHTS}
      onAdd={highlights.add}
      onRemove={highlights.remove}
      linkTo={(id) => `/players/${id}`}
      shortcuts={[
        { label: `Top 5 in ${xStat.label}`, onClick: () => highlights.set(topIn("x")) },
        { label: `Top 5 in ${yStat.label}`, onClick: () => highlights.set(topIn("y")) },
        { label: "Top 5 fantasy scorers", onClick: highlights.reset },
        { label: "Top 5 outliers", onClick: () => highlights.set(furthest()) },
        ...(onChart.length > 1 && onChart.length <= COMPARE_MAX
          ? [{ label: "Compare them", onClick: () => navigate(`/players/compare?players=${onChart.map(({ id }) => `${id}:${season}`).join(",")}`) }]
          : []),
        { label: "Clear", onClick: highlights.clear },
      ]}
    />
  );

  return (
    <div className="space-y-4">
      <ExploreHeader title={board.title} description={board.description} />

      <div className="grid items-start gap-4 lg:grid-cols-[340px_minmax(0,1fr)]">
        <div className="grid min-w-0 gap-4">
          <RailFilters season={season} onSeason={(value) => { setSeason(value); setWeeks(""); }} seasonOptions={seasonOptions}
            weeks={weeks} onWeeks={setWeeks} scoring={scoring} onScoring={setScoring} />

          <section className="glass-card grid grid-cols-[minmax(0,1fr)] gap-4 p-4" aria-label="Scatter options">
            <PositionField position={position} onChange={pickPosition} positions={SCATTER_POSITIONS} />
            <div className="grid [&_select]:w-full [&_select]:min-w-0">
              <Select label="Scatter" value={preset.id} onChange={setPresetId}
                options={SCATTER_PRESETS[position].map((entry) => {
                  const missing = [entry.x, entry.y].find((id) => !isMetricAvailable(metrics[id], season));
                  return { value: entry.id, label: entry.label, disabled: Boolean(missing), hint: (missing && unavailableReason(metrics[missing], season)) ?? undefined };
                })} />
            </div>
            <MarksField marks={marks} onMarks={setMarks} qualifiedOnly={qualifiedOnly} onQualified={field.setQualifiedOnly}
              rule={positionRule(data, position)} />
            {rail && <div className="border-t border-line pt-4">{highlightPanel}</div>}
          </section>
        </div>

        <section className={`glass-card min-w-0 p-4 transition ${isPlaceholderData ? "opacity-70" : ""}`}>
          <div className="mb-2 flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
            <div className="min-w-0">
              <h2 className="text-base font-semibold tracking-tight text-fg">{title}</h2>
              <div className="stat-num mt-0.5 text-[11.5px] text-faint">{subtitle}</div>
            </div>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
              {!phone && <PercentileLegend />}
              <Segmented label="View" value={view} onChange={setView}
                options={[{ value: "chart", label: "Chart" }, { value: "table", label: "Table" }]} />
              {view === "table" ? (
                <ExportButton
                  filename={`second-level-scatter-${preset.id}-${season}`}
                  className="btn-ghost px-3 py-1.5 text-[13px] transition enabled:hover:!text-accent disabled:opacity-40"
                  rows={points}
                  columns={[
                    { key: "rank", label: "Rank" }, { key: "name", label: "Player" }, { key: "position", label: "Position" },
                    { key: "team", label: "Team" }, { key: "games", label: "Games" },
                    ...stats.map(([key, stat]) => ({ key, label: stat.label })),
                  ]}
                  context={[`Second Level: ${title}`, `${subtitle} · scoring: ${scoring}`]}
                />
              ) : (
                <ExportImageButton
                  title={title}
                  subtitle={imageSubtitle}
                  render={exportChart}
                  fitScale={EXPORT_ZOOM}
                  watermark={false}
                  disabled={!drawable}
                />
              )}
            </div>
          </div>

          <div ref={chartRef}>
            {isLoading || isError || !drawable ? (
              <ChartState isLoading={isLoading} isError={isError} isEmpty={!drawable} height={560}
                empty={unavailableReason(metrics[preset.x], season) ?? unavailableReason(metrics[preset.y], season)
                  ?? (flatAxis || pool.length ? `${missingStat.label} isn't loaded for those weeks yet.` : `No ${noun} in those weeks yet.`)} />
            ) : view === "table" ? (
              <ScatterTable points={points} stats={stats} highlighted={highlighted} />
            ) : chartWidth > 0 && chart({ width: chartWidth, height }, { compact: phone, tip, tipFor, onPick: (point) => highlights.toggle(point.id) })}
          </div>

          {data && drawable && (
            <ScatterFoot who={fieldSummary({ data, pool, position, season, weeks, scoring, qualifiedOnly })} rule={positionRule(data, position)}
              points={points} pool={pool} preset={preset} xStat={xStat} yStat={yStat} sizeStat={sizeStat} />
          )}
        </section>

        {!rail && <section className="glass-card p-4">{highlightPanel}</section>}
      </div>
      <ChartTooltip tip={tip} />
    </div>
  );
}

/** The line under the chart: who is on it, in what window, and what its lines and colours are. */
function ScatterFoot({ who, rule, points, pool, preset, xStat, yStat, sizeStat }) {
  const missing = pool.length - points.length;
  const tracked = [xStat, yStat].find((stat) => stat.id.startsWith("ngs_"));
  return (
    <Foot>
      {who} The percentile is amongst their position.
      {missing > 0 && (tracked
        ? ` ${points.length} of them have Next Gen tracking for this chart.`
        : ` ${missing} of them ${missing === 1 ? "is" : "are"} missing one of these stats.`)}
      {sizeStat && ` Bigger means more ${midSentence(sizeStat.label)}.`}
      {!preset.identity && ` Dashed lines are the median of the ${points.some((point) => point.open) ? "qualified " : ""}players shown.`}
      {points.some((point) => point.open) && ` Open dots are below the minimum (${rule}) and show where they would rank if qualified.`}
      {" "}Hover a player for their numbers; click to highlight.
    </Foot>
  );
}

/** The same points as a table, tall enough to read without the page scrolling under it. */
function ScatterTable({ points, stats, highlighted }) {
  const rows = [...points].sort((a, b) => b.y - a.y);
  return (
    <div className="max-h-[min(80vh,920px)] overflow-auto">
      <table className="w-full min-w-[560px] border-collapse text-sm">
        <thead className="sticky top-0 z-[1]" style={{ background: "var(--surface-solid)" }}>
          <tr className="text-[10px] font-bold uppercase tracking-[0.07em] text-faint">
            <th className="w-8 px-2 pb-2 text-left">#</th>
            <th className="px-2 pb-2 text-left">Player</th>
            <th className="px-2 pb-2 text-right">G</th>
            {stats.map(([key, stat]) => (
              <th key={key} className={`px-2 pb-2 text-right ${key === "y" ? "text-fg" : ""}`}>{stat.short}{key === "y" ? " ↓" : ""}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((point, index) => (
            <tr key={point.id} className={`border-t border-line ${highlighted.includes(point.id) ? "bg-surface-2" : ""}`}>
              <td className="stat-num px-2 py-1.5 text-xs text-faint">{index + 1}</td>
              <td className="px-2 py-1.5">
                <Link to={`/players/${point.id}`} className="hover:text-accent"><PlayerLine player={point} size={24} /></Link>
              </td>
              <td className="stat-num px-2 py-1.5 text-right">{point.games}</td>
              {stats.map(([key, stat]) => (
                <td key={key} className="px-2 py-1.5 text-right">
                  <span className="stat-num inline-flex flex-col items-end leading-tight">
                    {stat.format(point[key])}
                    <small className="text-[10px] font-semibold" style={{ color: percentileColor(point.percentiles[key]) }}>{point.percentiles[key] ?? ""}</small>
                  </span>
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
