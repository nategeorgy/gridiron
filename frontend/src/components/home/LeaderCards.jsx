// The four cards under "Season leaders" (December 2026, rounds 7 and 8 of the home redesign,
// Nate's picks): the season's leaders, six to a card, each card with tabs for what it ranks.
//
//   Fantasy        the top six at a position in total points, points a game beside it
//   Receiving      receivers or tight ends by yards per route run, targets per route run
//                  and red zone targets
//   Running backs  rush share, carries inside the 5 and route participation
//   Teams          offenses by EPA per play, snaps per game and pass rate over expected
//
// Each card spotlights its leader (a big face, the full name and the number in big type) and
// lists the next five under it. No bar behind the names: Nate turned the green one down.
//
// The player cards read the leaderboard's own rows (`/stats/intelligence`); a rate is ranked
// among qualified players only (the board's Qualified chip), a count among everyone. The
// team card reads the team leaderboard's request, so opening either board is a cache hit.
import { useMemo, useState } from "react";
import { Link } from "react-router-dom";

import { ABOVE, Face, HubCard, HubState, Logo, SlidingTabs, nickname, shortName } from "./HubParts";
import { useIntelligence } from "../../hooks/useInsight";
import { usePlayersById } from "../../hooks/useExplore";
import { useTeamStats } from "../../hooks/useTeamStats";
import { formatStat } from "../../utils/format";
import { formatTeamStat } from "../../utils/teamStats";

const LIMIT = 6;

// What each stat tab ranks. `qualified` ranks a rate among players at their position's
// minimum only, as the leaderboard's Qualified chip does; a count needs no minimum.
const RECEIVING = [
  { label: "YPRR", metric: "yards_per_route_run", format: 2, qualified: true, tab: "efficiency", long: "Yards per route run" },
  { label: "TPRR", metric: "targets_per_route_run", format: "pct", qualified: true, tab: "usage", long: "Targets per route run" },
  { label: "RZ TGT", metric: "red_zone_targets", format: "int", qualified: false, tab: "usage", long: "Red zone targets" },
];
const RUSHING = [
  { label: "Rush %", metric: "rush_attempt_share", format: "pct", qualified: true, tab: "usage", long: "Share of the team's carries" },
  { label: "IN5", metric: "rush_att_inside_5", format: "int", qualified: false, tab: "usage", long: "Carries inside the 5" },
  { label: "RTE%", metric: "route_participation", format: "pct", qualified: true, tab: "usage", long: "Route participation" },
];
const TEAM = [
  { label: "EPA/play", metric: "epa", tab: "efficiency", long: "EPA per play" },
  { label: "Snaps/G", metric: "snaps_g", tab: "tendencies", long: "Offensive snaps per game" },
  { label: "PROE", metric: "proe", tab: "tendencies", long: "Pass rate over expected, neutral situations" },
];

// The number columns are fixed widths in pixels, so every row's numbers line up.
// Five 13px mono characters ("352.9", "+0.20", "75.4%") fit in 42px.
const NUMBER = "42px";
const PPG = "36px";

/** A face or a logo, at `size` pixels. */
function Mark({ item, size }) {
  if (item.logo) return <span className="grid shrink-0 place-items-center" style={{ width: size, height: size }}><Logo url={item.logo} size={size - 2} /></span>;
  return <Face url={item.face} name={item.fullName} size={size} />;
}

/** The leader, large: mark, full name and the number at a glance size. */
function Spotlight({ item, labels }) {
  return (
    <Link to={item.to} className={`${ABOVE} flex items-center gap-3 rounded-lg border border-edge bg-surface-2 px-3 py-2.5 transition-colors hover:border-line`}>
      <Mark item={item} size={44} />
      <span className="min-w-0 flex-1">
        <span className="block text-[11px] font-medium text-faint">Leader</span>
        <b className="block truncate text-[14.5px] font-semibold leading-tight text-fg">{item.fullName}</b>
        <span className="block truncate text-[11.5px] text-muted">{item.detail ?? item.sub}</span>
      </span>
      <span className="text-right">
        <span className="stat-num block text-[24px] font-semibold leading-none tracking-[-0.02em] text-fg">{item.values[0]}</span>
        <span className="stat-num mt-1 block text-[11px] text-faint">
          {labels[0]}{item.values[1] != null ? `, ${item.values[1]} ${labels[1]}` : ""}
        </span>
      </span>
    </Link>
  );
}

/** One of the next five: rank, mark, name and team, the numbers on the right. */
function ListRow({ item, template }) {
  return (
    <Link to={item.to} style={{ gridTemplateColumns: template }}
      className={`${ABOVE} grid items-center gap-x-1.5 border-edge py-[4px] transition-colors hover:bg-surface-2 [&+&]:border-t`}>
      <span className="stat-num text-right text-[11px] text-faint">{item.rank}</span>
      <Mark item={item} size={20} />
      <span className="min-w-0 truncate text-[13px] font-semibold text-fg">
        {item.name} <span className="text-[11px] font-normal text-faint">{item.sub}</span>
      </span>
      {item.values.map((value, column) => (
        <span key={column} className={`stat-num text-right text-[13px] ${column ? "text-muted" : "font-semibold text-fg"}`}>{value}</span>
      ))}
    </Link>
  );
}

/**
 * Six leaders: the first in the spotlight, the next five as a list. `items` are { key, to,
 * rank, face | logo, name, fullName, sub, detail?, values: [strings] }, `labels` name the
 * values and `widths` size their columns.
 */
function LeaderList({ items, labels, widths }) {
  const template = `14px 20px minmax(0,1fr) ${widths.join(" ")}`;
  return (
    <>
      <Spotlight item={items[0]} labels={labels} />
      <div className="mt-1.5">
        {items.slice(1).map((item) => <ListRow key={item.key} item={item} template={template} />)}
      </div>
    </>
  );
}

/** The card's tab row, with a second control on the right when there is one. */
function Controls({ children }) {
  return <div className="flex flex-wrap items-center justify-between gap-2">{children}</div>;
}

/** Six players, ranked by `metric` in a season, with their faces. */
function usePlayerLeaders({ season, scoring, league, metric, positions, qualified }) {
  const params = useMemo(
    () => ({
      season, season_type: "REG", metric, order: "desc", limit: LIMIT, positions, scoring, league,
      ...(qualified ? { require_minimum: true } : { include_unqualified: true }),
    }),
    [season, metric, positions, scoring, league, qualified],
  );
  const result = useIntelligence(params, { enabled: Boolean(season) });
  const rows = result.data?.data ?? [];
  const people = usePlayersById(rows.map((row) => row.player_id));
  return { rows, people, isLoading: result.isLoading, isError: result.isError };
}

/** The leaderboard's rows as list items. */
function playerItems(rows, people, valueKeys, formats) {
  return rows.map((row, index) => ({
    key: row.player_id, to: `/players/${row.player_id}`, rank: index + 1, face: people[row.player_id]?.headshot_url,
    name: shortName(row.name), fullName: row.name, sub: row.team_abbreviation,
    values: valueKeys.map((key, column) => formatStat(row[key], formats[column])),
  }));
}

/* ------------------------------------------------------------------------------------
   Fantasy
   ------------------------------------------------------------------------------------ */

export function FantasyLeadersCard({ season, scoring, league, pointsKey, ppgKey }) {
  const [position, setPosition] = useState("RB");
  const leaders = usePlayerLeaders({ season, scoring, league, metric: pointsKey, positions: position, qualified: false });
  return (
    <HubCard title="Fantasy" sub="Season long leaders in points"
      to={`/leaderboards/fantasy?positions=${position}&metric=fantasy_points`} footer="Open the fantasy leaderboards">
      <SlidingTabs options={["QB", "RB", "WR", "TE"]} value={position} onChange={setPosition} label="Position" />
      <div className="mt-2.5">
        {!leaders.rows.length ? <HubState isLoading={leaders.isLoading} isError={leaders.isError} isEmpty rows={LIMIT} /> : (
          <LeaderList items={playerItems(leaders.rows, leaders.people, [pointsKey, ppgKey], [1, 1])}
            labels={["PTS", "PPG"]} widths={[NUMBER, PPG]} />
        )}
      </div>
    </HubCard>
  );
}

/* ------------------------------------------------------------------------------------
   Receiving and running backs
   ------------------------------------------------------------------------------------ */

function StatLeaders({ title, sub, stats, positions, positionControl, season, scoring, league }) {
  const [label, setLabel] = useState(stats[0].label);
  const stat = stats.find((entry) => entry.label === label) ?? stats[0];
  const leaders = usePlayerLeaders({ season, scoring, league, metric: stat.metric, positions, qualified: stat.qualified });
  return (
    <HubCard title={title} sub={sub}
      to={`/leaderboards/${stat.tab}?positions=${positions}&metric=${stat.metric}`} footer="Open the leaderboards">
      <Controls>
        <SlidingTabs options={stats.map((entry) => entry.label)} value={stat.label} onChange={setLabel} label="Stat" />
        {positionControl}
      </Controls>
      <div className="mt-2.5">
        {!leaders.rows.length ? <HubState isLoading={leaders.isLoading} isError={leaders.isError} isEmpty rows={LIMIT} /> : (
          <LeaderList items={playerItems(leaders.rows, leaders.people, [stat.metric], [stat.format])}
            labels={[stat.label]} widths={[NUMBER]} />
        )}
      </div>
      <p className="mt-2 text-[11.5px] text-faint">{stat.long}{stat.qualified ? ", qualified players" : ""}</p>
    </HubCard>
  );
}

export function ReceivingLeadersCard({ season, scoring, league }) {
  const [position, setPosition] = useState("WR");
  return (
    <StatLeaders title="Receiving" sub={`Leaders at ${position}`}
      stats={RECEIVING} positions={position} season={season} scoring={scoring} league={league}
      positionControl={<SlidingTabs options={["WR", "TE"]} value={position} onChange={setPosition} label="Position" />} />
  );
}

export function RushingLeadersCard({ season, scoring, league }) {
  return (
    <StatLeaders title="Running backs" sub="Leaders at RB"
      stats={RUSHING} positions="RB" season={season} scoring={scoring} league={league} />
  );
}

/* ------------------------------------------------------------------------------------
   Teams
   ------------------------------------------------------------------------------------ */

export function TeamLeadersCard({ season, scoring }) {
  const [label, setLabel] = useState(TEAM[0].label);
  const stat = TEAM.find((entry) => entry.label === label) ?? TEAM[0];
  const board = useTeamStats({ season, scoring }, { enabled: Boolean(season) });
  const metric = board.data?.metrics?.find((entry) => entry.id === stat.metric);
  const rows = useMemo(() => {
    const values = board.data?.values?.[stat.metric]?.o ?? {};
    return (board.data?.teams ?? [])
      .filter((team) => values[team.abbreviation]?.[0] != null)
      .map((team) => ({ ...team, value: values[team.abbreviation][0], rank: values[team.abbreviation][1] }))
      .sort((a, b) => a.rank - b.rank)
      .slice(0, LIMIT);
  }, [board.data, stat.metric]);
  const items = rows.map((team) => ({
    key: team.abbreviation, to: `/teams/${team.team_id}`, rank: team.rank, logo: team.logo_url,
    name: nickname(team.name), fullName: nickname(team.name), sub: team.abbreviation, detail: team.name,
    values: [formatTeamStat(team.value, metric?.fmt)],
  }));
  return (
    <HubCard title="Teams" sub="Team leaderboards"
      to={`/teams/leaderboards/${stat.tab}`} footer="Open the team leaderboards">
      <SlidingTabs options={TEAM.map((entry) => entry.label)} value={stat.label} onChange={setLabel} label="Stat" />
      <div className="mt-2.5">
        {!rows.length ? <HubState isLoading={board.isLoading} isError={board.isError} isEmpty rows={LIMIT} /> : (
          <LeaderList items={items} labels={[stat.label]} widths={[NUMBER]} />
        )}
      </div>
      <p className="mt-2 text-[11.5px] text-faint">{stat.long}</p>
    </HubCard>
  );
}
