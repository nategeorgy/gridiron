// The Swarm page's pre-built swarms, per position. The stats, their order and their names
// are Nate's (November 2026). Every id must exist in the metric registry and be served by
// /stats/intelligence. Adding a swarm is one entry here.
//
// `signed` prints a plus on a positive number, for a stat measured against zero.
// The tweet deck's swarm cards are not limited to this list: they offer every stat.

const swarm = (id, label, options = {}) => ({ id, label, ...options });

const RECEIVER = [
  swarm("fantasy_ppg", "Fantasy points per game"),
  swarm("expected_fantasy_ppg", "Expected points per game"),
  swarm("target_share", "Target share"),
  swarm("targets", "Targets"),
  swarm("red_zone_targets", "Red zone targets"),
  swarm("targets_per_route_run", "Targets per route run"),
  swarm("yards_per_route_run", "Yards per route run"),
  swarm("fantasy_points_per_route_run", "Fantasy points per route run"),
  swarm("adot", "Average depth of target"),
];

export const SWARMS = {
  QB: [
    swarm("fantasy_ppg", "Fantasy points per game"),
    swarm("expected_fantasy_ppg", "Expected points per game"),
    swarm("epa", "EPA", { signed: true }),
    swarm("epa_per_play", "EPA per play", { signed: true }),
    swarm("cpoe", "Completion % over expected", { signed: true }),
    // `adot` is the receiving column; a quarterback's depth of target is Next Gen's.
    swarm("ngs_pass_intended_air_yards", "Average depth of target"),
    swarm("yards_per_attempt", "Yards per attempt"),
  ],
  RB: [
    swarm("fantasy_ppg", "Fantasy points per game"),
    swarm("expected_fantasy_ppg", "Expected points per game"),
    swarm("rush_attempt_share", "Rushing share"),
    swarm("target_share", "Target share"),
    swarm("opportunity_share", "Opportunity share"),
    swarm("targets_per_route_run", "Targets per route run"),
    swarm("yards_per_route_run", "Yards per route run"),
    swarm("ngs_rush_yards_over_expected_per_att", "Rush yards over expected per carry", { signed: true }),
    swarm("rush_yac_per_att", "Yards after contact per carry"),
  ],
  WR: RECEIVER,
  TE: RECEIVER,
};

export const SWARM_POSITIONS = ["QB", "RB", "WR", "TE"];

/** How many players the page lets you highlight, and how many it opens with. */
export const MAX_HIGHLIGHTS = 10;
export const DEFAULT_HIGHLIGHTS = 5;

/** Stats priced in the scoring picked, so an exported image has to say which one. */
export const SCORING_SWARMS = new Set(["fantasy_ppg", "expected_fantasy_ppg", "fantasy_points_per_route_run"]);
