// Swarm's and Scatter's highlighted players: who is named on the chart, each with his
// numbers and their percentiles, a search to add someone, and the shortcuts.
//
// Adding someone searches the chart's own players rather than the whole site, so nobody
// can be picked who is not on the chart. The result list is a Popover (portalled): the
// rail is a glass card, which would otherwise paint it under the card below.
import { useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Popover } from "../ui/Popover";
import { AsIfNumber } from "../AsIfNumber";
import { ordinal } from "../../utils/format";
import { percentileFill } from "../../utils/percentileScale";
import { Headshot } from "./common";

const MAX_RESULTS = 8;
const fold = (text) => text.normalize("NFD").replace(/[̀-ͯ'.]/g, "").toLowerCase();

function AddPlayer({ candidates, onAdd, full, max, position, what }) {
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const [open, setOpen] = useState(false);
  const input = useRef(null);
  const needle = fold(query.trim());
  const found = needle.length >= 2 ? candidates.filter((point) => fold(point.name).includes(needle)).slice(0, MAX_RESULTS) : [];

  const add = (point) => {
    onAdd(point.id);
    setQuery("");
    setActive(0);
    setOpen(false);
    input.current?.focus();
  };
  const onKeyDown = (event) => {
    if (event.key === "Enter" && found[active]) {
      event.preventDefault();
      add(found[active]);
    } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const step = event.key === "ArrowDown" ? 1 : -1;
      setActive((index) => (found.length ? (index + step + found.length) % found.length : 0));
    }
  };

  return (
    <>
      <input
        ref={input}
        type="text"
        value={query}
        disabled={full}
        onChange={(event) => { setQuery(event.target.value); setActive(0); setOpen(true); }}
        onFocus={() => setOpen(true)}
        onKeyDown={onKeyDown}
        placeholder={full ? `${max} highlighted. Remove one to add another` : "+ Highlight a player"}
        aria-label="Highlight a player"
        autoComplete="off"
        className="glass-input w-full px-3 py-2 text-[13px] placeholder:text-faint disabled:opacity-60"
      />
      <Popover anchorRef={input} open={open && !full && needle.length >= 2} onClose={() => setOpen(false)} width={288} label="Matching players">
        {found.length ? (
          <div className="grid">
            {found.map((point, index) => (
              <button
                key={point.id}
                type="button"
                onMouseEnter={() => setActive(index)}
                onClick={() => add(point)}
                className={`flex items-center gap-2.5 rounded-lg px-2 py-1.5 text-left text-[13px] text-fg ${index === active ? "bg-surface-2" : ""}`}
              >
                <Headshot url={point.headshot_url} name={point.name} size={24} />
                <span className="min-w-0 flex-1 truncate">{point.name}</span>
                <span className="stat-num text-[11px] text-faint">{point.team}</span>
              </button>
            ))}
          </div>
        ) : (
          <p className="px-1 py-1 text-xs text-muted">No {position} in this {what} by that name.</p>
        )}
      </Popover>
    </>
  );
}

/** A percentile on its colour, open where he is below the minimum. */
function Percentile({ cell, className }) {
  if (cell.percentile === null || cell.percentile === undefined) return null;
  return (
    <span className={`stat-num rounded-md text-center font-semibold text-fg ${className}`}
      style={{ background: cell.open ? undefined : percentileFill(cell.percentile) }}>
      <AsIfNumber open={cell.open}>{ordinal(cell.percentile)}</AsIfNumber>
    </span>
  );
}

/**
 * @param entries   the highlighted players in order, as { id, name, point } where `point`
 *                  is null for someone picked earlier who is not on this chart
 * @param candidates  the chart's other players
 * @param cells     (point) => [{ id, text, percentile, open }], one per stat on the chart
 * @param headings  what each cell is, for a chart with more than one
 * @param what      "swarm" or "scatter", for the copy
 * @param shortcuts [{ label, onClick }]
 * @param linkTo    (id) => a path to open from his name, where the page has one to offer
 */
export function HighlightPanel({ entries, candidates, cells, headings, position, what, max, onAdd, onRemove, shortcuts, linkTo }) {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-2">
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium uppercase tracking-wide text-muted">Highlighted</span>
        <span className="stat-num text-[11px] text-faint">{entries.length} of {max}</span>
      </div>

      {entries.length > 0 ? (
        <>
          {headings && (
            <div className="-mb-1 flex justify-end gap-1 pr-[36px] text-[9.5px] font-semibold uppercase text-faint" aria-hidden="true">
              {headings.map((heading) => <span key={heading} className="flex w-[45px] justify-center whitespace-nowrap">{heading}</span>)}
            </div>
          )}
          <ul className="grid grid-cols-[minmax(0,1fr)] gap-0.5">
            {entries.map(({ id, name, point }) => {
              const shown = point ? cells(point) : [];
              const label = `block truncate text-[13px] font-semibold ${point ? "text-fg" : "text-faint"}`;
              return (
                <li key={id} className={`flex items-center ${headings ? "gap-2" : "gap-2.5"} rounded-lg py-1 pl-0.5 pr-0 hover:bg-surface-2`}>
                  <Headshot url={point?.headshot_url} name={name} size={28} />
                  <span className="min-w-0 flex-1 leading-tight">
                    {linkTo ? <Link to={linkTo(id)} title={name} className={`${label} hover:text-accent`}>{name}</Link> : <span className={label}>{name}</span>}
                    <span className="stat-num text-[11px] text-faint">
                      {point ? `${point.team} · ${point.games} game${point.games === 1 ? "" : "s"}` : `Not in this ${what}`}
                    </span>
                  </span>
                  {shown.length === 1 && (
                    <>
                      <span className="stat-num text-[13px] font-semibold text-fg">{shown[0].text}</span>
                      <Percentile cell={shown[0]} className="min-w-[40px] px-1.5 py-0.5 text-[11px]" />
                    </>
                  )}
                  {shown.length > 1 && (
                    <span className="flex gap-1">
                      {shown.map((cell) => (
                        <span key={cell.id} className="grid w-[45px] justify-items-center gap-0.5">
                          <span className="stat-num text-[12.5px] font-semibold leading-none text-fg">{cell.text}</span>
                          <Percentile cell={cell} className="w-full px-1 py-px text-[10.5px] leading-[14px]" />
                        </span>
                      ))}
                    </span>
                  )}
                  <button type="button" onClick={() => onRemove(id)} aria-label={`Remove ${name}`}
                    className="grid h-7 w-7 shrink-0 place-items-center rounded-full text-sm leading-none text-faint transition hover:text-fg">
                    ×
                  </button>
                </li>
              );
            })}
          </ul>
        </>
      ) : (
        <p className="py-1 text-xs text-faint">No one highlighted. Search below or click a player.</p>
      )}

      <AddPlayer candidates={candidates} onAdd={onAdd} full={entries.length >= max} max={max} position={position} what={what} />

      <div className="flex flex-wrap gap-x-1 gap-y-0.5">
        {shortcuts.map((shortcut) => (
          <button key={shortcut.label} type="button" onClick={shortcut.onClick}
            className="rounded-md px-1.5 py-1 text-left text-xs text-muted transition hover:text-accent">
            {shortcut.label}
          </button>
        ))}
      </div>
    </div>
  );
}
