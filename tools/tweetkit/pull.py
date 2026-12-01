"""Pull everything the tweet cards draw from the local API into raw/*.json.

    python3 pull.py                 # the newest fully played week, and the week after it
    python3 pull.py --week 6        # recaps for Week 6, previews for Week 7

A game in the preview week that has already been played (Thursday night) is a recap, not a
preview: it joins the recap picker with its own week's data, and leaves the previews.

Needs the backend running on localhost:8000 (uvicorn app.main:app --port 8000).
"""
import argparse
import json
import os
import sys
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor

API = "http://localhost:8000/api/v1"
HERE = os.path.dirname(os.path.abspath(__file__))
RAW = os.path.join(HERE, "raw")
POSITIONS = ["QB", "RB", "WR", "TE"]
# The reply-card pool: the top N per position by total points, plus anyone else with at
# least CARD_FLOOR points, so a star who missed games (A.J. Brown, 4 games) can still be picked.
CARD_DEPTH = {"QB": 36, "RB": 64, "WR": 90, "TE": 36}
CARD_FLOOR = 15

# D1's percentile rows, per position, in the order the card draws them.
PERCENTILES = {
    "QB": ["fantasy_ppg", "completion_pct", "passer_rating", "yards_per_attempt", "yards_per_completion",
           "ngs_pass_intended_air_yards", "rushing_tds", "ngs_pass_aggressiveness", "bad_throw_rate", "cpoe",
           "epa_per_play", "epa"],
    "RB": ["fantasy_ppg", "rush_attempt_share", "target_share", "route_participation", "rush_att_inside_5",
           "red_zone_targets", "yards_per_carry", "fantasy_points_per_carry", "targets_per_route_run",
           "ngs_rush_yards_over_expected_per_att", "rush_ybc_per_att", "rush_yac_per_att", "rushing_epa",
           "receiving_epa", "epa"],
    "WR": ["fantasy_ppg", "target_share", "route_participation", "yards_per_reception", "yards_per_target",
           "targets_per_route_run", "yards_per_route_run", "fantasy_points_per_route_run", "adot", "air_yards",
           "air_yards_share", "red_zone_targets", "receiving_epa"],
}
# Positional ranks for D1's top row (and D2's side panel). RB total yards and total TDs,
# and QB rushing yards per game, have no registry metric: build_data.py derives them.
RANKS = {
    "QB": ["fantasy_ppg", "fantasy_points", "expected_fantasy_ppg", "passing_yards", "passing_tds", "interceptions"],
    "RB": ["fantasy_ppg", "fantasy_points", "expected_fantasy_ppg", "receptions", "rushing_yards", "receiving_yards",
           "rushing_tds", "receiving_tds"],
    "WR": ["fantasy_ppg", "fantasy_points", "expected_fantasy_ppg", "receptions", "receiving_yards", "receiving_tds"],
}
RANKS["TE"] = RANKS["WR"]
PERCENTILES["TE"] = PERCENTILES["WR"]

# D8 and D9, the real-life cards: no fantasy points anywhere. Percentile rows, then the
# tiles' ranks. Pulled in the same request as D1's, so both come from one pool.
NFL_PERCENTILES = {
    # Sack % is derived in build_data.py from sacks_suffered and attempts.
    "QB": ["epa", "epa_per_play", "cpoe", "completion_pct", "yards_per_attempt", "passer_rating",
           "ngs_pass_intended_air_yards", "passing_first_downs", "ngs_pass_time_to_throw", "ngs_pass_aggressiveness",
           "bad_throw_rate", "pressure_rate", "sacks_suffered", "rushing_yards_per_game"],
    "RB": ["yards_per_carry", "rushing_yards_per_game", "ngs_rush_yards_over_expected_per_att", "rush_ybc_per_att",
           "rush_yac_per_att", "rush_broken_tackles", "rushing_first_downs", "rushing_epa", "target_share",
           "yards_per_route_run", "receiving_epa", "fumbles_lost"],
    "WR": ["catch_rate", "yards_per_reception", "yards_per_target", "yards_per_route_run", "targets_per_route_run", "adot",
           "receiving_first_downs", "yards_after_catch", "ngs_rec_yac_above_expectation", "ngs_rec_separation",
           "rec_broken_tackles", "receiving_drop_rate", "receiving_epa"],
}
NFL_RANKS = {
    "QB": ["completions", "attempts", "passing_yards", "passing_tds", "interceptions", "completion_pct", "passer_rating",
           "rushing_yards", "rushing_tds"],
    "RB": ["carries", "rushing_yards", "yards_per_carry", "rushing_tds", "receptions", "receiving_yards", "receiving_tds"],
    "WR": ["targets", "receptions", "receiving_yards", "receiving_tds", "yards_per_reception"],
}
NFL_PERCENTILES["TE"] = NFL_PERCENTILES["WR"]
NFL_RANKS["TE"] = NFL_RANKS["WR"]
# The player page's cards (D11 to D24), November 2026. Each list mirrors the site's, in
# frontend/src/constants/playerTabs.js and similarity.js: change one and change the other.
# RADAR_STATS: the Dashboard radar, the career profile and this season against last.
RADAR = {
    "WR": ["fantasy_ppg", "receiving_epa", "target_share", "red_zone_targets", "yards_per_route_run",
           "targets_per_route_run", "fantasy_points_per_route_run", "adot", "air_yards_share"],
    "RB": ["fantasy_ppg", "rushing_epa", "ngs_rush_yards_over_expected_per_att", "rush_yac_per_att", "rush_attempt_share",
           "target_share", "opportunity_share", "rush_att_inside_5", "targets_per_route_run", "route_participation"],
    "QB": ["fantasy_ppg", "epa_per_play", "epa", "cpoe", "yards_per_attempt", "yards_per_completion", "pass_td_rate",
           "interception_rate", "ngs_pass_intended_air_yards"],
}
# USAGE_ROWS and RANKED_ROWS: the two week-by-week grids.
WEEK_GRID = {
    "WR": ["snap_share", "route_participation", "target_share", "air_yards_share", "targets", "air_yards", "adot",
           "red_zone_targets", "wopr", "fantasy_points", "receptions", "receiving_yards", "yards_per_route_run",
           "receiving_epa"],
    "RB": ["snap_share", "rush_attempt_share", "target_share", "route_participation", "opportunity_share", "carries",
           "targets", "rush_att_inside_10", "red_zone_targets", "fantasy_points", "rushing_yards", "yards_per_carry",
           "rushing_epa"],
    "QB": ["attempts", "dropbacks", "sacks_suffered", "carries", "rush_attempt_share", "passing_first_downs",
           "ngs_pass_time_to_throw", "ngs_pass_intended_air_yards", "fantasy_points", "passing_yards", "passing_tds",
           "yards_per_attempt", "cpoe", "epa", "rushing_yards", "interceptions"],
}
# SIMILARITY_STATS: who plays the most like him.
SIMILAR = {
    "WR": ["fantasy_ppg", "target_share", "air_yards_share", "adot", "route_participation", "targets_per_route_run",
           "yards_per_route_run", "catch_rate", "yards_after_catch", "red_zone_targets"],
    "RB": ["fantasy_ppg", "rush_attempt_share", "target_share", "route_participation", "rush_att_inside_5",
           "yards_per_carry", "rush_yac_per_att", "red_zone_targets", "snap_share"],
    "QB": ["fantasy_ppg", "passer_rating", "cpoe", "yards_per_attempt", "ngs_pass_intended_air_yards", "carries",
           "rushing_yards", "epa_per_play", "ngs_pass_aggressiveness"],
}
# GAME_CHART: the stats the game chart and career arc draw, and the rank of the dashed line.
GAME_LINES = {
    "WR": (["fantasy_ppg", "epa_per_play", "yards_per_route_run", "targets_per_route_run"], 24),
    "TE": (["fantasy_ppg", "epa_per_play", "yards_per_route_run", "targets_per_route_run"], 12),
    "RB": (["fantasy_ppg", "epa_per_play", "targets_per_route_run", "rush_attempt_share", "rush_yac_per_att"], 18),
    "QB": (["fantasy_ppg", "epa_per_play", "cpoe", "pass_adot", "passer_rating"], 12),
}
for _table in (RADAR, WEEK_GRID, SIMILAR):
    _table["TE"] = _table["WR"]
for _position in POSITIONS:
    PERCENTILES[_position] = list(dict.fromkeys(PERCENTILES[_position] + NFL_PERCENTILES[_position] + RADAR[_position]
                                                + WEEK_GRID[_position] + SIMILAR[_position]))
    RANKS[_position] = list(dict.fromkeys(RANKS[_position] + NFL_RANKS[_position]))
SITUATIONS = ["all", "red_zone", "late_downs"]
# F9, the player swarm, offers every stat in the registry except these: the VORP family is
# off every surface, the fixed-scoring points repeat fantasy_points, and no free source has
# slot snaps.
SWARM_SKIP = ("vorp", "replacement", "fantasy_points_ppr", "fantasy_points_half", "fantasy_points_std",
              "fantasy_ppg_ppr", "fantasy_ppg_half", "fantasy_ppg_std", "slot_snaps")
# A passer needs this many targets in the season for the network card to offer him.
NETWORK_MIN_TARGETS = 40


def timeframes(last):
    """The windows every timeframe control offers: the season, then the last 4, 3 and 2 weeks, then the newest week."""
    out = {"season": list(range(1, last + 1))}
    for n in (4, 3, 2):
        if last > n:
            out[f"last{n}"] = list(range(last - n + 1, last + 1))
    out["last1"] = [last]
    return out


def get(path, **params):
    query = urllib.parse.urlencode({k: v for k, v in params.items() if v is not None})
    url = f"{API}{path}" + (f"?{query}" if query else "")
    with urllib.request.urlopen(url, timeout=120) as response:
        return json.load(response)


def every_row(path, **params):
    """A list endpoint caps a page at 200 rows, so walk the pages."""
    rows, offset = [], 0
    while True:
        page = get(path, limit=200, offset=offset, **params)
        rows += page["data"]
        offset += 200
        if offset >= page.get("total", 0) or not page["data"]:
            return rows


def save(name, data):
    with open(os.path.join(RAW, f"{name}.json"), "w") as handle:
        json.dump(data, handle)


def default_week(season):
    """The newest week whose games have all been played."""
    weeks = get("/games/weeks", season=season)["weeks"]
    done = [w["week"] for w in weeks if w["games"] and w["played"] == w["games"]]
    return max(done) if done else 1


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--season", type=int, help="defaults to the newest season with stats")
    parser.add_argument("--week", type=int, help="the week to recap; previews are for the week after")
    args = parser.parse_args()
    global SEASON, RECAP_WEEK, PREVIEW_WEEK
    SEASON = args.season or next(s["season"] for s in get("/seasons")["data"] if s["has_stats"])
    RECAP_WEEK = args.week or default_week(SEASON)
    PREVIEW_WEEK = RECAP_WEEK + 1
    print(f"season {SEASON}: recaps for Week {RECAP_WEEK}, previews for Week {PREVIEW_WEEK}", file=sys.stderr)

    os.makedirs(RAW, exist_ok=True)
    games = {}
    for week in (RECAP_WEEK, PREVIEW_WEEK):
        games[week] = get("/games", season=SEASON, week=week, limit=50)["data"]
    out = {"games": games}
    # The preview week's games already played (Thursday night). The newest week is then the
    # preview week, still in progress: its lines are pulled for the player and team cards,
    # while the weekly series stay on the last full week.
    early_games = [g for g in games[PREVIEW_WEEK] if g["played"]]
    NEWEST_WEEK = PREVIEW_WEEK if early_games else RECAP_WEEK
    out["meta"] = {"season": SEASON, "recap_week": RECAP_WEEK, "preview_week": PREVIEW_WEEK, "newest_week": NEWEST_WEEK}
    if early_games:
        print(f"Week {PREVIEW_WEEK} already played:", ", ".join(g["game_id"] for g in early_games), file=sys.stderr)

    def recap(game):
        gid = game["game_id"]
        return gid, {"header": get(f"/games/{gid}"), "recap": get(f"/games/{gid}/recap", scoring="ppr")}

    def preview(game):
        gid = game["game_id"]
        return gid, {"header": get(f"/games/{gid}"), "preview": get(f"/games/{gid}/preview", scoring="ppr")}

    with ThreadPoolExecutor(4) as pool:
        # Only games already played: a week can be recapped before Monday night is.
        out["recaps"] = dict(pool.map(recap, [g for g in games[RECAP_WEEK] if g["played"]] + early_games))
        out["previews"] = dict(pool.map(preview, [g for g in games[PREVIEW_WEEK] if not g["played"]]))
    print("recaps", len(out["recaps"]), "previews", len(out["previews"]), file=sys.stderr)

    out["teams"] = get("/teams")
    out["team_stats"] = get("/teams/stats", season=SEASON)
    # Every team's season through each week, for the landscape trail.
    out["team_stats_through"] = {}
    for last in range(1, RECAP_WEEK + 1):
        weeks = ",".join(str(w) for w in range(1, last + 1))
        out["team_stats_through"][last] = get("/teams/stats", season=SEASON, weeks=weeks)

    weeks_all = ",".join(str(w) for w in range(1, RECAP_WEEK + 1))
    early = ",".join(str(w) for w in range(1, RECAP_WEEK - 2))
    late = ",".join(str(w) for w in range(RECAP_WEEK - 2, RECAP_WEEK + 1))
    out["intel"], out["intel_early"], out["intel_late"], out["week_top"] = {}, {}, {}, {}
    for position in POSITIONS:
        pct = ",".join(PERCENTILES[position])
        out["intel"][position] = every_row("/stats/intelligence", season=SEASON, position=position, metric="fantasy_points",
                                           scoring="ppr", include_unqualified="true", percentiles=pct,
                                           ranks=",".join(RANKS[position]))
        out["intel_early"][position] = get("/stats/intelligence", season=SEASON, weeks=early, position=position,
                                           metric="fantasy_points", scoring="ppr", limit=200,
                                           include_unqualified="true")["data"]
        out["intel_late"][position] = get("/stats/intelligence", season=SEASON, weeks=late, position=position,
                                          metric="fantasy_points", scoring="ppr", limit=200,
                                          include_unqualified="true")["data"]
        out["week_top"][position] = get("/stats/leaderboard", season=SEASON, week=RECAP_WEEK, position=position,
                                        metric="fantasy_points", scoring="ppr", limit=30)["data"]
    print("intel", {p: len(v) for p, v in out["intel"].items()}, file=sys.stderr)

    # Team cards: each team's EPA by game, and every skill player's share of the work by week.
    def breakdown(team):
        return team["abbreviation"], get(f"/teams/{team['team_id']}/breakdown", season=SEASON)
    team_list = [t for t in out["team_stats"]["teams"]]
    with ThreadPoolExecutor(6) as pool:
        out["breakdowns"] = dict(pool.map(breakdown, team_list))
    out["weekly_boards"] = {
        week: every_row("/stats/leaderboard", season=SEASON, week=week, positions="RB,WR,TE", metric="fantasy_points",
                        scoring="ppr")
        for week in range(1, NEWEST_WEEK + 1)
    }
    # Every offense's single game each full week, so a recap from a week still in progress
    # can rank its team stats against a typical week rather than against one other team.
    out["team_weeks"] = {week: get("/teams/stats", season=SEASON, weeks=str(week)) for week in range(1, RECAP_WEEK + 1)}
    print("breakdowns", len(out["breakdowns"]), "weekly boards", len(out["weekly_boards"]), file=sys.stderr)

    # The reply-card pool (CARD_DEPTH and CARD_FLOOR above).
    pool_ids = []
    for position in POSITIONS:
        ranked = sorted(out["intel"][position], key=lambda r: -(r.get("fantasy_points") or 0))
        pool_ids += [(r["player_id"], position) for i, r in enumerate(ranked)
                     if i < CARD_DEPTH[position] or (r.get("fantasy_points") or 0) >= CARD_FLOOR]

    def player(entry):
        pid, position = entry
        lines, line_rank = GAME_LINES[position]
        data = {
            "profile": get(f"/players/{pid}"),
            "log": get(f"/players/{pid}/stats", season=SEASON, scoring="ppr")["data"],
            # Each season's radar percentiles and the game chart's dashed lines ride along.
            "career": get(f"/players/{pid}/career", scoring="ppr", percentiles=",".join(RADAR[position]),
                          lines=",".join(lines), line_rank=line_rank)["data"],
            # The player page's cards: every career game (the arc), each week ranked, the
            # splits, the next game and, for a receiver or back, who threw to him.
            "games_all": get(f"/players/{pid}/stats", scoring="ppr")["data"],
            "weekly_ranks": get(f"/players/{pid}/weekly-ranks", season=SEASON, scoring="ppr",
                                stats=",".join(WEEK_GRID[position])),
            "splits": get(f"/players/{pid}/splits", season=SEASON, scoring="ppr"),
            "next_game": get(f"/players/{pid}/next-game", scoring="ppr"),
        }
        role = "passer" if position == "QB" else "receiver"
        data["targets"] = get(f"/explore/players/{pid}/targets", season=SEASON, role=role)
        if position in ("RB", "QB"):
            data["runs"] = get(f"/explore/players/{pid}/runs", season=SEASON)
            data["carries"] = get(f"/players/{pid}/carries", season=SEASON)
        if position != "QB":
            data["by_qb"] = get(f"/players/{pid}/by-quarterback", scoring="ppr")
        return pid, data

    with ThreadPoolExecutor(6) as pool:
        out["players"] = dict(pool.map(player, pool_ids))
    print("players", len(out["players"]), file=sys.stderr)

    # Timeframe windows. The scatters and team cards read numbers no sum can rebuild
    # (percentiles, expected points, rates), so each window is its own request.
    windows = timeframes(RECAP_WEEK)
    out["windows"] = windows
    out["intel_windows"], out["team_windows"] = {}, {}
    for key, weeks in windows.items():
        wk = ",".join(map(str, weeks))
        out["intel_windows"][key] = {
            position: get("/stats/intelligence", season=SEASON, weeks=wk, position=position, metric="fantasy_points",
                          scoring="ppr", limit=200)["data"]
            for position in POSITIONS
        }
        out["team_windows"][key] = get("/teams/stats", season=SEASON, weeks=wk)
    # Every stat for everyone with enough games, per window, for the player swarm. Like the
    # site's Swarm page: the percentiles are the API's own, `minimum` says who qualifies and
    # `as_if` which percentiles are as if qualified.
    metrics = [m for m in get("/metrics")["data"] if not any(skip in m["id"] for skip in SWARM_SKIP)]
    stat_ids = [m["id"] for m in metrics]
    keep = ["player_id", "name", "team_abbreviation", "games_played", "minimum", "as_if", "percentiles"] + stat_ids
    out["swarm"] = {"metrics": metrics, "windows": {}}
    for key, weeks in windows.items():
        out["swarm"]["windows"][key] = {}
        for position in POSITIONS:
            board = every_row("/stats/intelligence", season=SEASON, weeks=",".join(map(str, weeks)), position=position,
                              metric="fantasy_points", scoring="ppr", percentiles=",".join(stat_ids))
            out["swarm"]["windows"][key][position] = [{k: row.get(k) for k in keep} for row in board]
    print("swarm", len(stat_ids), "stats", {p: len(v) for p, v in out["swarm"]["windows"]["season"].items()}, file=sys.stderr)
    # Quarterbacks week by week, for the leaders and the race (the other positions are in weekly_boards).
    out["weekly_qb"] = {week: every_row("/stats/leaderboard", season=SEASON, week=week, position="QB",
                                        metric="fantasy_points", scoring="ppr")
                        for week in range(1, NEWEST_WEEK + 1)}
    print("windows", list(windows), file=sys.stderr)

    # Explore data one week at a time: every count in a target board and a passing network
    # is a sum, so the page adds weeks up for any timeframe.
    out["target_weeks"] = {week: get("/explore/targets", season=SEASON, weeks=str(week), positions="WR,TE,RB",
                                     min_targets=1)
                           for week in range(1, RECAP_WEEK + 1)}
    passers = [p for p in get("/explore/passers", season=SEASON)["data"] if p["targets"] >= NETWORK_MIN_TARGETS]
    out["passers"] = passers
    # Plus anyone who threw in a recap game, so a backup who started gets his network too.
    # (quarterback, the week of his recap game): one man can have a game in both weeks.
    recap_qbs = sorted({(qb, game["header"]["week"]) for game in out["recaps"].values()
                        for ids in game["recap"]["passers"].values() for qb in ids})
    network_ids = sorted({p["player_id"] for p in passers} | {qb for qb, _ in recap_qbs})

    def network(job):
        pid, week, situation = job
        return job, get("/explore/network", passer_id=pid, season=SEASON, weeks=str(week), situation=situation)

    jobs = [(pid, week, situation) for pid in network_ids for week in range(1, RECAP_WEEK + 1) for situation in SITUATIONS]
    # A Thursday quarterback's game is in the week after: his recap card needs that week too.
    jobs += [(qb, week, situation) for qb, week in recap_qbs if week > RECAP_WEEK for situation in SITUATIONS]
    with ThreadPoolExecutor(8) as pool:
        out["networks"] = {}
        for (pid, week, situation), data in pool.map(network, jobs):
            out["networks"].setdefault(pid, {}).setdefault(str(week), {})[situation] = data

    # Every throw each recap quarterback made that week, for the game's passing charts.
    # Keyed "player_id:week".
    def throws(job):
        qb, week = job
        return f"{qb}:{week}", get(f"/explore/players/{qb}/targets", season=SEASON, weeks=str(week), role="passer")
    with ThreadPoolExecutor(6) as pool:
        out["recap_throws"] = dict(pool.map(throws, recap_qbs))
    print("target weeks", len(out["target_weeks"]), "networks", len(network_ids), "x", len(jobs) // max(1, len(network_ids)),
          "recap throws", len(out["recap_throws"]), file=sys.stderr)

    # Every offensive touchdown this season (the touchdown cards: a game, a week, a team's
    # season), and each position's rank race (the bump chart).
    out["touchdowns"] = get("/explore/touchdowns", season=SEASON)
    out["rank_race"] = {position: get("/stats/rank-race", season=SEASON, position=position, scoring="ppr", limit=30)
                        for position in POSITIONS}
    print("touchdowns", out["touchdowns"]["total"], file=sys.stderr)

    for key, value in out.items():
        save(key, value)


if __name__ == "__main__":
    main()
