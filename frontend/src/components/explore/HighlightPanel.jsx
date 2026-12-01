// The Swarm page's highlighted players: who is named on the chart, each with his number
// and percentile, a search to add someone, and the shortcuts.
//
// Adding someone searches the swarm's own players rather than the whole site, so nobody
// can be picked who is not on the chart. The result list is a Popover (portalled): the
// rail is a glass card, which would otherwise paint it under the card below.
import { useRef, useState } from "react";
import { Popover } from "../ui/Popover";
import { AsIfNumber } from "../AsIfNumber";
import { ordinal } from "../../utils/format";
import { percentileFill } from "../../utils/percentileScale";
import { Headshot } from "./common";

const MAX_RESULTS = 8;
const fold = (text) => text.normalize("NFD").replace(/[̀-ͯ'.]/g, "").toLowerCase();

function AddPlayer({ candidates, onAdd, full, max, position }) {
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
          <p className="px-1 py-1 text-xs text-muted">No {position} in this swarm by that name.</p>
        )}
      </Popover>
    </>
  );
}

/**
 * @param entries   the highlighted players in order, as { id, name, point } where `point`
 *                  is null for someone picked earlier who is not in this swarm
 * @param candidates  the swarm's other players
 * @param shortcuts [{ label, onClick }]
 */
export function HighlightPanel({ entries, candidates, format, position, max, onAdd, onRemove, shortcuts }) {
  return (
    <div className="grid gap-2">
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium uppercase tracking-wide text-muted">Highlighted</span>
        <span className="stat-num text-[11px] text-faint">{entries.length} of {max}</span>
      </div>

      {entries.length > 0 ? (
        <ul className="grid gap-0.5">
          {entries.map(({ id, name, point }) => (
            <li key={id} className="flex items-center gap-2.5 rounded-lg py-1 pl-0.5 pr-0 hover:bg-surface-2">
              <Headshot url={point?.headshot_url} name={name} size={28} />
              <span className="min-w-0 flex-1 leading-tight">
                <span className={`block truncate text-[13px] font-semibold ${point ? "text-fg" : "text-faint"}`}>{name}</span>
                <span className="stat-num text-[11px] text-faint">
                  {point ? `${point.team} · ${point.games} game${point.games === 1 ? "" : "s"}` : "Not in this swarm"}
                </span>
              </span>
              {point && (
                <>
                  <span className="stat-num text-[13px] font-semibold text-fg">{format(point.value)}</span>
                  {point.percentile !== null && (
                    <span className="stat-num min-w-[40px] rounded-md px-1.5 py-0.5 text-center text-[11px] font-semibold text-fg"
                      style={{ background: point.open ? undefined : percentileFill(point.percentile) }}>
                      <AsIfNumber open={point.open}>{ordinal(point.percentile)}</AsIfNumber>
                    </span>
                  )}
                </>
              )}
              <button type="button" onClick={() => onRemove(id)} aria-label={`Remove ${name}`}
                className="grid h-7 w-7 shrink-0 place-items-center rounded-full text-sm leading-none text-faint transition hover:text-fg">
                ×
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="py-1 text-xs text-faint">No one highlighted. Search below or click a player.</p>
      )}

      <AddPlayer candidates={candidates} onAdd={onAdd} full={entries.length >= max} max={max} position={position} />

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
