// F10: the player scatter, the Explore tab's Scatter page as a card (December 2026).
//
// SCATTER_GEOMETRY and SCATTER_SITE are the site's own frontend/src/utils/scatter.js and
// constants/scatters.js, inlined by build.py, so the card and the page lay out the same.
// The numbers are F9's (window.KIT_SWARM: every stat at every position with its
// percentile), so the card takes the site's charts or any two stats. A plain plot like the
// page's: a dot's place already says how good it is at both.
const PLAYER_SCATTER_STARTS = [["points5", "Top 5 fantasy scorers"], ["x5", "Top 5 across"], ["y5", "Top 5 up"],
  ["outliers", "Top 5 outliers"], ["none", "No one"]];

const playerScatterCharts = (o = {}) => SCATTER_SITE.SCATTER_PRESETS[o.pos ?? "WR"] ?? [];
const playerScatterChart = (o = {}) => SCATTER_SITE.scatterPreset(o.pos ?? "WR", o.chart);
/** Every stat the position has in the window: the ones its charts use first. */
function playerScatterStatOptions(o = {}) {
  const pos = o.pos ?? "WR", held = swarmWindow(o).v;
  const charted = [...new Set(playerScatterCharts(o).flatMap((chart) => [chart.x, chart.y]))].filter((id) => held[id]);
  const rest = KIT_SWARM.stats.map(([id]) => id).filter((id) => held[id] && !charted.includes(id));
  return [...charted.map((id) => [id, playerScatterLabel(pos, id), "In the site's charts"]),
    ...SWARM_ORDER[pos].flatMap((cat) => rest.filter((id) => SWARM_STATS[id].category === cat).map((id) => [id, playerScatterLabel(pos, id), SWARM_CATEGORIES[cat] ?? cat]))];
}
const playerScatterLabel = (pos, id) => SCATTER_SITE.SCATTER_STATS[id]?.name ?? swarmLabel(pos, id);
/** The two stats drawn: the chart's, unless another was picked. The chart's title, corners
 * and bubble size go with it only while both of its stats are on the axes. */
function playerScatterAxes(o) {
  const chart = playerScatterChart(o), held = swarmWindow(o).v;
  const pick = (key) => (held[o[key]] ? o[key] : held[chart[key]] ? chart[key] : playerScatterStatOptions(o)[0]?.[0]);
  const x = pick("x"), y = pick("y"), same = x === chart.x && y === chart.y;
  return { x, y, chart: same ? chart : null, size: same && chart.size && held[chart.size] ? chart.size : null };
}
/** Everyone on the chart, most fantasy points first: the qualified, or all with enough games. */
function playerScatterPoints(o) {
  const win = swarmWindow(o), { x, y, size } = playerScatterAxes(o), columns = Object.keys(win.v);
  const [cx, cy] = [columns.indexOf(x), columns.indexOf(y)];
  return win.rows.map(([id, name, team, games, qualified, open], i) => ({
    id, name, team, games, qualified: Boolean(qualified), open: open.includes(cx) || open.includes(cy),
    x: win.v[x]?.[i] ?? null, y: win.v[y]?.[i] ?? null, size: size ? win.v[size]?.[i] ?? null : null,
    percentiles: { x: win.p[x]?.[i] ?? null, y: win.p[y]?.[i] ?? null },
  })).filter((p) => p.x != null && p.y != null && (o.who === "all" || p.qualified)).map((p, i) => ({ ...p, rank: i + 1 }));
}
function defaultPlayerScatterFaces(o) {
  const points = playerScatterPoints(o), { x, y, chart } = playerScatterAxes(o), solid = points.filter((p) => !p.open);
  const top = (key, id) => {
    const better = SWARM_STATS[id]?.higher === false ? -1 : 1;
    return [...solid].sort((a, b) => better * (b[key] - a[key])).slice(0, 5).map((p) => p.id);
  };
  if (o.start === "none") return [];
  if (o.start === "x5") return top("x", x);
  if (o.start === "y5") return top("y", y);
  if (o.start === "outliers") return SCATTER_GEOMETRY.outliers(solid, Boolean(chart?.identity), 5).map((p) => p.id);
  return points.filter((p) => p.qualified).slice(0, 5).map((p) => p.id);
}

function cardPlayerScatter(_, o) {
  const pos = o.pos ?? "WR", { x, y, chart, size } = playerScatterAxes(o), points = playerScatterPoints(o);
  const stat = (id) => {
    const site = SCATTER_SITE.SCATTER_STATS[id], format = SWARM_STATS[id]?.format;
    return { id, label: playerScatterLabel(pos, id), format, whole: site?.whole ?? format === "int", signed: Boolean(site?.signed) };
  };
  const X = stat(x), Y = stat(y), sizeLabel = size ? playerScatterLabel(pos, size) : null;
  const value = (stat, v) => swarmFormat(v, stat.format, stat.signed);
  const wide = o.size !== "square", W = wide ? 1600 : 1200, H = wide ? 900 : 1200;
  const n = `${points.length} ${o.who === "all" ? "" : "qualified "}${pos}${points.length === 1 ? "" : "s"}`;
  const scored = [x, y].some((id) => SWARM_PRESETS.SCORING_SWARMS.has(id) || SWARM_STATS[id]?.category === "fantasy");
  const title = chart ? SCATTER_SITE.scatterTitle(chart) : `${X.label} vs ${SCATTER_SITE.midSentence(Y.label)}`;
  const fr = frame(W, H, {
    title,
    subtitle: [n, DATA.season, o.tf === "season" ? "Full season" : weeksLabel(tfWeeks(o.tf)), scored ? "PPR" : null,
      sizeLabel ? `Sized by ${SCATTER_SITE.midSentence(sizeLabel)}` : null].filter(Boolean).join(" · "),
  });
  // Laid out smaller and enlarged, so the type is at the size a post shows it.
  const k = 1.4, width = (W - fr.pad * 2) / k, height = (fr.bottom - fr.top) / k;
  // A stat not loaded for the weeks picked reads the same for everyone: no data, not a scatter.
  const flat = [["x", X], ["y", Y]].find(([key]) => points.length > 2 && points.every((p) => p[key] === points[0][key]));
  if (!points.length || flat) {
    const note = flat ? `${flat[1].label} isn't loaded for those weeks yet.` : `No ${pos}s with both stats in those weeks.`;
    return wrapCard(fr, T(W / 2, (fr.top + fr.bottom) / 2, note, { size: 24, weight: 600, anchor: "middle", fill: "var(--muted)" }));
  }

  const named = points.filter((p) => (o.hl || []).includes(p.id));
  const names = SWARM_GEOMETRY.swarmNames(named, lastName);
  const numbers = (p) => [value(X, p.x), value(Y, p.y)];
  const dark = theme() === "dark";
  const lay = SCATTER_GEOMETRY.scatterLayout({
    points, width, height, heads: o.marks === "heads", highlighted: new Set(named.map((p) => p.id)),
    identity: Boolean(chart?.identity), whole: { x: X.whole, y: Y.whole }, corners: chart?.corners ?? {},
    labelWidth: (p) => Math.max(textWidth(names[p.id] ?? "", 13, 700), textWidth(numbers(p).join(" · "), 10.5, 600, true)) + 4,
  });
  const { box, medians, diagonal, nodes, hubs, tethers, captions, labels, watermarks } = lay;
  const right = box.x + box.w, bottom = box.y + box.h;
  const paint = (p) => SWARM_GEOMETRY.teamPaint(TEAMS[p.team]?.color, TEAMS[p.team]?.color2, dark);
  const ink = (percentile) => (percentile == null ? "var(--muted)" : swarmColor(percentile, true));
  // The halo is the plot's own colour, so it hides what a name crosses and nothing else.
  const halo = (text) => text.replace("<text ", '<text stroke="var(--panel)" stroke-width="3.5" stroke-linejoin="round" paint-order="stroke" ');

  let s = R(box.x, box.y, box.w, box.h, { rx: 14, fill: "var(--panel)" });
  for (const t of lay.x.ticks) {
    s += L(t.at, box.y, t.at, bottom, { stroke: "var(--fg)", opacity: 0.06 });
    s += T(t.at, bottom + 17, SWARM_GEOMETRY.tickLabel(t.value, lay.x.step, X.format), { size: 10.5, weight: 700, anchor: "middle", mono: true, fill: "var(--muted)" });
  }
  for (const t of lay.y.ticks) {
    s += L(box.x, t.at, right, t.at, { stroke: "var(--fg)", opacity: 0.06 });
    s += T(box.x - 7, t.at + 3.5, SWARM_GEOMETRY.tickLabel(t.value, lay.y.step, Y.format), { size: 10.5, weight: 700, anchor: "end", mono: true, fill: "var(--muted)" });
  }
  s += T(box.x + box.w / 2, height - 9, `${X.label} →`, { size: 12, weight: 600, anchor: "middle" });
  s += `<text transform="translate(13 ${num(box.y + box.h / 2, 1)}) rotate(-90)" text-anchor="middle" font-size="12" font-weight="600" fill="var(--fg)">${esc(`${Y.label} →`)}</text>`;
  if (medians) {
    s += L(medians.x, box.y + 2, medians.x, bottom - 2, { stroke: "var(--plot-rule)", dash: "4 5" });
    s += L(box.x + 2, medians.y, right - 2, medians.y, { stroke: "var(--plot-rule)", dash: "4 5" });
    s += T(medians.x, box.y - 8, "MED", { size: 10, weight: 700, anchor: "middle", mono: true, fill: "var(--muted)" });
    s += T(right + 7, medians.y + 3.5, "MED", { size: 10, weight: 700, mono: true, fill: "var(--muted)" });
  }
  if (diagonal) s += L(diagonal.x1, diagonal.y1, diagonal.x2, diagonal.y2, { stroke: "var(--plot-rule)", sw: 1.2, dash: "4 5" });
  for (const caption of captions) {
    caption.lines.forEach((line, i) => {
      s += T(caption.x, caption.y + (i + 1) * (caption.font + 3) - 4, line, { size: caption.font, weight: 600, anchor: caption.anchor, fill: "var(--muted)" });
    });
  }
  s += swarmMark(watermarks.top, 17) + swarmMark(watermarks.bottom, 17);
  for (const hub of hubs) s += C(hub.x, hub.y, 2, { fill: "var(--plot-rule)" });
  for (const node of nodes.filter((n) => !n.big)) {
    const { point: p } = node, team = paint(p);
    if (o.marks === "heads") s += swarmFace(p, node.cx, node.cy, node.r, team.head, 1.6);
    else if (p.open) s += C(node.cx, node.cy, node.r - 0.8, { fill: mix("var(--panel)", 35), stroke: team.open, sw: 1.6, dash: "2.4 2" });
    else s += C(node.cx, node.cy, node.r, { fill: team.fill, stroke: team.ring, sw: 1.6 });
  }
  for (const tether of tethers) {
    s += L(tether.x1, tether.y1, tether.x2, tether.y2, { stroke: "var(--fg)", opacity: 0.6, sw: 1.2 });
    s += C(tether.x2, tether.y2, 2.8, { fill: "var(--fg)" });
  }
  for (const it of labels) if (it.line) s += L(it.line.x1, it.line.y1, it.line.x2, it.line.y2, { stroke: "var(--fg)", opacity: 0.45 });
  for (const node of nodes.filter((n) => n.big)) s += swarmFace(node.point, node.cx, node.cy, node.r, paint(node.point).head, 2.6);
  for (const it of labels) {
    const p = it.point, [xText, yText] = numbers(p);
    s += halo(T(it.x, it.y + 13, names[p.id], { size: 13, weight: 700, anchor: it.anchor }));
    const both = `<tspan fill="${ink(p.percentiles.x)}">${esc(xText)}</tspan> · <tspan fill="${ink(p.percentiles.y)}">${esc(yText)}</tspan>`;
    s += halo(T(it.x, it.y + 25.5, both, { size: 10.5, weight: 600, anchor: it.anchor, mono: true, fill: "var(--muted)", raw: true }));
  }
  const line = (stat, key, p) => `${stat.label}: ${value(stat, p[key])}${p.percentiles[key] == null ? "" : ` · ${ord(Math.round(p.percentiles[key]))}`}`;
  for (const node of nodes) {
    const p = node.point;
    const tip = [`${p.name} (${p.team})`, line(X, "x", p), line(Y, "y", p), p.open ? "Below the minimum: percentiles as if qualified" : null].filter(Boolean).join("|");
    s += `<circle class="hit" cx="${num(node.cx, 1)}" cy="${num(node.cy, 1)}" r="${num(node.r + 2, 1)}" fill="transparent" data-pid="${esc(p.id)}" data-tip="${esc(tip)}"/>`;
  }
  return wrapCard(fr, `<g transform="translate(${fr.pad},${num(fr.top, 1)}) scale(${k})">${s}</g>`);
}
