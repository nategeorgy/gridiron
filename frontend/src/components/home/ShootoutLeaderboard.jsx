// The Shootout Meter (December 2026, round 7 of the home redesign, Nate's pick): the coming
// week's highest total as a featured card with Magic UI's border beam running round it, then
// every game as a bar of its two implied totals (Tremor's bar list), counting up as it
// scrolls in. Read from the scoreboard's `next` window, which already carries every line and
// implied total, so it costs no request.
//
// The heat colours run blue to amber to orange. Never green or red: those mean good and bad here.
import { useMemo } from "react";
import { Link } from "react-router-dom";
import { motion, useReducedMotion } from "motion/react";

import { Card } from "./primitives";
import { Logo } from "./HubParts";
import { gameColors } from "../game/colors";
import { BorderBeam, NumberTicker } from "./fx";

// Cool to hot: the scale's middle and hot end tint the featured game.
const HEAT = ["var(--series-1)", "var(--warn)", "var(--series-2)"];
const one = (value) => (value == null ? "-" : Number(value).toFixed(1));

/** Kickoff as the league quotes it: always Eastern. "Sun 1:00". */
function kickoff(game) {
  const day = new Date(`${game.game_date}T12:00:00`).toLocaleDateString("en-US", { weekday: "short" });
  if (!game.kickoff_time) return day;
  const [hours, minutes] = game.kickoff_time.split(":").map(Number);
  return `${day} ${((hours + 11) % 12) + 1}:${String(minutes).padStart(2, "0")}`;
}

/** The priced games, highest total first (played ones last), and how many have no line. */
function useSlate(upcoming) {
  return useMemo(() => {
    const all = upcoming?.games ?? [];
    const games = all.filter((game) => game.away_implied != null && game.home_implied != null && game.total_line != null)
      .sort((a, b) => (a.played - b.played) || (b.total_line - a.total_line));
    return { games, unpriced: all.length - games.length };
  }, [upcoming]);
}

function Head({ upcoming, children }) {
  return (
    <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
      <div>
        <h3 className="text-base font-semibold tracking-[-0.012em] text-fg">Shootout meter</h3>
        <p className="mt-0.5 text-[12.5px] text-muted">{upcoming ? `Week ${upcoming.week} game totals and each team's implied points` : "The coming week's totals"}</p>
      </div>
      {children}
    </div>
  );
}

function Footer({ upcoming, unpriced }) {
  return (
    <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-3">
      <Link to={upcoming ? `/schedule/games?week=${upcoming.week}` : "/schedule/games"} className="text-[12px] font-medium text-muted transition hover:text-fg">
        Week {upcoming?.week ?? ""} games
      </Link>
      {unpriced > 0 && <span className="text-[11.5px] text-faint">{unpriced} game{unpriced === 1 ? " has" : "s have"} no line yet</span>}
    </div>
  );
}

/** The two implied totals as one bar in team colours, numbers at the ends. */
function SplitBar({ game, teams, height = 8, numbers = true }) {
  const colors = gameColors(teams?.[game.away_abbreviation], teams?.[game.home_abbreviation]);
  return (
    <div className={`stat-num grid items-center gap-2 text-[11.5px] text-muted ${numbers ? "grid-cols-[2.2em_minmax(0,1fr)_2.2em]" : ""}`}>
      {numbers && <span>{one(game.away_implied)}</span>}
      <div className="flex gap-0.5 overflow-hidden rounded-full" style={{ height }}>
        <i style={{ flex: game.away_implied, background: colors.away }} />
        <i style={{ flex: game.home_implied, background: colors.home }} />
      </div>
      {numbers && <span className="text-right">{one(game.home_implied)}</span>}
    </div>
  );
}

function Matchup({ game, size = 18, className = "" }) {
  return (
    <span className={`flex min-w-0 items-center gap-[5px] whitespace-nowrap text-[13px] font-semibold text-fg ${className}`}>
      <Logo url={game.away_logo_url} size={size} />{game.away_abbreviation}
      <span className="mx-0.5 text-[11px] font-normal text-faint">at</span>
      <Logo url={game.home_logo_url} size={size} />{game.home_abbreviation}
    </span>
  );
}

export function ShootoutLeaderboard({ upcoming, teams, isLoading }) {
  const { games, unpriced } = useSlate(upcoming);
  const reduce = useReducedMotion();
  const open = games.filter((game) => !game.played);
  const top = open[0];
  const max = Math.max(...games.map((game) => game.total_line), 1);
  return (
    <Card className="p-5">
      <Head upcoming={upcoming} />
      {!top ? <div className="h-80 animate-pulse rounded-lg bg-surface-2" aria-busy={isLoading} /> : (
        <>
          <Link to={`/games/${top.game_id}`} className="relative block rounded-xl border border-edge bg-surface-2 px-4 py-3.5">
            <BorderBeam size={110} duration={6} from={HEAT[2]} to={HEAT[1]} />
            <span className="flex items-center justify-between gap-3">
              <span className="rounded-full px-2 py-0.5 text-[11px] font-semibold" style={{ background: `color-mix(in srgb, ${HEAT[2]} 18%, transparent)`, color: `color-mix(in srgb, ${HEAT[2]} 70%, var(--fg))` }}>
                Highest total
              </span>
              <span className="text-[11.5px] text-faint">{kickoff(top)} ET</span>
            </span>
            <span className="mt-2.5 flex items-end justify-between gap-3">
              <Matchup game={top} size={26} className="text-[16px]" />
              <NumberTicker value={top.total_line} decimals={1} from={0} className="text-[32px] font-semibold leading-none tracking-[-0.03em] text-fg" />
            </span>
            <span className="mt-3 block"><SplitBar game={top} teams={teams} height={10} /></span>
          </Link>
          <div className="mt-3">
            {games.filter((game) => game !== top).map((game, index) => {
              const colors = gameColors(teams?.[game.away_abbreviation], teams?.[game.home_abbreviation]);
              const width = `${(game.total_line / max) * 100}%`;
              return (
                <Link key={game.game_id} to={`/games/${game.game_id}`}
                  className={`grid grid-cols-[1.3em_7.2em_minmax(0,1fr)_2.6em] items-center gap-x-2.5 rounded-md px-1 py-[5px] transition-colors hover:bg-surface-2 ${game.played ? "opacity-55" : ""}`}>
                  <span className="stat-num text-right text-[11px] text-faint">{index + 2}</span>
                  <Matchup game={game} size={16} className="text-[12.5px]" />
                  <motion.span className="stat-num flex h-[18px] gap-0.5 overflow-hidden rounded-[5px] text-[10.5px] font-semibold"
                    initial={{ width: reduce ? width : 0 }} whileInView={{ width }} viewport={{ once: true }}
                    transition={{ duration: 0.55, delay: reduce ? 0 : index * 0.035, ease: [0.25, 0.8, 0.35, 1] }}>
                    <i className="flex items-center pl-1.5 not-italic" style={{ flex: game.away_implied, background: `color-mix(in srgb, ${colors.away} 55%, var(--surface))`, color: "var(--fg)" }}>{one(game.away_implied)}</i>
                    <i className="flex items-center justify-end pr-1.5 not-italic" style={{ flex: game.home_implied, background: `color-mix(in srgb, ${colors.home} 55%, var(--surface))`, color: "var(--fg)" }}>{one(game.home_implied)}</i>
                  </motion.span>
                  <span className="stat-num text-right text-[13px] font-semibold text-fg">
                    {game.played ? `${game.away_score}-${game.home_score}` : <NumberTicker value={game.total_line} decimals={1} from={30} delay={index * 0.035} />}
                  </span>
                </Link>
              );
            })}
          </div>
        </>
      )}
      <Footer upcoming={upcoming} unpriced={unpriced} />
    </Card>
  );
}
