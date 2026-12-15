// Head to Head (December 2026, round 7 of the home redesign, Nate's pick: the Duel, with
// its two tabs on one card; round 9 picked the mirror bars). Both faces in team-colour rings,
// points a game as a tug of war, then the headline numbers with each player's finish at the
// position, and every percentile as each player's own bar from the middle, in his team
// colour. A player is swapped with a command-menu popover (shadcn/ui's Command): suggestions
// at the position before typing, search results after.
//
// One `/stats/intelligence` call for both players, so both are ranked against the same pools.
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router-dom";
import { motion, useReducedMotion } from "motion/react";

import { Headshot } from "../explore/common";
import { FinishChip } from "../player/FinishChip";
import { cardValue, positionName, ringColors, statLabel } from "../player/cardParts";
import { CARD_PERCENTILES, CARD_TILES, forPosition } from "../../constants/playerPage";
import { useDebounce } from "../../hooks/useDebounce";
import { usePlayerSearch } from "../../hooks/usePlayerSearch";
import { useIntelligence } from "../../hooks/useInsight";
import { usePlayersById } from "../../hooks/useExplore";
import { NumberTicker } from "./fx";
import { percentileInk } from "../../utils/percentileScale";

function usePair({ ids, result, people, teams, position }) {
  return useMemo(() => {
    const byId = Object.fromEntries((result?.data ?? []).map((row) => [row.player_id, row]));
    const players = ids.map((id) => byId[id] && { ...byId[id], headshot_url: people?.[id]?.headshot_url }).filter(Boolean);
    if (players.length < 2) return null;
    const rings = ringColors(teams?.[players[0].team_abbreviation], teams?.[players[1].team_abbreviation]);
    const stats = forPosition(CARD_PERCENTILES, position).map((stat) => {
      const values = players.map((player) => player.percentiles?.[stat.id] ?? null);
      const leader = values[0] == null || values[1] == null || values[0] === values[1] ? null : values[0] > values[1] ? 0 : 1;
      return { stat, values, leader };
    });
    return { players, rings, stats };
  }, [ids, result, people, teams, position]);
}

/** shadcn/ui's Command in a popover: suggestions at the position, then search results. */
function PlayerSwap({ position, exclude, onPick, season, scoring, league, align = "left" }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [box, setBox] = useState(null);
  const triggerRef = useRef(null);
  const panelRef = useRef(null);
  const debounced = useDebounce(query, 200);
  const search = usePlayerSearch(debounced);
  const leaders = useIntelligence(
    useMemo(() => ({ season, season_type: "REG", metric: "fantasy_ppg", order: "desc", limit: 8, positions: position, scoring, league }), [season, position, scoring, league]),
    { enabled: open && Boolean(position) },
  );
  const faces = usePlayersById(open ? (leaders.data?.data ?? []).map((row) => row.player_id) : []);
  const typing = debounced.trim().length >= 2;
  const options = (typing
    ? (search.data?.data ?? []).filter((player) => !position || player.position === position)
    : (leaders.data?.data ?? []).map((row) => ({ ...row, headshot_url: faces[row.player_id]?.headshot_url }))
  ).filter((player) => !exclude.includes(player.player_id)).slice(0, 7);

  useLayoutEffect(() => {
    if (!open || !triggerRef.current) return;
    const rect = triggerRef.current.getBoundingClientRect();
    setBox({ top: rect.bottom + 6, left: align === "left" ? rect.left : rect.right - 280 });
  }, [open, align]);
  useEffect(() => {
    if (!open) return undefined;
    const close = (event) => {
      if (!panelRef.current?.contains(event.target) && !triggerRef.current?.contains(event.target)) setOpen(false);
    };
    const escape = (event) => event.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", escape);
    window.addEventListener("scroll", () => setOpen(false), { once: true });
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);

  const choose = (player) => {
    onPick(player);
    setOpen(false);
    setQuery("");
  };

  return (
    <>
      <button ref={triggerRef} type="button" onClick={() => setOpen((current) => !current)}
        className="inline-flex h-6 items-center gap-1 rounded-md border border-edge bg-surface-2 px-2 text-[11.5px] font-medium text-muted transition-colors hover:text-fg">
        <svg viewBox="0 0 16 16" width="11" height="11" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M2 5h10l-3-3M14 11H4l3 3" />
        </svg>
        Swap
      </button>
      {open && box && createPortal(
        <motion.div ref={panelRef} initial={{ opacity: 0, y: -4, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ duration: 0.14 }}
          className="fixed z-50 w-[280px] overflow-hidden rounded-xl border border-line shadow-2xl" style={{ top: box.top, left: Math.max(8, box.left), background: "var(--surface-solid)" }}>
          <div className="flex items-center gap-2 border-b border-line px-3">
            <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" className="text-faint" aria-hidden="true"><circle cx="11" cy="11" r="6.5" /><path d="M16 16l4.5 4.5" /></svg>
            <input autoFocus value={query} onChange={(event) => setQuery(event.target.value)} placeholder={`Search ${positionName(position).toLowerCase()}`}
              onKeyDown={(event) => event.key === "Enter" && options[0] && choose(options[0])}
              className="h-10 w-full bg-transparent text-[13px] text-fg outline-none placeholder:text-faint" />
          </div>
          <p className="px-3 pb-1 pt-2 text-[11px] font-medium text-faint">{typing ? "Players" : "Top by points a game"}</p>
          <div className="max-h-[300px] overflow-y-auto p-1">
            {options.length === 0 && <p className="px-2 py-3 text-[12.5px] text-muted">{typing && search.isFetching ? "Searching" : "No players found."}</p>}
            {options.map((player) => (
              <button key={player.player_id} type="button" onClick={() => choose(player)}
                className="flex w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-left transition-colors hover:bg-surface-2">
                <Headshot url={player.headshot_url} name={player.name} size={26} />
                <span className="min-w-0 flex-1 truncate text-[13px] font-medium text-fg">{player.name}</span>
                <span className="stat-num text-[11px] text-faint">{player.team_abbreviation ?? player.team ?? "FA"}</span>
              </button>
            ))}
          </div>
        </motion.div>,
        document.body,
      )}
    </>
  );
}

/** Both faces in team-colour rings with a soft glow, names and a swap button. */
function DuelHeader({ pair, teams, position, ids, onChange, season, scoring, league }) {
  const { players, rings } = pair;
  const pick = (side) => (player) => onChange(side ? [ids[0], player.player_id] : [player.player_id, ids[1]]);
  return (
    <div className="grid grid-cols-2 items-start gap-3">
      {players.map((player, side) => (
        <div key={player.player_id} className="flex min-w-0 flex-col items-center gap-1 text-center">
          <span className="relative">
            <span aria-hidden="true" className="absolute -inset-3 rounded-full blur-xl" style={{ background: `color-mix(in srgb, ${rings[side]} 45%, transparent)` }} />
            <Headshot url={player.headshot_url} name={player.name} className="relative h-[76px] w-[76px] rounded-full"
              style={{ border: `3px solid ${rings[side]}`, background: "var(--surface-2)" }} />
          </span>
          <Link to={`/players/${player.player_id}`} className="mt-0.5 max-w-full truncate text-[15px] font-bold leading-tight text-fg hover:text-accent">{player.name}</Link>
          <span className="flex max-w-full flex-col items-center gap-1 sm:flex-row sm:gap-1.5">
            <span className="max-w-full truncate text-[11.5px] text-muted">{player.position} · {teams?.[player.team_abbreviation]?.name ?? player.team_abbreviation}</span>
            <PlayerSwap position={position} exclude={ids} onPick={pick(side)} season={season} scoring={scoring} league={league} align={side ? "right" : "left"} />
          </span>
        </div>
      ))}
    </div>
  );
}

function Frame({ title, caption, ids, children }) {
  return (
    <section className="glass-card flex min-w-0 flex-col px-5 py-4">
      <div className="mb-3 flex items-baseline justify-between gap-3">
        <div className="flex items-baseline gap-2">
          <h3 className="text-base font-semibold tracking-[-0.012em] text-fg">{title}</h3>
          <span className="text-[12px] text-faint">{caption}</span>
        </div>
        <Link to={`/players/compare?players=${ids.filter(Boolean).join(",")}`} className="text-[12px] font-medium text-muted hover:text-fg">
          Open in Player Comparison
        </Link>
      </div>
      {children}
    </section>
  );
}

function Waiting({ ids, people, isLoading, isError }) {
  if (!ids[1]) return <p className="py-10 text-center text-[13px] text-muted">Pick a second player to compare with {people?.[ids[0]]?.name ?? "the first"}.</p>;
  if (isError) return <p className="py-10 text-center text-[13px] text-muted">Could not load this matchup.</p>;
  return <div className="h-[420px] animate-pulse rounded-lg bg-surface-2" aria-busy={isLoading} />;
}

/** Points a game as a tug of war: each side's share of the two, in team colours. */
function TugOfWar({ pair, valueKey = "fantasy_ppg" }) {
  const reduce = useReducedMotion();
  const [a, b] = pair.players.map((player) => player[valueKey] ?? 0);
  const share = a + b ? a / (a + b) : 0.5;
  return (
    <div className="mt-3">
      <div className="mb-1 flex items-baseline justify-between">
        <NumberTicker value={a} decimals={1} className="text-[17px] font-semibold text-fg" />
        <span className="text-[11.5px] font-medium text-faint">Points a game</span>
        <NumberTicker value={b} decimals={1} className="text-[17px] font-semibold text-fg" />
      </div>
      <div className="relative flex h-2 overflow-hidden rounded-full bg-surface-2">
        <motion.span className="h-full" style={{ background: pair.rings[0] }} initial={{ width: reduce ? `${share * 100}%` : "50%" }}
          whileInView={{ width: `${share * 100}%` }} viewport={{ once: true }} transition={{ type: "spring", stiffness: 70, damping: 16 }} />
        <span className="h-full flex-1" style={{ background: pair.rings[1] }} />
        <span className="absolute inset-y-[-2px] left-1/2 w-[2px] -translate-x-1/2 bg-[color:var(--surface)]" />
      </div>
    </div>
  );
}

/**
 * One stat: each player's number at the ends, his percentile beside it, and his percentile as
 * his own bar growing out from the stat's name in his team colour. The player behind on the
 * stat gets a paler bar. The name column is a fixed width, so every row's bars start in the
 * same place. On a phone the name sits on its own line above the bars, which would otherwise
 * have no room.
 */
function MirrorRow({ label, values, display, leader, rings, index }) {
  const reduce = useReducedMotion();
  const weight = (side) => (leader === null ? "font-semibold text-fg" : leader === side ? "font-bold text-fg" : "font-medium text-muted");
  const percentile = (side) => (
    <span className={`stat-num row-start-2 text-[11px] font-semibold sm:row-start-1 ${side ? "col-start-6" : "col-start-2 text-right"}`}
      style={{ color: percentileInk(values[side]) }}>{values[side] ?? ""}</span>
  );
  return (
    <div className="grid grid-cols-[40px_22px_minmax(0,1fr)_4px_minmax(0,1fr)_22px_40px] items-center gap-x-1.5 gap-y-0.5 py-[3px] sm:grid-cols-[44px_22px_minmax(0,1fr)_128px_minmax(0,1fr)_22px_44px] sm:gap-y-0">
      <span title={label} className="col-span-7 row-start-1 truncate text-center text-[11.5px] font-medium text-muted sm:col-span-1 sm:col-start-4">{label}</span>
      <span className={`stat-num col-start-1 row-start-2 text-[13.5px] sm:row-start-1 ${weight(0)}`}>{display[0]}</span>
      {percentile(0)}
      {[0, 1].map((side) => {
        const width = `${Math.max(2, values[side] ?? 0)}%`;
        const tint = leader === null || leader === side ? rings[side] : `color-mix(in srgb, ${rings[side]} 40%, transparent)`;
        return (
          <span key={side} className={`row-start-2 flex h-[9px] overflow-hidden bg-surface-2 sm:row-start-1 ${side ? "col-start-5 justify-start rounded-r-full" : "col-start-3 justify-end rounded-l-full"}`}>
            {values[side] != null && (
              <motion.i className={`block h-full ${side ? "rounded-r-full" : "rounded-l-full"}`} style={{ background: tint }}
                initial={{ width: reduce ? width : 0 }} whileInView={{ width }} viewport={{ once: true }}
                transition={{ duration: 0.6, delay: index * 0.035, ease: [0.25, 0.8, 0.35, 1] }} />
            )}
          </span>
        );
      })}
      {percentile(1)}
      <span className={`stat-num col-start-7 row-start-2 text-right text-[13.5px] sm:row-start-1 ${weight(1)}`}>{display[1]}</span>
    </div>
  );
}

/** A part of the card: its name on the left, what its numbers are measured against on the right. */
function Part({ title, note }) {
  return (
    <div className="mb-0.5 mt-4 flex items-baseline justify-between gap-3 border-b border-line pb-1">
      <h4 className="text-[13px] font-semibold text-fg">{title}</h4>
      <span className="text-[11.5px] text-faint">{note}</span>
    </div>
  );
}

/** The headline numbers, each with both players' finish at the position. */
function HeadlineRow({ stat, players, position }) {
  const ranks = players.map((player) => player.ranks?.[stat.id] ?? null);
  const leader = ranks[0] == null || ranks[1] == null || ranks[0] === ranks[1] ? null : ranks[0] < ranks[1] ? 0 : 1;
  return (
    <div className="grid grid-cols-[4.2em_auto_minmax(0,1fr)_auto_4.2em] items-center gap-x-2 border-b border-line py-[4px] last:border-0">
      <span className={`stat-num text-[14px] ${leader === 0 ? "font-bold text-fg" : "text-muted"}`}>{cardValue(players[0][stat.id], stat)}</span>
      <FinishChip rank={ranks[0]} position={position} />
      <span className="text-center text-[12px] font-medium text-muted">{stat.long}</span>
      <FinishChip rank={ranks[1]} position={position} />
      <span className={`stat-num text-right text-[14px] ${leader === 1 ? "font-bold text-fg" : "text-muted"}`}>{cardValue(players[1][stat.id], stat)}</span>
    </div>
  );
}

export function HeadToHeadDuel(props) {
  const { ids, people, teams, position, scoring, caption, isLoading, isError } = props;
  const pair = usePair(props);
  return (
    <Frame title="Head to head" caption={caption} ids={ids}>
      {!pair ? <Waiting ids={ids} people={people} isLoading={isLoading} isError={isError} /> : (
        <>
          <DuelHeader pair={pair} teams={teams} position={position} {...props} />
          <TugOfWar pair={pair} />
          <Part title="Headline" note="Finish at the position" />
          {forPosition(CARD_TILES, position).flatMap((group) => group.stats).map((stat) => (
            <HeadlineRow key={stat.id} stat={stat} players={pair.players} position={position} />
          ))}
          <Part title="Percentiles" note={`Among ${positionName(position).toLowerCase()}`} />
          {pair.stats.map((row, index) => (
            <MirrorRow key={row.stat.id} index={index} label={statLabel(row.stat, scoring)} rings={pair.rings}
              display={pair.players.map((player) => cardValue(player[row.stat.id], row.stat))}
              values={row.values} leader={row.leader} />
          ))}
        </>
      )}
    </Frame>
  );
}
