// "Week N leaders": the top three at each position in the week just played, as a row of
// headshot cards on their team's colour (December 2026, from Nate's round 3 mockups). The
// twelve run highest score first and scroll sideways; the arrows by the heading move them
// most of a screen at a time. Every card opens the player.
import { useRef } from "react";
import { Link } from "react-router-dom";
import { Logo, SectionHead } from "./HubParts";
import { FinishChip } from "../player/FinishChip";
import { sizedHeadshot } from "../../utils/headshot";
import { statLine } from "../../utils/statLine";

const POSITIONS = ["QB", "RB", "WR", "TE"];

function Chevron({ back }) {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={back ? "m15 18-6-6 6-6" : "m9 18 6-6-6-6"} />
    </svg>
  );
}

function LeaderCard({ row, team }) {
  const color = team?.color ?? "#3f3f46";
  const won = row.team_score > row.opponent_score ? "W" : row.team_score < row.opponent_score ? "L" : "T";
  return (
    <Link to={`/players/${row.player_id}`} className="glass-card home-lift relative block snap-start overflow-hidden">
      <div className="relative aspect-[1/0.9] overflow-hidden"
        style={{ background: `linear-gradient(160deg, ${color}, color-mix(in srgb, ${color} 40%, #000))` }}>
        {row.headshot_url && (
          <img src={sizedHeadshot(row.headshot_url, 400)} alt="" loading="lazy"
            className="absolute inset-x-0 bottom-[-2%] mx-auto w-[96%]" />
        )}
        <span className="absolute left-2.5 top-2.5 grid h-[30px] w-[30px] place-items-center rounded-full bg-white/90">
          <Logo url={team?.logo_url} size={22} />
        </span>
        {/* An opaque backing for the chip's translucent tint over the team colour. `flex` makes
            it hug the chip; as a block it took the text's 24px line height and showed below it. */}
        <span className="absolute right-2.5 top-2.5 flex rounded-md bg-surface">
          <FinishChip rank={row.rank} position={row.position} />
        </span>
      </div>
      <div className="px-3.5 pb-3.5 pt-3">
        <div className="stat-num text-2xl font-semibold leading-none tracking-[-0.02em] text-fg">
          {Number(row.pts).toFixed(1)}
          <small className="ml-1 text-xs font-medium tracking-normal text-muted">pts</small>
        </div>
        <b className="mt-[7px] block truncate text-[14.5px] font-semibold leading-tight text-fg">{row.name}</b>
        <span className="mt-0.5 block truncate text-[12.5px] leading-snug text-muted">{statLine(row.position, row)}</span>
        <span className="block text-[12.5px] leading-snug text-faint">
          {row.home ? "vs" : "at"} {row.opponent}, {won} {row.team_score}-{row.opponent_score}
        </span>
      </div>
    </Link>
  );
}

export function WeekLeadersRail({ data, teams, isLoading }) {
  const railRef = useRef(null);
  const rows = POSITIONS.flatMap((position) =>
    (data?.leaders?.[position] ?? []).slice(0, 3).map((row, index) => ({ ...row, position, rank: row.rank ?? index + 1 })),
  ).sort((a, b) => b.pts - a.pts);

  const move = (direction) => {
    const rail = railRef.current;
    if (!rail) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    rail.scrollBy({ left: direction * rail.clientWidth * 0.8, behavior: reduce ? "auto" : "smooth" });
  };

  if (!isLoading && !rows.length) return null;
  return (
    <section>
      <SectionHead title={data?.week ? `Week ${data.week} leaders` : "The week's leaders"}>
        <div className="flex items-center gap-2">
          <span className="mr-1.5 hidden text-[13.5px] text-muted sm:inline">The top three at each position</span>
          {[-1, 1].map((direction) => (
            <button key={direction} type="button" onClick={() => move(direction)} aria-label={direction < 0 ? "Back" : "Forward"}
              className="grid h-8 w-8 place-items-center rounded-lg border border-edge bg-surface text-muted transition-colors hover:text-fg">
              <Chevron back={direction < 0} />
            </button>
          ))}
        </div>
      </SectionHead>
      <div ref={railRef}
        className="home-rail -mx-0.5 -mt-1 grid snap-x snap-mandatory auto-cols-[clamp(176px,16.4vw,204px)] grid-flow-col gap-4 overflow-x-auto px-0.5 pb-3.5 pt-1">
        {isLoading && !rows.length
          ? Array.from({ length: 7 }, (_, index) => <div key={index} className="glass-card h-[300px] animate-pulse" />)
          : rows.map((row) => <LeaderCard key={`${row.position}-${row.player_id}`} row={row} team={teams[row.team]} />)}
      </div>
    </section>
  );
}
