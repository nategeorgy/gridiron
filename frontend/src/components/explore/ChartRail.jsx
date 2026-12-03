// The side rail Swarm and Scatter share: the filters, the options card and what its
// controls say, and the line under the chart that says who is on it.
import { Select } from "../ui/Select";
import { FilterBar, summarize } from "../ui/FilterBar";
import { Segmented } from "../team/Segmented";
import { ScoringControl } from "../ScoringControl";
import { TimeframeFilter, formatWeeks } from "../TimeframeFilter";
import { Field } from "./common";
import { MAX_HIGHLIGHTS, SWARM_POSITIONS } from "../../constants/swarms";
import { scoringLabel } from "../../constants/scoring";
import { LEGEND_STOPS, percentileColor } from "../../utils/percentileScale";
import { MINIMUM_RULES, minimumRule } from "../../utils/qualifiers";

// An exported chart is laid out this much smaller than the room it has, then enlarged, so
// its type reads at the size a post shows it.
export const EXPORT_ZOOM = 1.42;

/** The chart drawn to an export frame's own shape, so a wide one is not a tall chart shrunk. */
export const exportSize = (room) => (room
  ? { width: Math.round(room.width / EXPORT_ZOOM), height: Math.round(room.height / EXPORT_ZOOM) }
  : { width: 1060, height: 830 });

export const chartHeight = (width, phone) => (phone ? 580 : Math.round(Math.max(600, Math.min(780, width * 0.82))));

/** "Full season", or the weeks picked. */
export const weeksLabel = (weeks) => (weeks ? formatWeeks(weeks.split(",").map(Number)) : "Full season");

export function PercentileLegend() {
  const gradient = LEGEND_STOPS.map((stop) => percentileColor(stop)).join(", ");
  return (
    <div className="stat-num flex items-center gap-2 text-[11px] text-faint" aria-hidden="true">
      0
      <span className="block h-2 w-16 rounded-full sm:w-[104px]" style={{ background: `linear-gradient(90deg, ${gradient})` }} />
      100 pctl
    </div>
  );
}

/** Season, weeks and scoring, the rail's width. */
export function RailFilters({ season, onSeason, seasonOptions, weeks, onWeeks, scoring, onScoring }) {
  return (
    <div className="min-w-0 md:max-w-[340px]">
      <FilterBar
        className="grid grid-cols-[82px_minmax(0,1fr)_112px] gap-2 p-3.5 md:[&_.glass-input]:w-full md:[&_.glass-input]:min-w-0 md:[&_.glass-input]:px-2.5 md:[&_.glass-input]:text-[13px]"
        summary={summarize(season, weeksLabel(weeks), scoringLabel(scoring))}
      >
        <Select label="Season" value={season} onChange={onSeason} options={seasonOptions} />
        <TimeframeFilter weeks={weeks} season={season} onChange={onWeeks} label="Weeks" />
        <ScoringControl scoring={scoring} onChange={onScoring} label="Scoring" bare />
      </FilterBar>
    </div>
  );
}

export function PositionField({ position, onChange, positions = SWARM_POSITIONS }) {
  return (
    <div className="flex flex-col items-start gap-1">
      <Field label="Position">
        <Segmented label="Position" value={position} onChange={onChange}
          options={positions.map((value) => ({ value, label: value }))} />
      </Field>
    </div>
  );
}

/** Dots or headshots, and the Qualified chip. */
export function MarksField({ marks, onMarks, qualifiedOnly, onQualified, rule }) {
  return (
    <Field label="Marks">
      <div className="flex flex-wrap items-center gap-2">
        <Segmented label="Marks" value={marks} onChange={onMarks}
          options={[{ value: "dots", label: "Dots" }, { value: "heads", label: "Headshots" }]} />
        <button
          type="button"
          aria-pressed={qualifiedOnly}
          onClick={() => onQualified(!qualifiedOnly)}
          title={`Only players at the minimum: ${rule}`}
          className={`rounded-full border px-3 py-1 text-xs font-medium transition ${qualifiedOnly ? "text-fg" : "border-dashed border-edge text-muted hover:text-fg"}`}
          style={qualifiedOnly ? { borderColor: "color-mix(in srgb, var(--accent) 55%, transparent)", background: "color-mix(in srgb, var(--accent) 12%, transparent)" } : undefined}
        >
          {qualifiedOnly ? <>Qualified <span aria-hidden="true" className="text-faint">×</span></> : "+ Qualified"}
        </button>
      </div>
    </Field>
  );
}

/** The minimum a position's players qualify at, in words. */
export const positionRule = (data, position) => minimumRule(data?.minimums?.[position] ?? MINIMUM_RULES[position]);

/** "102 qualified WRs (12 routes per team game and 6+ games), 2026 Weeks 1–12, PPR." */
export function fieldSummary({ data, pool, position, season, weeks, scoring, qualifiedOnly }) {
  const games = `${data.min_games}+ game${data.min_games === 1 ? "" : "s"}`;
  const { week_from: from, week_to: to } = data.window ?? {};
  const window = weeks ? weeksLabel(weeks) : from === to ? `Week ${from}` : `Weeks ${from}–${to}`;
  const who = qualifiedOnly
    ? `${pool.length} qualified ${position}s (${positionRule(data, position)} and ${games})`
    : `${pool.length} ${position}s (${games})`;
  return `${who}, ${season} ${window}, ${scoringLabel(scoring)}.`;
}

/** What a click on a player would do, for his hover card. */
export const clickNote = (highlights, id) => (highlights.ids.includes(id)
  ? "Click to remove the highlight"
  : highlights.full ? `${MAX_HIGHLIGHTS} highlighted. Remove one to add another` : "Click to highlight");
