// Shared furniture for the Command Center cards (M10).
//
// The home page is a dashboard rather than a document: it is scanned, not read, so
// every card shares one head, one tab control and one set of loading/empty states.
// Pulling them out here is what keeps eight cards from drifting into eight slightly
// different treatments of the same thing.
import { Fragment } from "react";
import { Link } from "react-router-dom";
import { PositionTag } from "../PositionTag";
import { useElementSize } from "../../hooks/useElementSize";

export function Card({ children, className = "" }) {
  return <section className={`glass-card flex min-w-0 flex-col p-4 ${className}`}>{children}</section>;
}

/**
 * The part of a card that takes whatever height its band leaves it (October 2026).
 *
 * The home page's two-column bands stretch both columns to the taller one so no gap opens
 * under a shorter card, and one card in each band then fills the space with more of its own
 * rows rather than blank space. The contents are drawn in an absolutely placed box, so they
 * never prop the band open: the band's height comes from the cards' natural heights and
 * `minHeight`, and `children(size)` lays out for the size that leaves. Nothing measured
 * feeds back into the layout it was measured from, so it cannot oscillate.
 */
export function FillBox({ minHeight, className = "", children }) {
  const [ref, size] = useElementSize();
  return (
    <div ref={ref} className="relative flex-1" style={{ minHeight }}>
      {size.height > 0 && <div className={`absolute inset-0 ${className}`}>{children(size)}</div>}
    </div>
  );
}

export function CardHead({ title, sub, children }) {
  return (
    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
      <div className="flex flex-wrap items-baseline gap-2">
        <h3 className="text-sm font-semibold tracking-tight text-fg">{title}</h3>
        {sub && <span className="text-[11px] font-medium text-faint">{sub}</span>}
      </div>
      {children}
    </div>
  );
}

/** A segmented control. `options` is [{ value, label }]. */
export function Tabs({ options, value, onChange, label }) {
  return (
    <div role="group" aria-label={label} className="flex gap-[3px] rounded-[10px] border border-edge bg-surface-2 p-[3px]">
      {options.map((option) => {
        const active = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(option.value)}
            className={`whitespace-nowrap rounded-md px-2.5 py-1.5 text-[10.5px] font-semibold tracking-wide transition ${
              active ? "bg-accent text-[color:var(--accent-ink)]" : "text-muted hover:text-fg"
            }`}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

/** Player name + position chip + team, linking to the profile. */
export function PlayerCell({ playerId, name, position, team, rank }) {
  return (
    <>
      {rank != null && <span className="stat-num mr-1.5 text-[11px] text-faint">{rank}</span>}
      <Link to={`/players/${playerId}`} className="font-semibold text-fg hover:text-accent">
        {name}
      </Link>
      {position && <PositionTag position={position} variant="quiet" className="ml-1.5" />}
      {team && <span className="ml-1.5 text-[10.5px] text-faint">{team}</span>}
    </>
  );
}

/** Uniform loading / error / empty states, so no card invents its own. */
export function CardState({ isLoading, isError, isEmpty, empty = "Nothing to show yet.", rows = 4 }) {
  if (isLoading) {
    return (
      <div className="space-y-2 py-1" aria-busy="true">
        {Array.from({ length: rows }).map((_, index) => (
          <div key={index} className="h-7 animate-pulse rounded-lg bg-surface-2/70" />
        ))}
      </div>
    );
  }
  if (isError) return <p className="py-6 text-center text-xs text-muted">Couldn't load this. Is the API running?</p>;
  if (isEmpty) return <p className="py-6 text-center text-xs text-muted">{empty}</p>;
  return null;
}

// `mt-auto` keeps the link at the foot of a card its band has stretched, so any spare
// height sits above the link rather than below it.
export function CardLink({ to, children }) {
  return (
    <div className="mt-auto pt-3">
      <Link to={to} className="inline-block py-1.5 text-[11.5px] font-semibold text-muted transition hover:text-accent">
        {children} →
      </Link>
    </div>
  );
}

/**
 * A table that scrolls sideways rather than crushing its columns in a narrow rail.
 * `phoneMinWidth` overrides the floor below sm, for a table that restacks itself to fit
 * a phone instead of scrolling there.
 */
export function ScrollTable({ minWidth = 430, phoneMinWidth = minWidth, children }) {
  return (
    <div className="overflow-x-auto">
      <table
        className="w-full min-w-[var(--table-min-phone)] text-left text-sm sm:min-w-[var(--table-min)]"
        style={{ "--table-min": `${minWidth}px`, "--table-min-phone": `${phoneMinWidth}px` }}
      >
        {children}
      </table>
    </div>
  );
}

export function Th({ children, align = "right", className = "" }) {
  return (
    <th
      className={`whitespace-nowrap pb-2 text-[9.5px] font-bold uppercase tracking-[0.07em] text-faint ${
        align === "left" ? "text-left" : "text-right"
      } ${className}`}
    >
      {children}
    </th>
  );
}

/** A chapter heading: the title, a line under it, and anything on the right. */
export function Chapter({ title, sub, children }) {
  return (
    <div className="mb-4 flex flex-wrap items-end justify-between gap-x-4 gap-y-2">
      <div className="min-w-0">
        <h2 className="text-[clamp(20px,2.1vw,25px)] font-semibold leading-tight tracking-[-0.025em] text-fg">{title}</h2>
        {sub && <p className="mt-1 text-[13.5px] text-muted">{sub}</p>}
      </div>
      {children}
    </div>
  );
}

/**
 * Two columns from 1,100px, one below. Both columns stretch to the taller one, and each
 * column's last card takes what is left (Weekly Finishes and Matchups fill it with rows, `FillBox` below).
 */
export function Band({ template, columns }) {
  return (
    <div className="grid items-stretch gap-4 min-[1100px]:[grid-template-columns:var(--band)]" style={{ "--band": template }}>
      {columns.map((cards, column) => (
        <div key={column} className="flex min-w-0 flex-col gap-4 [&>*:last-child]:flex-1">
          {cards.filter(Boolean).map((card, index) => <Fragment key={index}>{card}</Fragment>)}
        </div>
      ))}
    </div>
  );
}
