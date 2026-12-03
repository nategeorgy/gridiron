// Swarm: every player at a position on one stat, as a vertical bee swarm on the percentile
// gradient, with up to ten of them named.
//
// The swarms are pre-built per position (constants/swarms.js). The players, their
// percentiles and who is highlighted are usePlayerField, and the side rail's controls are
// ChartRail, both shared with Scatter.
import { useMemo } from "react";
import { Select } from "../components/ui/Select";
import { ExportImageButton } from "../components/explore/ExportImageButton";
import { ChartTooltip, TipCard, useChartTooltip } from "../components/explore/ChartTooltip";
import {
  EXPORT_ZOOM, MarksField, PercentileLegend, PositionField, RailFilters, chartHeight, clickNote, exportSize, fieldSummary,
  positionRule, weeksLabel,
} from "../components/explore/ChartRail";
import { ChartState, ExploreHeader, Foot } from "../components/explore/common";
import { HighlightPanel } from "../components/explore/HighlightPanel";
import { SwarmChart } from "../components/explore/SwarmChart";
import { DEFAULT_HIGHLIGHTS, MAX_HIGHLIGHTS, SCORING_SWARMS, SWARMS, SWARM_POSITIONS } from "../constants/swarms";
import { scoringLabel } from "../constants/scoring";
import { useElementWidth } from "../hooks/useElementWidth";
import { useMediaQuery, usePhone } from "../hooks/useMediaQuery";
import { useMetrics } from "../hooks/useMetrics";
import { usePlayerField } from "../hooks/usePlayerField";
import { useScoring } from "../hooks/useScoring";
import { useSeasons } from "../hooks/useSeasons";
import { useUrlState } from "../hooks/useUrlState";
import { isMetricAvailable, unavailableReason } from "../utils/availability";
import { formatSigned, formatStat } from "../utils/format";
import { isAsIf } from "../utils/qualifiers";

export function SwarmView({ board }) {
  const phone = usePhone();
  const rail = useMediaQuery("(min-width: 1024px)");
  const { seasonOptions, currentSeason } = useSeasons();
  const [position, setPosition] = useUrlState("pos", "WR", SWARM_POSITIONS);
  const [stat, setStat] = useUrlState("stat", SWARMS[position][0].id, SWARMS[position].map((entry) => entry.id));
  const [season, setSeason] = useUrlState("season", String(currentSeason));
  const [weeks, setWeeks] = useUrlState("weeks", "");
  const [marks, setMarks] = useUrlState("marks", "dots", ["dots", "heads"]);
  const [scoring, setScoring] = useScoring();
  const { metrics } = useMetrics();
  const tip = useChartTooltip();
  const [chartRef, chartWidth] = useElementWidth();

  const swarms = SWARMS[position];
  const swarm = swarms.find((entry) => entry.id === stat) ?? swarms[0];
  const metric = metrics[swarm.id];

  const field = usePlayerField({ position, season, weeks, scoring, statIds: swarms.map((entry) => entry.id) });
  const { data, pool, players, person, highlights, qualifiedOnly, isLoading, isError, isPlaceholderData } = field;
  // Everyone in the window the chip allows who has this stat.
  const points = useMemo(() => pool
    .filter((row) => row[swarm.id] !== null && row[swarm.id] !== undefined)
    .map((row) => ({
      ...person(row),
      value: row[swarm.id],
      percentile: row.percentiles?.[swarm.id] ?? null,
      open: isAsIf(row, swarm.id),
    })), [pool, swarm.id, person]);
  // A charted stat not loaded for the weeks picked reads the same for everyone (Pro Football
  // Reference's arrive on Wednesday): that is no data, not a swarm.
  const flat = points.length > 1 && points.every((point) => point.value === points[0].value);
  const drawable = points.length > 0 && !flat;
  const higherIsBetter = metric?.higher_is_better !== false;
  const byId = useMemo(() => Object.fromEntries(points.map((point) => [point.id, point])), [points]);

  const topInStat = useMemo(() => {
    const better = higherIsBetter ? 1 : -1;
    return points.filter((point) => !point.open).sort((a, b) => better * (b.value - a.value)).slice(0, DEFAULT_HIGHLIGHTS).map((point) => point.id);
  }, [points, higherIsBetter]);
  const highlighted = highlights.ids;
  const entries = highlighted.map((id) => ({ id, point: byId[id] ?? null, name: byId[id]?.name ?? players[id]?.name ?? "" }));

  const pickPosition = (next) => {
    setPosition(next);
    if (!SWARMS[next].some((entry) => entry.id === swarm.id)) setStat("");
    highlights.reset();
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
      note={clickNote(highlights, point.id)}
    />
  );

  const counted = `${points.length} ${qualifiedOnly ? "qualified " : ""}${position}${points.length === 1 ? "" : "s"}`;
  const subtitle = `${counted} · ${season} · ${weeksLabel(weeks)}`;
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
  const exportChart = ({ room } = {}) => chart(exportSize(room));
  const height = chartHeight(chartWidth, phone);

  const highlightPanel = (
    <HighlightPanel
      entries={entries}
      candidates={points.filter((point) => !highlighted.includes(point.id))}
      cells={(point) => [{ id: swarm.id, text: format(point.value), percentile: point.percentile, open: point.open }]}
      position={position}
      what="swarm"
      max={MAX_HIGHLIGHTS}
      onAdd={highlights.add}
      onRemove={highlights.remove}
      shortcuts={[
        { label: `Top 5 in ${swarm.label}`, onClick: () => highlights.set(topInStat) },
        { label: "Top 5 fantasy scorers", onClick: highlights.reset },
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

          <section className="glass-card grid grid-cols-[minmax(0,1fr)] gap-4 p-4" aria-label="Swarm options">
            <PositionField position={position} onChange={pickPosition} />
            <div className="[&_select]:w-full">
              <Select label="Swarm" value={swarm.id} onChange={setStat}
                options={swarms.map((entry) => ({
                  value: entry.id,
                  label: entry.label,
                  disabled: !isMetricAvailable(metrics[entry.id], season),
                  hint: unavailableReason(metrics[entry.id], season) ?? undefined,
                }))} />
            </div>
            <MarksField marks={marks} onMarks={setMarks} qualifiedOnly={qualifiedOnly} onQualified={field.setQualifiedOnly}
              rule={positionRule(data, position)} />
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
            ) : chartWidth > 0 && chart({ width: chartWidth, height }, { compact: phone, capWidth: 940, tip, tipFor, onPick: (point) => highlights.toggle(point.id) })}
          </div>

          {data && drawable && (
            <SwarmFoot who={fieldSummary({ data, pool, position, season, weeks, scoring, qualifiedOnly })}
              rule={positionRule(data, position)} points={points} pool={pool} swarm={swarm} />
          )}
        </section>

        {!rail && <section className="glass-card p-4">{highlightPanel}</section>}
      </div>
      <ChartTooltip tip={tip} />
    </div>
  );
}

/** The line under the chart: who is on it, in what window, and what the percentile is. */
function SwarmFoot({ who, rule, points, pool, swarm }) {
  const missing = pool.length - points.length;
  return (
    <Foot>
      {who} The percentile is amongst their position.
      {missing > 0 && (swarm.id.startsWith("ngs_")
        ? ` ${points.length} of them have Next Gen tracking for this stat.`
        : ` ${missing} of them ${missing === 1 ? "has" : "have"} no ${swarm.label.toLowerCase()}.`)}
      {points.some((point) => point.open) && ` Open dots are below the minimum (${rule}) and show where they would rank if qualified.`}
      {" "}Hover a player for their number; click to highlight.
    </Foot>
  );
}
