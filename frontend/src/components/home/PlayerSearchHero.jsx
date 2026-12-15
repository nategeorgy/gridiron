// "Find a player": the search at the top of the home page (December 2026, from Start Here
// in Nate's round 3 mockups), with no visible title. One big box with a light running round its edge, ⌘K to
// reach it from anywhere on the page, and a row of trending players under it.
//
// Empty, the box suggests the same trending players; typed into, it
// searches every player since 2009 (the header search's request). Arrow keys move through
// the list, Enter opens the player, Escape closes it.
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Face } from "./HubParts";
import { useDebounce } from "../../hooks/useDebounce";
import { usePlayerSearch } from "../../hooks/usePlayerSearch";

function SearchIcon() {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true" className="shrink-0 text-muted">
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.5-3.5" />
    </svg>
  );
}

/** The part of `name` matching `query`, in green. */
function Marked({ name, query }) {
  const at = query ? name.toLowerCase().indexOf(query.toLowerCase()) : -1;
  if (at < 0) return name;
  return (
    <>
      {name.slice(0, at)}
      <span className="text-accent">{name.slice(at, at + query.length)}</span>
      {name.slice(at + query.length)}
    </>
  );
}

/**
 * @param {Array} trending  the chips under the box, and what the empty box suggests:
 *   [{ player_id, name, position, team, headshot_url }]
 */
export function PlayerSearchHero({ trending }) {
  const navigate = useNavigate();
  const inputRef = useRef(null);
  const boxRef = useRef(null);
  const listId = useId();
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const debounced = useDebounce(query, 200);
  const typed = debounced.trim();
  const search = usePlayerSearch(debounced);

  // What the list shows: suggestions while the box is empty, matches once typed into.
  const sections = useMemo(() => {
    if (typed.length < 2) return trending.length ? [{ label: "Trending", players: trending }] : [];
    const players = (search.data?.data ?? []).map((row) => ({ ...row, team: row.team_abbreviation ?? "FA" }));
    return [{ label: "Players", players }];
  }, [typed, trending, search.data]);
  const items = sections.flatMap((section) => section.players);

  useEffect(() => setActive(-1), [typed]);

  // ⌘K (Ctrl+K off a Mac) reaches the box from anywhere on the page.
  useEffect(() => {
    const onKey = (event) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        inputRef.current?.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    const onDown = (event) => {
      if (boxRef.current && !boxRef.current.contains(event.target)) setOpen(false);
    };
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, []);

  const choose = (player) => {
    if (!player) return;
    setOpen(false);
    setQuery("");
    navigate(`/players/${player.player_id}`);
  };

  const onKeyDown = (event) => {
    if (event.key === "Escape") {
      setOpen(false);
      inputRef.current?.blur();
    } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      if (!items.length) return;
      event.preventDefault();
      setOpen(true);
      setActive((current) => (current + (event.key === "ArrowDown" ? 1 : -1) + items.length) % items.length);
    } else if (event.key === "Enter") {
      choose(items[active] ?? (typed.length >= 2 ? items[0] : null));
    }
  };

  let index = -1;
  // `z-10` keeps the open list above the hub cards that follow, which are positioned too.
  return (
    <section className="relative isolate z-10 pb-[clamp(24px,3vw,36px)] pt-[clamp(24px,3.2vw,40px)] text-center">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10"
        style={{ background: "radial-gradient(ellipse 50% 60% at 50% 0%, color-mix(in srgb, var(--accent) 10%, transparent), transparent 70%)" }} />
      {/* No visible title since December 2026 (Nate's ask, so the page starts higher); the
          page keeps its one h1 for screen readers. */}
      <h1 className="sr-only">Find a player</h1>

      <div ref={boxRef}
        className="relative z-10 mx-auto flex h-14 w-full max-w-[640px] items-center gap-3 rounded-xl border border-edge bg-surface pl-[18px] pr-3 text-left shadow-[0_1px_2px_rgba(0,0,0,0.25)] transition-[border-color,box-shadow] focus-within:border-[color:color-mix(in_srgb,var(--accent)_40%,var(--border))] focus-within:shadow-[0_0_0_4px_color-mix(in_srgb,var(--accent)_16%,transparent)]">
        <SearchIcon />
        <input
          ref={inputRef}
          type="search"
          role="combobox"
          aria-label="Search players"
          aria-expanded={open}
          aria-controls={listId}
          aria-activedescendant={active >= 0 ? `${listId}-${active}` : undefined}
          autoComplete="off"
          spellCheck="false"
          enterKeyHint="go"
          placeholder="Search players"
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={onKeyDown}
          className="h-full min-w-0 flex-1 appearance-none border-0 bg-transparent text-[16.5px] text-fg outline-none placeholder:text-faint [&::-webkit-search-cancel-button]:hidden"
        />
        <kbd className="hidden shrink-0 rounded-md border border-edge bg-surface-2 px-[7px] py-[3px] font-mono text-xs text-muted sm:block">⌘K</kbd>
        <span className="home-beam" aria-hidden="true" />

        {open && (
          <div id={listId} role="listbox"
            className="glass-popover absolute -left-px -right-px top-[calc(100%+8px)] max-h-[430px] overflow-auto p-1.5">
            {typed.length >= 2 && !items.length ? (
              <p className="px-3.5 py-3 text-sm text-muted">{search.isFetching ? "Searching…" : `No players match "${typed}"`}</p>
            ) : (
              sections.map((section) => (
                <div key={section.label}>
                  <div className="px-2.5 pb-1 pt-2 text-[11.5px] font-semibold text-faint">{section.label}</div>
                  {section.players.map((player) => {
                    index += 1;
                    const at = index;
                    return (
                      <div key={`${section.label}-${player.player_id}`} id={`${listId}-${at}`} role="option" aria-selected={at === active}
                        onPointerDown={(event) => event.preventDefault()}
                        onClick={() => choose(player)}
                        onMouseEnter={() => setActive(at)}
                        className={`flex cursor-pointer items-center gap-3 rounded-md px-2.5 py-[7px] ${at === active ? "bg-surface-2" : ""}`}>
                        <Face url={player.headshot_url} name={player.name} size={30} />
                        <span className="min-w-0 flex-1">
                          <b className="block truncate text-[14.5px] font-semibold leading-snug text-fg">
                            <Marked name={player.name} query={typed.length >= 2 ? typed : ""} />
                          </b>
                          <span className="text-[12.5px] text-muted">{[player.team, player.position].filter(Boolean).join(", ")}</span>
                        </span>
                      </div>
                    );
                  })}
                </div>
              ))
            )}
          </div>
        )}
      </div>

      {trending.length > 0 && (
        <div className="mt-[18px] flex flex-wrap items-center justify-center gap-2">
          <span className="mr-0.5 text-[13px] text-faint">Trending</span>
          {trending.map((player) => (
            <Link key={player.player_id} to={`/players/${player.player_id}`}
              className="inline-flex h-[34px] items-center gap-[7px] rounded-full border border-edge bg-surface pl-[4px] pr-[14px] text-[13.5px] font-medium text-fg transition-[border-color,transform] hover:-translate-y-px hover:border-[color:color-mix(in_srgb,var(--accent)_40%,var(--border))]">
              <Face url={player.headshot_url} name={player.name} size={22} />
              {player.name}
            </Link>
          ))}
        </div>
      )}
    </section>
  );
}
