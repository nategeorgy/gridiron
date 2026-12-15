// One game's box score as a short line, for a player card: "25/34, 308 yds, 4 TD",
// "23 car, 111 yds, 2 TD, 2 rec", "8 rec, 115 yds, 2 TD".
//
// The home page's Game of the Week and Week N leaders cards both print one. A second phase
// only joins the line when it mattered (a touchdown, or enough yards to move a score), so a
// receiver's one jet sweep for 3 yards does not crowd out his catches.

const count = (value) => value ?? 0;

function touchdowns(value, label = "TD") {
  return value ? `${value} ${label}` : null;
}

/** `row` carries the box score columns (completions, carries, receptions, ...). */
export function statLine(position, row) {
  if (!row) return "";
  const parts = [];
  if (position === "QB") {
    parts.push(`${count(row.completions)}/${count(row.attempts)}`, `${count(row.passing_yards)} yds`);
    parts.push(touchdowns(row.passing_tds), row.interceptions ? `${row.interceptions} INT` : null);
    if (row.rushing_tds || count(row.rushing_yards) >= 20) {
      parts.push(`${count(row.rushing_yards)} rush yds`, touchdowns(row.rushing_tds, "rush TD"));
    }
  } else if (position === "RB") {
    parts.push(`${count(row.carries)} car`, `${count(row.rushing_yards)} yds`, touchdowns(row.rushing_tds));
    if (row.receptions) {
      parts.push(`${row.receptions} rec`);
      if (row.receiving_tds || count(row.receiving_yards) >= 20) parts.push(`${count(row.receiving_yards)} rec yds`);
      parts.push(touchdowns(row.receiving_tds, "rec TD"));
    }
  } else {
    parts.push(`${count(row.receptions)} rec`, `${count(row.receiving_yards)} yds`, touchdowns(row.receiving_tds));
    if (row.rushing_tds || count(row.rushing_yards) >= 15) {
      parts.push(`${count(row.rushing_yards)} rush yds`, touchdowns(row.rushing_tds, "rush TD"));
    }
  }
  return parts.filter(Boolean).join(", ");
}
