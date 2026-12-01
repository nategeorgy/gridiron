// F9: the player swarm, the Explore tab's Swarm page as a card (November 2026).
//
// SWARM_GEOMETRY and SWARM_PRESETS are the site's own modules (frontend/src/utils/swarm.js
// and constants/swarms.js), inlined by build.py, so the two lay out identically. Unlike the
// page, the card takes any stat at any position and names any number of players.
const KIT_SWARM = window.KIT_SWARM || { stats: [], windows: {} };
const SWARM_STATS = Object.fromEntries(KIT_SWARM.stats.map(([id, label, format, higher, category]) => [id, { id, label, format, higher: Boolean(higher), category }]));
const SWARM_CATEGORIES = { fantasy: "Fantasy", usage: "Usage and overall", receiving: "Receiving", rushing: "Rushing", passing: "Passing", insight: "Scores and trends" };
// How each position's list of stats is ordered: its own phase first.
const SWARM_ORDER = {
  QB: ["fantasy", "passing", "usage", "rushing", "insight", "receiving"], RB: ["fantasy", "usage", "rushing", "receiving", "insight", "passing"],
  WR: ["fantasy", "usage", "receiving", "rushing", "insight", "passing"], TE: ["fantasy", "usage", "receiving", "rushing", "insight", "passing"],
};
const SWARM_STARTS = [["points5", "Top 5 in fantasy points"], ["stat5", "Top 5 in the stat"], ["stat10", "Top 10 in the stat"], ["stat20", "Top 20 in the stat"],
  ["ends", "Top 5 and bottom 5"], ["none", "No one"]];

const swarmWindow = (o) => KIT_SWARM.windows[o.tf ?? "season"]?.[o.pos ?? "WR"] ?? { rows: [], v: {}, p: {}, rule: "" };
/** "Pressure Rate" to "Pressure rate", leaving acronyms and TDs alone. */
const sentenceCase = (text) => text.split(" ").map((word, i) => (i && /^[A-Z][a-z]+$/.test(word) ? word.toLowerCase() : word)).join(" ");
/** The site's name for a stat where it has one, else the registry's. */
const swarmPreset = (pos, id) => (SWARM_PRESETS.SWARMS[pos] || []).find((entry) => entry.id === id);
const swarmLabel = (pos, id) => swarmPreset(pos, id)?.label ?? sentenceCase(SWARM_STATS[id]?.label ?? id);
/** Every stat the position has in the window, the site's pre-built ones first. */
function swarmOptions(o = {}) {
  const pos = o.pos ?? "WR", held = swarmWindow(o).v;
  const preset = SWARM_PRESETS.SWARMS[pos].map((entry) => entry.id).filter((id) => held[id]);
  const rest = KIT_SWARM.stats.map(([id]) => id).filter((id) => held[id] && !preset.includes(id));
  return [...preset.map((id) => [id, swarmLabel(pos, id), "On the site"]),
    ...SWARM_ORDER[pos].flatMap((cat) => rest.filter((id) => SWARM_STATS[id].category === cat).map((id) => [id, swarmLabel(pos, id), SWARM_CATEGORIES[cat] ?? cat]))];
}
/** The stat drawn: the one picked, or the first when the position or window has no such stat. */
function swarmStat(o) {
  const held = swarmWindow(o).v;
  return held[o.stat] ? o.stat : swarmOptions(o)[0]?.[0];
}
/** Everyone in the swarm: the qualified, or all with enough games, who have the stat. */
function swarmPoints(o) {
  const win = swarmWindow(o), stat = swarmStat(o);
  const column = Object.keys(win.v).indexOf(stat);
  return win.rows.map(([id, name, team, games, qualified, open], i) => ({
    id, name, team, games, qualified: Boolean(qualified), open: open.includes(column), value: win.v[stat]?.[i] ?? null, percentile: win.p[stat]?.[i] ?? null,
  })).filter((p) => p.value != null && (o.who === "all" || p.qualified));
}
function defaultSwarmFaces(o) {
  const points = swarmPoints(o), better = SWARM_STATS[swarmStat(o)]?.higher === false ? -1 : 1;
  // The rows arrive most fantasy points first.
  if (o.start === "points5" || !o.start) return points.filter((p) => p.qualified).slice(0, 5).map((p) => p.id);
  const ranked = points.filter((p) => !p.open).sort((a, b) => better * (b.value - a.value)).map((p) => p.id);
  if (o.start === "none") return [];
  if (o.start === "ends") return [...new Set([...ranked.slice(0, 5), ...ranked.slice(-5)])];
  return ranked.slice(0, Number(o.start.slice(4)));
}

const swarmFormat = (value, format, sign) => {
  const text = format === "pct" ? `${(Math.abs(value) * 100).toFixed(1)}%` : format === "int" ? Math.round(Math.abs(value)).toLocaleString() : Math.abs(value).toFixed(typeof format === "number" ? format : 1);
  return `${value < 0 && Number(text.replace(/[,%]/g, "")) !== 0 ? "−" : sign && value > 0 ? "+" : ""}${text}`;
};
/** The site's percentile scale (utils/percentileScale.js): green, yellow at 50, orange at 25, red. */
function swarmColor(p, ink = false) {
  const [g, y, o, red] = ["green", "yellow", "orange", "red"].map((c) => `var(--pctl-${ink ? "ink-" : ""}${c})`);
  const v = Math.max(0, Math.min(100, p ?? 50));
  return v >= 50 ? mix(g, Math.round((v - 50) * 2), y) : v >= 25 ? mix(o, Math.round((50 - v) * 4), y) : mix(red, Math.round((25 - v) * 4), o);
}
function swarmMark(place, h) {
  const mw = h * MARK_ASPECT;
  return `<g opacity="0.6">${mark(place.x, place.y, h)}${T(place.x + mw + h * 0.4, place.y + h * 0.78, "secondlevel.app", { size: num(h * 0.735, 1), weight: 600 })}</g>`;
}
function swarmFace(p, x, y, r, ring, width) {
  const href = IMG[`p:${p.id}`], id = nextId("s");
  return `<clipPath id="${id}"><circle cx="${num(x, 1)}" cy="${num(y, 1)}" r="${num(r, 1)}"/></clipPath>` +
    C(x, y, r, { fill: mix("var(--fg)", 12, "var(--card)") }) +
    (href ? `<image href="${href}" x="${num(x - r, 1)}" y="${num(y - r, 1)}" width="${num(r * 2, 1)}" height="${num(r * 2, 1)}" clip-path="url(#${id})" preserveAspectRatio="xMidYMid slice"/>`
      : T(x, y + r * 0.3, initials(p.name), { size: num(r * 0.8, 1), weight: 600, anchor: "middle", fill: "var(--muted)" })) +
    C(x, y, r + width / 2, { stroke: ring, sw: width, dash: p.open ? "3 2.4" : null });
}

function cardSwarm(_, o) {
  const pos = o.pos, stat = swarmStat(o), meta = SWARM_STATS[stat], preset = swarmPreset(pos, stat);
  const points = swarmPoints(o), label = swarmLabel(pos, stat);
  const value = (v) => swarmFormat(v, meta.format, preset?.signed);
  const wide = o.size === "wide", W = wide ? 1600 : 1200, H = wide ? 900 : 1500;
  const n = `${points.length} ${o.who === "all" ? "" : "qualified "}${pos}${points.length === 1 ? "" : "s"}`;
  const scored = SWARM_PRESETS.SCORING_SWARMS.has(stat) || meta.category === "fantasy";
  const fr = frame(W, H, { title: label, subtitle: [n, DATA.season, o.tf === "season" ? "Full season" : weeksLabel(tfWeeks(o.tf)), scored ? "PPR" : null].filter(Boolean).join(" · ") });
  // Laid out smaller and enlarged, so the type is at the size a post shows it.
  const k = wide ? 1.4 : 1.5, width = (W - fr.pad * 2) / k, height = (fr.bottom - fr.top) / k;
  const named = points.filter((p) => (o.hl || []).includes(p.id));
  const names = SWARM_GEOMETRY.swarmNames(named, lastName);
  const detail = (p) => `${value(p.value)} · ${p.percentile == null ? "-" : ord(Math.round(p.percentile))}`;
  const dark = theme() === "dark";
  const lay = SWARM_GEOMETRY.swarmLayout({
    points, width, height, heads: o.marks === "heads", highlighted: new Set(named.map((p) => p.id)), higherIsBetter: meta.higher,
    labelWidth: (p, _small, oneLine) => {
      const a = textWidth(names[p.id] ?? "", 13, 700), b = textWidth(detail(p), 10.5, 600, true);
      return oneLine ? a + b + 8 : Math.max(a, b);
    },
  });
  const { box, nodes, labels } = lay;
  const paint = (p) => SWARM_GEOMETRY.teamPaint(TEAMS[p.team]?.color, TEAMS[p.team]?.color2, dark);
  const halo = (text) => text.replace("<text ", '<text stroke="var(--card)" stroke-width="3.5" stroke-linejoin="round" paint-order="stroke" ');
  const wash = nextId("w");
  let s = `<defs><linearGradient id="${wash}" x1="0" y1="0" x2="0" y2="1">${lay.stops.map((stop) =>
    `<stop offset="${stop.offset.toFixed(4)}" stop-color="${mix(swarmColor(stop.percentile), SWARM_GEOMETRY.washStrength(stop.percentile, dark))}"/>`).join("")}</linearGradient></defs>`;
  s += R(box.x, box.y, box.w, box.h, { rx: 14, fill: `url(#${wash})` });
  for (const t of lay.ticks) {
    s += L(box.x, t.y, box.x + box.w, t.y, { stroke: "var(--fg)", opacity: 0.06 });
    s += T(box.x - 8, t.y + 4, SWARM_GEOMETRY.tickLabel(t.value, lay.tickStep, meta.format), { size: 11, weight: 700, anchor: "end", mono: true, fill: "var(--muted)" });
  }
  for (const m of lay.marks) {
    s += L(box.x + box.w - 7, m.y, box.x + box.w + 4, m.y, { stroke: swarmColor(m.percentile, true), sw: 2 });
    s += T(box.x + box.w + 8, m.y + 4, m.percentile === 50 ? "MED" : ord(m.percentile), { size: 11, weight: 700, mono: true, fill: swarmColor(m.percentile, true) });
  }
  if (lay.median) s += L(box.x + 8, lay.median.y, box.x + box.w - 8, lay.median.y, { stroke: "var(--plot-rule)", dash: "4 5" });
  s += swarmMark(lay.watermarks.top, 17) + swarmMark(lay.watermarks.bottom, 17);
  for (const node of nodes.filter((x) => !x.big)) {
    const { point: p } = node, team = paint(p);
    if (o.marks === "heads") s += swarmFace(p, node.cx, node.cy, node.r, team.head, 1.6);
    else if (p.open) s += C(node.cx, node.cy, node.r - 0.8, { fill: mix("var(--card)", 35), stroke: team.open, sw: 1.6, dash: "2.4 2" });
    else s += C(node.cx, node.cy, node.r, { fill: team.fill, stroke: team.ring, sw: 1.6 });
  }
  for (const it of labels) if (it.line) s += `<path d="${it.line}" fill="none" stroke="var(--fg)" stroke-width="1" opacity="0.45"/>`;
  for (const node of nodes.filter((x) => x.big)) s += swarmFace(node.point, node.cx, node.cy, node.r, paint(node.point).head, 2.6);
  for (const it of labels) {
    const ink = swarmColor(it.point.percentile, true), name = names[it.point.id];
    if (it.oneLine) {
      const size = Math.max(6, Math.min(12, it.gap * 0.8));
      const extra = textWidth(` ${detail(it.point)}`, size * 0.88, 600, true);
      const at = it.anchor === "end" ? it.x - extra : it.x;
      s += halo(T(at, it.y + size * 0.35, name, { size: num(size, 1), weight: 700, anchor: it.anchor }));
      s += halo(T(it.anchor === "end" ? it.x : it.x + textWidth(name, size, 700) + size * 0.5, it.y + size * 0.35, detail(it.point), { size: num(size * 0.88, 1), weight: 600, mono: true, anchor: it.anchor, fill: ink }));
    } else {
      s += halo(T(it.x, it.y - 1, name, { size: 13, weight: 700, anchor: it.anchor }));
      s += halo(T(it.x, it.y + 12.5, detail(it.point), { size: 10.5, weight: 600, mono: true, anchor: it.anchor, fill: ink }));
    }
  }
  const better = meta.higher ? 1 : -1;
  for (const node of nodes) {
    const p = node.point, rank = 1 + points.filter((q) => better * (q.value - p.value) > 0).length;
    const tip = [`${p.name} (${p.team})`, `${label}: ${value(p.value)}`, `#${rank} of ${points.length}${p.percentile == null ? "" : ` · ${ord(Math.round(p.percentile))} percentile${p.open ? " as if qualified" : ""}`}`].join("|");
    s += `<circle class="hit" cx="${num(node.cx, 1)}" cy="${num(node.cy, 1)}" r="${num(node.r + 2, 1)}" fill="transparent" data-pid="${esc(p.id)}" data-tip="${esc(tip)}"/>`;
  }
  return wrapCard(fr, `<g transform="translate(${fr.pad},${num(fr.top, 1)}) scale(${k})">${s}</g>`);
}
