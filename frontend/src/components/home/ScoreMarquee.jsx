// The score ticker across the top of the home page (December 2026, from Bento in Nate's
// round 3 mockups): games moving right to left in one endless strip. Round 10 made it
// something to hold: grab it and drag it either way (a trackpad swipe works too), and it
// carries on a moment after you let go. It stops under the pointer, every game opens its
// page, and it stands still for anyone who has asked for less motion (dragging still works).
// A switch pinned at the left end picks the week just played's finals or the coming week's
// slate, opening on whichever the calendar says is the news, and Full schedule at the right
// end opens that week's schedule. Round 10 mocked up three layouts; Nate picked pinned ends.
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Logo, SlidingTabs } from "./HubParts";
import { gamePath } from "../game/GameLink";
import { dateParts, formatKickoffShort, todayEastern } from "../schedule/kickoff";
import { hasGamePage } from "../../constants";

/** Seconds a game takes to cross: the strip's speed stays the same whatever its length. */
const SECONDS_PER_GAME = 3.6;
/** How long the strip waits after a drag before it moves again. */
const RESUME_MS = 1400;

/**
 * Which week the ticker opens on: the slate once the coming week's first game day has
 * arrived (Thursday, in a normal week), the finals before that. October's ticker's rule.
 */
function openingView(finals, slate) {
  if (!slate.length) return "final";
  if (!finals.length) return "slate";
  const firstDay = slate.map((game) => game.game_date).filter(Boolean).sort()[0];
  return firstDay && todayEastern() >= firstDay ? "slate" : "final";
}

const reducedMotion = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

/**
 * The strip's motion, run by hand rather than by a CSS animation so it can be dragged: an
 * offset into the first of two copies of the strip, advanced every frame and wrapped, so the
 * second copy fills in behind it and the strip never ends. A drag moves the offset and lets
 * go with the speed it had; a horizontal wheel (a trackpad swipe) moves it too.
 */
function useMarquee(resetKey) {
  const viewportRef = useRef(null);
  const trackRef = useRef(null);
  const motion = useRef({ x: 0, velocity: 0, target: null, hovered: false, focused: false, drag: null, resumeAt: 0, width: 0, loops: true });
  const dragged = useRef(false);
  const [dragging, setDragging] = useState(false);
  const [loops, setLoops] = useState(true);

  // Measure one copy of the strip.
  const measure = useCallback(() => {
    const viewport = viewportRef.current;
    const strip = trackRef.current?.firstElementChild;
    if (!viewport || !strip) return;
    const state = motion.current;
    state.width = strip.offsetWidth;
    state.loops = state.width > viewport.clientWidth;
    setLoops(state.loops);
  }, []);

  useLayoutEffect(() => {
    const state = motion.current;
    state.x = 0;
    state.velocity = 0;
    state.target = null;
    measure();
    const observer = new ResizeObserver(measure);
    if (viewportRef.current) observer.observe(viewportRef.current);
    if (trackRef.current?.firstElementChild) observer.observe(trackRef.current.firstElementChild);
    return () => observer.disconnect();
  }, [resetKey, measure]);

  useEffect(() => {
    let frame;
    let last = performance.now();
    const tick = (now) => {
      const seconds = Math.min(0.064, (now - last) / 1000);
      last = now;
      const state = motion.current;
      const track = trackRef.current;
      if (track && state.width) {
        const games = Math.max(1, track.firstElementChild?.querySelectorAll("[data-game]").length ?? 1);
        const speed = state.width / (games * SECONDS_PER_GAME);
        if (!state.loops) {
          state.x = 0;
        } else if (state.drag?.moved) {
          // The pointer sets the offset.
        } else if (state.target != null) {
          const gap = state.target - state.x;
          state.x += Math.abs(gap) < 0.5 ? gap : gap * Math.min(1, seconds * 7);
          if (Math.abs(gap) < 0.5) state.target = null;
        } else if (Math.abs(state.velocity) > 4) {
          state.x += state.velocity * seconds;
          state.velocity *= Math.pow(0.03, seconds);
        } else if (!state.hovered && !state.focused && now >= state.resumeAt && !reducedMotion()) {
          state.x += speed * seconds;
        }
        if (state.loops) state.x = ((state.x % state.width) + state.width) % state.width;
        track.style.transform = `translate3d(${-state.x}px,0,0)`;
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, []);

  // A trackpad swipe sideways moves the strip, and keeps the page from going back a page.
  useEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport) return undefined;
    const onWheel = (event) => {
      if (Math.abs(event.deltaX) <= Math.abs(event.deltaY)) return;
      event.preventDefault();
      const state = motion.current;
      state.target = null;
      state.velocity = 0;
      state.x += event.deltaX;
      state.resumeAt = performance.now() + RESUME_MS;
    };
    viewport.addEventListener("wheel", onWheel, { passive: false });
    return () => viewport.removeEventListener("wheel", onWheel);
  }, []);

  const endDrag = () => {
    const state = motion.current;
    const drag = state.drag;
    state.drag = null;
    if (!drag?.moved) return;
    dragged.current = true;
    state.velocity = reducedMotion() ? 0 : Math.max(-2500, Math.min(2500, drag.velocity));
    state.resumeAt = performance.now() + RESUME_MS;
    setDragging(false);
  };

  const handlers = {
    onPointerEnter: (event) => { if (event.pointerType === "mouse") motion.current.hovered = true; },
    onPointerLeave: () => { motion.current.hovered = false; },
    onPointerDown: (event) => {
      if (event.button !== 0 || !motion.current.loops) return;
      const state = motion.current;
      state.target = null;
      state.velocity = 0;
      state.drag = { pointerId: event.pointerId, startX: event.clientX, startOffset: state.x, lastX: event.clientX, lastTime: performance.now(), velocity: 0, moved: false };
    },
    onPointerMove: (event) => {
      const state = motion.current;
      const drag = state.drag;
      if (!drag || drag.pointerId !== event.pointerId) return;
      const dx = event.clientX - drag.startX;
      // A few pixels of slack, so a click on a game is still a click.
      if (!drag.moved && Math.abs(dx) > 4) {
        drag.moved = true;
        viewportRef.current.setPointerCapture(event.pointerId);
        setDragging(true);
      }
      if (!drag.moved) return;
      const now = performance.now();
      const step = (now - drag.lastTime) / 1000;
      if (step > 0) drag.velocity = drag.velocity * 0.6 + (-(event.clientX - drag.lastX) / step) * 0.4;
      drag.lastX = event.clientX;
      drag.lastTime = now;
      state.x = drag.startOffset - dx;
    },
    onPointerUp: endDrag,
    onPointerCancel: endDrag,
    // A drag that moved the strip must not also open the game it started on.
    onClickCapture: (event) => {
      if (!dragged.current) return;
      dragged.current = false;
      event.preventDefault();
      event.stopPropagation();
    },
    onDragStart: (event) => event.preventDefault(),
    // Tabbing to a game brings it into view and holds the strip still.
    onFocus: (event) => {
      const state = motion.current;
      state.focused = true;
      const viewport = viewportRef.current;
      viewport.scrollLeft = 0;
      const strip = trackRef.current?.firstElementChild;
      if (!strip?.contains(event.target) || !state.loops) return;
      const left = event.target.offsetLeft;
      if (left < state.x + 40 || left > state.x + viewport.clientWidth - 160) state.target = Math.max(0, left - 60);
    },
    onBlur: () => { motion.current.focused = false; },
  };

  return { viewportRef, trackRef, handlers, dragging, loops };
}

function Side({ abbreviation, logo, score, won }) {
  return (
    <span className={`inline-flex items-center gap-[5px] font-medium ${won === false ? "text-muted" : "text-fg"}`}>
      <Logo url={logo} />
      {abbreviation}
      {score != null && <b className="stat-num ml-0.5 font-semibold">{score}</b>}
    </span>
  );
}

function Game({ game, hidden }) {
  const final = game.played && game.away_score != null;
  const awayWon = final ? game.away_score > game.home_score : null;
  const homeWon = final ? game.home_score > game.away_score : null;
  const parts = dateParts(game.game_date);
  const body = final ? (
    <>
      <span className="text-[11.5px] font-medium text-faint">Final</span>
      <Side abbreviation={game.away_abbreviation} logo={game.away_logo_url} score={game.away_score} won={awayWon} />
      <Side abbreviation={game.home_abbreviation} logo={game.home_logo_url} score={game.home_score} won={homeWon} />
    </>
  ) : (
    <>
      <span className="text-[11.5px] font-medium text-faint">
        {parts?.dow} {formatKickoffShort(game.kickoff_time)}
      </span>
      <Side abbreviation={game.away_abbreviation} logo={game.away_logo_url} />
      <span className="text-xs text-faint">at</span>
      <Side abbreviation={game.home_abbreviation} logo={game.home_logo_url} />
      {game.favorite && game.favorite_spread != null && (
        <span className="stat-num text-faint">{game.favorite} {game.favorite_spread}</span>
      )}
    </>
  );
  const className = "inline-flex items-center gap-[9px] rounded-md transition-opacity hover:opacity-80";
  if (!hasGamePage(game.season)) return <span data-game className={className}>{body}</span>;
  const label = final
    ? `${game.away_abbreviation} ${game.away_score}, ${game.home_abbreviation} ${game.home_score}, final`
    : `${game.away_abbreviation} at ${game.home_abbreviation}, ${parts?.dow ?? ""} ${formatKickoffShort(game.kickoff_time)}`;
  return (
    <Link data-game to={gamePath(game.game_id)} draggable={false} tabIndex={hidden ? -1 : undefined} aria-label={label} className={className}>
      {body}
    </Link>
  );
}

function Strip({ games, hidden }) {
  return (
    <div className="flex h-[42px] flex-none items-center gap-6 whitespace-nowrap pr-6 text-[13px]" aria-hidden={hidden || undefined}>
      {games.map((game) => <Game key={game.game_id} game={game} hidden={hidden} />)}
    </div>
  );
}

/** The moving strip itself: two copies, dragged or wheeled, faded at both ends. */
function MovingStrip({ games, resetKey }) {
  const marquee = useMarquee(resetKey);
  return (
    <div ref={marquee.viewportRef} {...marquee.handlers}
      className={`home-marquee relative min-w-0 flex-1 touch-pan-y overflow-hidden ${marquee.loops ? (marquee.dragging ? "cursor-grabbing select-none" : "cursor-grab") : ""}`}>
      <div ref={marquee.trackRef} className="flex w-max will-change-transform">
        <Strip games={games} />
        {marquee.loops && <Strip games={games} hidden />}
      </div>
    </div>
  );
}

/** Full schedule, at the week on show. "Schedule" on a phone, where the row is short. */
function ScheduleLink({ shown }) {
  return (
    <Link to={shown ? `/schedule/games?season=${shown.season}&week=${shown.week}` : "/schedule/games"}
      className="inline-flex h-8 flex-none items-center gap-1.5 whitespace-nowrap rounded-lg border border-edge bg-surface px-3 text-[12.5px] font-semibold text-fg transition-colors hover:border-[color:color-mix(in_srgb,var(--accent)_40%,var(--border))]">
      <span className="sm:hidden">Schedule</span>
      <span className="hidden sm:inline">Full schedule</span>
      <svg viewBox="0 0 16 16" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 8h10M9 4l4 4-4 4" /></svg>
    </Link>
  );
}

export function ScoreMarquee({ scoreboard, isLoading }) {
  const last = scoreboard?.last;
  const next = scoreboard?.next;
  const finals = (last?.games ?? []).filter((game) => game.played);
  const slate = next?.games ?? [];
  const hasBoth = finals.length > 0 && slate.length > 0;
  const finalsLabel = last ? `${last.label} finals` : "Finals";
  const slateLabel = next ? `${next.label} slate` : "Slate";

  // Null until the reader picks a week, so the opening view can follow the calendar.
  const [chosen, setChosen] = useState(null);
  const view = (hasBoth && chosen) || openingView(finals, slate);
  const games = view === "slate" ? slate : finals;
  const shown = view === "slate" ? next : last;

  if (!isLoading && !finals.length && !slate.length) return null;
  const strip = isLoading && !games.length
    ? <div className="h-[42px] flex-1" aria-hidden="true" />
    : <MovingStrip key={view} games={games} resetKey={view} />;

  // One row: the switch pinned at the left end, the button at the right. On a phone the
  // two share a row above the strip.
  return (
    <div className="relative -mx-4 -mt-6 flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-edge px-4 pt-2 sm:flex-nowrap sm:py-1.5">
      {hasBoth && (
        <div className="flex-none">
          <SlidingTabs options={[finalsLabel, slateLabel]} value={view === "slate" ? slateLabel : finalsLabel} label="Which week"
            onChange={(label) => setChosen(label === slateLabel ? "slate" : "final")} />
        </div>
      )}
      <div className="ml-auto flex-none sm:order-last sm:ml-0"><ScheduleLink shown={shown} /></div>
      <div className="order-last -mx-4 flex min-w-0 basis-full sm:order-none sm:mx-0 sm:flex-1 sm:basis-auto">{strip}</div>
    </div>
  );
}
