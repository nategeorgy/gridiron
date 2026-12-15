// Shared pieces of the home page's cards (December 2026, Nate's round 3 layout).
//
// Every card on the page opens something: a page, or a bigger version of itself in a
// dialog. A card holds links and tabs of its own too, and a link cannot sit inside
// another, so the card is made clickable with an overlay (the game cards' pattern in
// components/game/GameLink.jsx): `HubCard` lays a link or a button over the whole card,
// and anything inside that must stay clickable on its own lifts above it with `ABOVE`.
import { useLayoutEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Headshot } from "../explore/common";
import { sizedHeadshot } from "../../utils/headshot";

/** Lifts a link or a control above its card's overlay. */
export const ABOVE = "relative z-[1]";

const OVERLAY =
  "absolute inset-0 z-0 rounded-[inherit] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";

/** A section's heading row: the title on the left, a note or a control on the right. */
export function SectionHead({ title, children }) {
  return (
    <div className="mb-4 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-2">
      <h2 className="text-[clamp(20px,2.1vw,25px)] font-semibold leading-tight tracking-[-0.025em] text-fg">{title}</h2>
      {children}
    </div>
  );
}

/** The arrow in a card's corner, which nudges toward the corner on hover. */
export function ArrowIcon({ className = "" }) {
  return (
    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2"
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={`home-arrow shrink-0 text-faint ${className}`}>
      <path d="M7 17 17 7M8 7h9v9" />
    </svg>
  );
}

/** The overlay that makes a whole card open `to` (a path) or call `onOpen`. */
export function CardOverlay({ to, onOpen, label }) {
  if (to) return <Link to={to} aria-label={label} className={OVERLAY} />;
  if (onOpen) return <button type="button" onClick={onOpen} aria-label={label} className={OVERLAY} />;
  return null;
}

/**
 * A hub card: title, subtitle and arrow, a body, and a footer line saying where it goes.
 * The whole card opens `to` (or calls `onOpen`); the footer is the words for it.
 */
export function HubCard({ title, sub, to, onOpen, footer, children, className = "" }) {
  return (
    <section className={`glass-card home-lift relative flex min-w-0 flex-col px-5 py-[18px] ${className}`}>
      <CardOverlay to={to} onOpen={onOpen} label={footer ?? title} />
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-base font-semibold leading-snug tracking-[-0.012em] text-fg">{title}</h3>
          {sub && <p className="mt-0.5 text-[13px] leading-snug text-muted">{sub}</p>}
        </div>
        <ArrowIcon className="mt-0.5" />
      </div>
      <div className="mt-3.5 flex min-h-0 flex-1 flex-col">{children}</div>
      {footer && <div className="mt-3.5 border-t border-edge pt-3 text-[13px] font-medium text-muted">{footer}</div>}
    </section>
  );
}

/**
 * Position tabs with one highlight that slides to the tab picked. `options` is a list of
 * strings. The highlight is measured from the picked tab, so it fits any label.
 */
export function SlidingTabs({ options, value, onChange, label }) {
  const trackRef = useRef(null);
  const [cursor, setCursor] = useState(null);

  useLayoutEffect(() => {
    const track = trackRef.current;
    if (!track) return undefined;
    const place = () => {
      const button = track.querySelector(`[data-tab="${value}"]`);
      if (button) setCursor({ left: button.offsetLeft, width: button.offsetWidth });
    };
    place();
    const observer = new ResizeObserver(place);
    observer.observe(track);
    return () => observer.disconnect();
  }, [value, options]);

  return (
    <div ref={trackRef} role="tablist" aria-label={label}
      className={`${ABOVE} inline-flex gap-0.5 self-start rounded-lg bg-surface-2 p-[3px]`}>
      {cursor && (
        <span aria-hidden="true"
          className="absolute bottom-[3px] top-[3px] rounded-md bg-surface shadow-[0_1px_3px_rgba(0,0,0,0.35)] transition-[transform,width] duration-300 ease-[cubic-bezier(.3,1.3,.5,1)] motion-reduce:transition-none"
          style={{ left: 0, width: cursor.width, transform: `translateX(${cursor.left}px)` }} />
      )}
      {options.map((option) => {
        const active = option === value;
        return (
          <button key={option} type="button" role="tab" aria-selected={active} data-tab={option}
            onClick={() => onChange(option)}
            className={`relative z-[1] h-7 rounded-md px-3 text-[12.5px] font-semibold transition-colors ${active ? "text-fg" : "text-muted hover:text-fg"}`}>
            {option}
          </button>
        );
      })}
    </div>
  );
}

/** A round headshot at `size` pixels, asked of the CDN at the size it is drawn. */
export function Face({ url, name, size = 28 }) {
  return <Headshot url={sizedHeadshot(url, size * 2)} name={name} size={size} />;
}

/** A team logo, or nothing when the team has none. */
export function Logo({ url, size = 18, className = "" }) {
  if (!url) return null;
  return <img src={url} alt="" width={size} height={size} loading="lazy" className={`shrink-0 object-contain ${className}`} />;
}

const SUFFIX = / (Jr\.|Sr\.|II|III|IV|V)$/;

/** "Kenneth Walker III" to "K. Walker". */
export function shortName(name = "") {
  const words = name.replace(SUFFIX, "").split(" ");
  return words.length > 1 ? `${words[0][0]}. ${words.slice(1).join(" ")}` : name;
}

/** "Jaxon Smith-Njigba" to "Smith-Njigba". */
export function lastName(name = "") {
  const words = name.replace(SUFFIX, "").split(" ");
  return words.length > 1 ? words.slice(1).join(" ") : name;
}

/** "Arizona Cardinals" to "Cardinals": every NFL nickname is the name's last word. */
export function nickname(teamName = "") {
  return teamName.split(" ").slice(-1)[0];
}

/** A card body's loading and empty states, sized like the rows they stand in for. */
export function HubState({ isLoading, isError, isEmpty, rows = 5, empty = "Nothing to show yet." }) {
  if (isLoading) {
    return (
      <div className="space-y-2.5" aria-hidden="true">
        {Array.from({ length: rows }, (_, index) => (
          <div key={index} className="h-7 animate-pulse rounded-md bg-surface-2" />
        ))}
      </div>
    );
  }
  if (isError) return <p className="text-[13px] text-muted">Could not load this. Try again in a minute.</p>;
  if (isEmpty) return <p className="text-[13px] text-muted">{empty}</p>;
  return null;
}
