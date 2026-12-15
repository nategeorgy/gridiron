// Weekly Finishes (December 2026, round 7 of the home redesign, Nate's pick): each of a
// position's top scorers as a row of blocks, one per week (Tremor's tracker) with a tooltip,
// coloured by the five finish bands, and a ring for the share of his games in the top 12
// (backs and receivers) or the top 8 (quarterbacks and tight ends), Tremor's progress circle.
// Same request as the old grid (`/stats/weekly-finishes`). It fits beside Head to Head at
// 1,440px, which the old grid did not. It always lists 18 players (Nate, December 2026),
// spaced to end level with Head to Head beside it.
import { useMemo } from "react";
import { Link } from "react-router-dom";

import { Card, FillBox } from "./primitives";
import { Headshot } from "../explore/common";
import { finishBands, finishTier } from "../player/FinishChip";
import { useMediaQuery, usePhone } from "../../hooks/useMediaQuery";
import { scoringLabel } from "../../constants/scoring";
import { shortName } from "../../utils/format";
import { SlidingTabs } from "./HubParts";
import { ProgressRing, Tracker } from "./fx";

const POSITIONS = ["QB", "RB", "WR", "TE"];
const PLURALS = { QB: "quarterbacks", RB: "running backs", WR: "receivers", TE: "tight ends" };
const one = (value) => (value == null ? "-" : Number(value).toFixed(1));
// The ring counts the weeks a player finished in the top N at his position (Nate's numbers,
// December 2026). The blocks keep the five finish bands.
const RING_TOP = { QB: 8, RB: 12, WR: 12, TE: 8 };
const HATCH = "repeating-linear-gradient(135deg, color-mix(in srgb, var(--fg) 9%, transparent) 0 3px, transparent 3px 7px)";

/** The rows, the weeks played, and each row's weeks in the ring's top N. */
function useFinishRows(result, position) {
  return useMemo(() => {
    const lastWeek = result?.last_week ?? 0;
    const weeks = (result?.weeks ?? []).filter((week) => week <= lastWeek);
    const rows = (result?.data ?? []).map((row) => {
      const ranks = Object.values(row.finishes ?? {});
      return { ...row, top: ranks.filter((rank) => rank <= RING_TOP[position]).length, played: ranks.length };
    });
    return { rows, weeks, lastWeek };
  }, [result, position]);
}

function Head({ season, scoring, position, onPositionChange, minGames, lastWeek }) {
  return (
    <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
      <div>
        <h3 className="text-base font-semibold tracking-[-0.012em] text-fg">Weekly finishes</h3>
        <p className="mt-0.5 text-[12.5px] text-muted">
          Top {PLURALS[position]} by points, {season} {scoringLabel(scoring)}, Weeks 1 to {lastWeek || "-"}, {minGames}+ games
        </p>
      </div>
      <SlidingTabs options={POSITIONS} value={position} onChange={onPositionChange} label="Position" />
    </div>
  );
}

function Key({ position }) {
  return (
    <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted">
      {finishBands(position).map((band) => {
        const tier = finishTier(band.from, position);
        return (
          <span key={band.label} className="stat-num rounded-md px-1.5 py-px font-semibold" style={{ background: tier.background, color: tier.color }}>{band.label}</span>
        );
      })}
      <span className="inline-flex items-center gap-1"><i className="h-3 w-3 rounded-[3px]" style={{ background: HATCH }} />bye</span>
    </div>
  );
}

function Footer({ position }) {
  return (
    <div className="mt-auto pt-3">
      <Link to={`/leaderboards/fantasy?positions=${position}`} className="text-[12px] font-medium text-muted transition hover:text-fg">Full fantasy board</Link>
    </div>
  );
}

function weekItem(row, week, position, withLabel = true) {
  const rank = row.finishes?.[week];
  if (row.byes?.includes(week)) return { key: week, color: HATCH, label: "", tip: `Week ${week}: bye` };
  if (rank == null) return { key: week, color: "var(--surface-2)", ink: "var(--faint)", label: withLabel ? "·" : "", tip: `Week ${week}: did not play` };
  const tier = finishTier(rank, position);
  return { key: week, color: tier.background, ink: tier.color, label: withLabel ? rank : "", tip: `Week ${week}: ${position}${rank}, ${one(row.points?.[week])} pts` };
}

/** How many players the card lists, whatever the height beside it. */
const PLAYERS = 18;
/** A row's height on its own (below 1,100px, where nothing sits beside the card)... */
const TRACKER_ROW = 36;
/** ...and the least it may shrink to beside Head to Head, the ring being 30px. Head to Head
 *  leaves 643px for the rows at every width with a receiver, quarterback or tight end pair
 *  (35.7px a row) and 755px with a back pair (41.9px), so the rows never set the height. */
const TRACKER_ROW_MIN = 32;

export function FinishesTracker(props) {
  const { position, result, isLoading } = props;
  const { rows, weeks, lastWeek } = useFinishRows(result, position);
  const phone = usePhone();
  const paired = useMediaQuery("(min-width: 1100px)");
  const top = RING_TOP[position];
  return (
    <Card className="p-5">
      <Head {...props} lastWeek={lastWeek} />
      {!rows.length ? <div className="h-80 animate-pulse rounded-lg bg-surface-2" aria-busy={isLoading} /> : (
        <>
          <div className="grid grid-cols-[18px_24px_minmax(110px,150px)_minmax(0,1fr)_38px_44px] items-center gap-x-2.5 border-b border-line pb-1.5 text-[11px] font-medium text-faint">
            <span /><span /><span>Player</span>
            <span className="flex justify-between"><span>Week 1</span><span>Week {lastWeek}</span></span>
            <span className="text-center">Top {top}</span>
            <span className="text-right">PPG</span>
          </div>
          <FillBox minHeight={PLAYERS * (paired ? TRACKER_ROW_MIN : TRACKER_ROW)}>
            {({ height }) => rows.slice(0, PLAYERS).map((row, index) => (
              <div key={row.player_id} className="grid grid-cols-[18px_24px_minmax(110px,150px)_minmax(0,1fr)_38px_44px] items-center gap-x-2.5" style={{ height: Math.max(TRACKER_ROW_MIN, height / PLAYERS) }}>
                <span className="stat-num text-right text-[11px] text-faint">{index + 1}</span>
                <Headshot url={row.headshot_url} name={row.name} size={24} />
                <Link to={`/players/${row.player_id}`} className="min-w-0 truncate text-[13px] font-semibold text-fg hover:text-accent">
                  {shortName(row.name)} <span className="text-[11px] font-normal text-faint">{row.team}</span>
                </Link>
                <Tracker items={weeks.map((week) => weekItem(row, week, position, !phone))} height={24} />
                <span className="flex justify-center">
                  <span title={`${row.top} of ${row.played} games in the top ${top}`}>
                    <ProgressRing value={row.played ? row.top / row.played : 0} size={30} stroke={3.5} delay={index * 0.03}>
                      <span className="stat-num text-[10.5px] font-semibold text-fg">{row.top}</span>
                    </ProgressRing>
                  </span>
                </span>
                <span className="stat-num text-right text-[13.5px] font-bold text-fg">{one(row.fantasy_ppg)}</span>
              </div>
            ))}
          </FillBox>
          <Key position={position} />
        </>
      )}
      <Footer position={position} />
    </Card>
  );
}
