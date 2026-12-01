// The player swarm's geometry: where every dot, label, percentile mark and watermark goes.
//
// Plain arithmetic with no imports and no DOM, because two things draw from it: the Swarm
// page (components/explore/SwarmChart.jsx) and the tweet deck's swarm cards, whose
// build.py inlines this file (tools/tweetkit/src/swarm.js). Keep it import-free.
//
// The swarm is vertical and better is always up: a stat where less is better has its axis
// flipped. A player's height is exact; only his place along the row is moved, as little as
// it takes not to overlap anyone. The background's colour at any height is the percentile
// of that value among the position, read off the players themselves, so the gradient and
// the percentile printed under a name can never disagree.

/** Where the right-hand scale is marked, the ones to keep first where two would collide. */
const PERCENTILE_MARKS = [50, 90, 10, 75, 25];
const MARK_GAP = 12;
const GRADIENT_STOPS = 48;
/** Space above the best player and below the worst one, inside the plot. */
const END_PAD = 14;

function linear(d0, d1, r0, r1) {
  const scale = (value) => r0 + ((value - d0) / (d1 - d0 || 1)) * (r1 - r0);
  scale.invert = (pixel) => d0 + ((pixel - r0) / (r1 - r0 || 1)) * (d1 - d0);
  return scale;
}

/** Percentile as a function of the stat's value, interpolated between the players' own. */
export function percentileCurve(points) {
  const pairs = points
    .filter((point) => point.percentile !== null && point.percentile !== undefined)
    .map((point) => [point.value, point.percentile])
    .sort((a, b) => a[0] - b[0]);
  const last = pairs.length - 1;
  return {
    at(value) {
      if (!pairs.length) return 50;
      if (value <= pairs[0][0]) return pairs[0][1];
      if (value >= pairs[last][0]) return pairs[last][1];
      let low = 0;
      let high = last;
      while (high - low > 1) {
        const middle = (low + high) >> 1;
        if (pairs[middle][0] <= value) low = middle;
        else high = middle;
      }
      const [v0, p0] = pairs[low];
      const [v1, p1] = pairs[high];
      return v1 === v0 ? (p0 + p1) / 2 : p0 + ((value - v0) / (v1 - v0)) * (p1 - p0);
    },
    /** The value at a percentile, or null when nobody sits on both sides of it. */
    crossing(target) {
      for (let index = 1; index < pairs.length; index += 1) {
        const [v0, p0] = pairs[index - 1];
        const [v1, p1] = pairs[index];
        if ((p0 - target) * (p1 - target) <= 0 && p0 !== p1) return v0 + ((target - p0) / (p1 - p0)) * (v1 - v0);
      }
      return null;
    },
  };
}

/** Round axis values covering [low, high], about `count` of them, and the step between. */
export function swarmTicks(low, high, count) {
  const span = high - low || 1;
  const rough = span / count;
  const magnitude = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * magnitude).find((candidate) => span / candidate <= count) ?? 10 * magnitude;
  const values = [];
  for (let tick = Math.ceil(low / step - 1e-9) * step; tick <= high + 1e-9; tick += step) values.push(+tick.toFixed(10));
  return { values, step };
}

/**
 * Place the nodes along their rows: each takes the free spot nearest the centre line.
 * The biggest go first (the highlighted players), so the swarm settles around them.
 */
function packSwarm(nodes, gap) {
  const order = [...nodes].sort((a, b) => b.r - a.r || a.y - b.y);
  const placed = [];
  order.forEach((node, index) => {
    const taken = [];
    for (const other of placed) {
      const reach = node.r + other.r + gap;
      const rise = node.y - other.y;
      if (Math.abs(rise) >= reach) continue;
      const run = Math.sqrt(reach * reach - rise * rise);
      taken.push([other.x - run, other.x + run]);
    }
    // Alternate the side a tie is broken to, so the swarm does not lean.
    const side = index % 2 ? 1 : -1;
    const cost = (x) => Math.abs(x) + (Math.sign(x) === -side ? 1e-3 : 0);
    const spots = [0, ...taken.flat()].sort((a, b) => cost(a) - cost(b));
    node.x = spots.find((x) => taken.every(([from, to]) => x <= from + 1e-6 || x >= to - 1e-6)) ?? 0;
    placed.push(node);
  });
  return nodes;
}

/** Move labels apart until none is closer than `gap`, each staying near its player. */
function spreadLabels(labels, gap, top, bottom) {
  labels.sort((a, b) => a.targetY - b.targetY);
  for (const label of labels) label.y = label.targetY;
  for (let pass = 0; pass < 120; pass += 1) {
    let moved = false;
    for (let index = 1; index < labels.length; index += 1) {
      const short = gap - (labels[index].y - labels[index - 1].y);
      if (short > 0.01) {
        labels[index].y += short / 2;
        labels[index - 1].y -= short / 2;
        moved = true;
      }
    }
    for (const label of labels) label.y = Math.max(top, Math.min(bottom, label.y));
    if (!moved) break;
  }
  // The clamp above can push the last few together at an edge: a final sweep up from the
  // bottom and down from the top settles them, when there is room for them all.
  if (labels.length && gap * (labels.length - 1) <= bottom - top) {
    for (let index = 1; index < labels.length; index += 1) labels[index].y = Math.max(labels[index].y, labels[index - 1].y + gap);
    const over = labels[labels.length - 1].y - bottom;
    if (over > 0) {
      labels[labels.length - 1].y = bottom;
      for (let index = labels.length - 2; index >= 0; index -= 1) labels[index].y = Math.min(labels[index].y, labels[index + 1].y - gap);
    }
  }
}

const overlaps = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

/**
 * Where the two watermarks go: top left and bottom right, each pulled in from its edge to
 * just outside the second-best (or second-worst) player, then eased back out a little.
 * Never so far that cropping the mark out would leave the best (or worst) player whole,
 * and nudged clear of any dot, face or name in the way.
 */
function placeWatermarks({ box, nodes, size, obstacles }) {
  const ys = nodes.map((node) => node.cy).sort((a, b) => a - b);
  const last = ys.length - 1;
  const second = Math.min(last, 1);
  const { inset } = size;
  const limit = box.h * 0.2;
  const ease = box.h * 0.035;
  const topEdge = Math.max(ys[0] + 4, Math.min(ys[second] + 4, box.y + limit) - ease);
  const bottomEdge = Math.min(ys[last] - 4, Math.max(ys[last - second] - 4, box.y + box.h - limit) + ease);
  const top = { x: box.x + inset, y: Math.max(box.y + inset, topEdge - size.h), w: size.w, h: size.h };
  const bottom = {
    x: box.x + box.w - inset - size.w,
    y: Math.min(box.y + box.h - inset - size.h, bottomEdge),
    w: size.w,
    h: size.h,
  };
  // Nearest clear spot, trying inward before outward at each distance, and never so far out
  // that a crop would cut off nobody.
  const dodge = (mark, direction) => {
    const start = mark.y;
    const cuts = (y) => (direction > 0 ? y + mark.h > ys[0] + 2 : y < ys[ys.length - 1] - 2);
    const fits = (y) => y >= box.y + inset && y + mark.h <= box.y + box.h - inset && cuts(y)
      && !obstacles.some((rect) => overlaps({ ...mark, y }, rect));
    for (let step = 0; step * 4 < box.h * 0.35; step += 1) {
      const clear = [start + direction * step * 4, start - direction * step * 4].find(fits);
      if (clear !== undefined) {
        mark.y = clear;
        return;
      }
    }
  };
  dodge(top, 1);
  dodge(bottom, -1);
  return { top, bottom };
}

/**
 * Lay out one swarm.
 *
 * @param points  [{ id, value, percentile, ... }], everyone with a value for the stat
 * @param width, height  the drawing's size
 * @param highlighted  a Set of ids drawn as a headshot with a name
 * @param heads  draw everyone as a headshot rather than a dot
 * @param higherIsBetter  false flips the axis
 * @param compact  a phone: tighter margins, smaller marks
 * @param capWidth  the widest the plot gets; the rest becomes side margin
 * @param labelWidth  (point, compact) => the width its label needs, for keeping the
 *   watermark off the names
 */
export function swarmLayout({
  points, width, height, highlighted = new Set(), heads = false, higherIsBetter = true,
  compact = false, capWidth = Infinity, labelWidth = () => 100,
}) {
  const margin = { top: 14, bottom: 14, left: compact ? 38 : 54, right: compact ? 40 : 54 };
  const extra = Math.max(0, width - margin.left - margin.right - capWidth);
  const box = {
    x: margin.left + extra / 2,
    y: margin.top,
    w: width - margin.left - margin.right - extra,
    h: height - margin.top - margin.bottom,
  };

  const values = points.map((point) => point.value);
  let low = Math.min(...values);
  let high = Math.max(...values);
  const padding = (high - low) * 0.05 || Math.abs(high) * 0.1 || 1;
  low -= padding;
  high += padding;
  const bottomY = box.y + box.h - END_PAD;
  const topY = box.y + END_PAD;
  const y = higherIsBetter ? linear(low, high, bottomY, topY) : linear(high, low, bottomY, topY);
  const curve = percentileCurve(points);
  const inside = (pixel, edge) => pixel >= box.y + edge && pixel <= box.y + box.h - edge;

  const { values: tickValues, step } = swarmTicks(low, high, compact ? 5 : 7);
  const ticks = tickValues.map((value) => ({ value, y: y(value) })).filter((tick) => inside(tick.y, 4));
  const marks = PERCENTILE_MARKS.map((percentile) => ({ percentile, value: curve.crossing(percentile) }))
    .filter((mark) => mark.value !== null)
    .map((mark) => ({ ...mark, y: y(mark.value) }))
    .filter((mark) => inside(mark.y, 6))
    .reduce((kept, mark) => (kept.some((other) => Math.abs(other.y - mark.y) < MARK_GAP) ? kept : [...kept, mark]), [])
    .sort((a, b) => b.percentile - a.percentile);
  const stops = Array.from({ length: GRADIENT_STOPS + 1 }, (_, index) => ({
    offset: index / GRADIENT_STOPS,
    percentile: curve.at(y.invert(box.y + (box.h * index) / GRADIENT_STOPS)),
  }));

  // Dots as big as the space allows: grow until the swarm is about half the plot wide,
  // shrink if it would run into the room the names need.
  const center = box.x + box.w / 2;
  const count = points.filter((point) => highlighted.has(point.id)).length;
  const nameRoom = count ? (compact ? 34 : 132) : 16;
  const room = box.w / 2 - nameRoom;
  const aim = Math.min(room, box.w * 0.24);
  const few = points.length < 60;
  const limits = {
    dot: compact ? 6.5 : few ? 12 : 10,
    head: compact ? 10 : few ? 17 : 15,
    minDot: compact ? 3.4 : 4,
    minHead: compact ? 5.5 : 7,
    minBig: compact ? 11 : 14,
  };
  let dot = compact ? 4.6 : 6;
  let head = compact ? 8 : 11;
  // Past a dozen highlighted players the faces give up some size, so they still fit.
  let big = (compact ? 13 : 18) * Math.max(0.72, Math.min(1, Math.sqrt(16 / Math.max(1, count))));
  let nodes = [];
  let shrunk = false;
  for (let attempt = 0; attempt < 12; attempt += 1) {
    nodes = points.map((point) => {
      const lit = highlighted.has(point.id);
      return { point, y: y(point.value), r: lit ? Math.max(big, heads ? head : dot) : heads ? head : dot, big: lit };
    });
    packSwarm(nodes, heads ? 1.2 : 1.1);
    const extent = Math.max(0, ...nodes.map((node) => Math.abs(node.x) + node.r));
    if (extent > room) {
      const ratio = Math.max(0.6, room / extent);
      const before = dot + head + big;
      dot = Math.max(limits.minDot, dot * ratio);
      head = Math.max(limits.minHead, head * ratio);
      big = Math.max(limits.minBig, big * Math.sqrt(ratio));
      if (dot + head + big === before) break;
      shrunk = true;
      continue;
    }
    const size = heads ? head : dot;
    const cap = heads ? limits.head : limits.dot;
    if (shrunk || extent >= aim * 0.92 || size >= cap) break;
    const ratio = Math.min(1.18, aim / extent, cap / size);
    dot *= ratio;
    head *= ratio;
  }
  // A stat most of the position shares one value on (rushing touchdowns for receivers) puts
  // them all on one row, wider than the plot even at the smallest dot. Let them overlap
  // rather than run off it.
  const widest = Math.max(0, ...nodes.map((node) => Math.abs(node.x) + node.r));
  const squeeze = Math.min(1, (box.w / 2 - 8) / (widest || 1));
  for (const node of nodes) {
    node.x *= squeeze;
    node.cx = center + node.x;
    node.cy = node.y;
  }

  // Names: just outside the swarm on the side its player leans to, spread so none overlap.
  const labels = nodes.filter((node) => node.big).sort((a, b) => a.cy - b.cy)
    .map((node) => ({ node, point: node.point, targetY: node.cy, side: node.x < -0.5 ? "left" : node.x > 0.5 ? "right" : null }));
  const load = { left: 0, right: 0 };
  for (const label of labels) {
    // A player on the centre line takes whichever side has fewer names so far.
    if (!label.side) label.side = load.right <= load.left ? "right" : "left";
    load[label.side] += 1;
  }
  const full = compact ? 26 : 32;
  const gaps = {};
  for (const side of ["left", "right"]) {
    const mine = labels.filter((label) => label.side === side);
    const span = box.h - 32;
    gaps[side] = mine.length > 1 ? Math.min(full, span / (mine.length - 1)) : full;
    spreadLabels(mine, gaps[side], box.y + 14, box.y + box.h - 18);
  }
  const reach = (y0, y1, side) => {
    const from = Math.min(y0, y1) - 16;
    const to = Math.max(y0, y1) + 16;
    let edge = 0;
    for (const node of nodes) {
      if (node.cy + node.r < from || node.cy - node.r > to) continue;
      edge = Math.max(edge, (side === "left" ? -node.x : node.x) + node.r);
    }
    return edge;
  };
  for (const label of labels) {
    const sign = label.side === "left" ? -1 : 1;
    // One line instead of two once a side is crowded.
    label.gap = gaps[label.side];
    label.oneLine = label.gap < full - 8;
    label.w = labelWidth(label.point, compact, label.oneLine);
    // Outside the swarm there, unless that would run the name off the plot: then over the
    // dots, which its halo keeps it readable on. A phone lets it into the margin first.
    const past = Math.abs(label.node.cx - center) + label.node.r + 8;
    const edge = box.w / 2 + (compact ? 34 : 0) - label.w - 8;
    const lane = center + sign * Math.max(Math.min(reach(label.node.cy, label.y, label.side) + 16, edge), Math.min(past, edge + label.w / 2));
    const from = label.node.cx + sign * (label.node.r + 2);
    label.x = lane + sign * 4;
    label.anchor = sign < 0 ? "end" : "start";
    label.line = Math.abs(lane - from) < 2 && Math.abs(label.y - label.node.cy) < 2
      ? null
      : `M${from.toFixed(1)},${label.node.cy.toFixed(1)} L${(lane - sign * 6).toFixed(1)},${label.y.toFixed(1)} L${lane.toFixed(1)},${label.y.toFixed(1)}`;
  }

  const obstacles = labels.map(({ side, x, y: at, w }) => ({ x: side === "left" ? x - w : x, y: at - 13, w, h: 28 }));
  for (const node of nodes) obstacles.push({ x: node.cx - node.r, y: node.cy - node.r, w: node.r * 2, h: node.r * 2 });
  const watermarkSize = compact ? { w: 98, h: 14, inset: 8 } : { w: 136, h: 18, inset: 12 };
  const watermarks = placeWatermarks({ box, nodes, size: watermarkSize, obstacles });

  return { box, ticks, tickStep: step, marks, median: marks.find((mark) => mark.percentile === 50) ?? null, stops, nodes, labels, watermarks, compact };
}

// ---------------------------------------------------------------- colours and names

function channels(hex) {
  const match = /^#?([0-9a-f]{6})$/i.exec(String(hex ?? "").trim());
  return match ? [0, 2, 4].map((at) => parseInt(match[1].slice(at, at + 2), 16) / 255) : null;
}

function luminance(hex) {
  const rgb = channels(hex);
  if (!rgb) return 0.3;
  const [r, g, b] = rgb.map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/**
 * A team's paint: the dot is the primary colour ringed in the second, so a navy or black
 * team still shows on the dark theme. Where both are dark the ring turns light. `head` is
 * the ring around a headshot, which has no fill behind it to show the primary, and `open`
 * the outline of an unfilled dot: whichever of the two stands out more on the theme.
 */
export function teamPaint(color, color2, dark) {
  const fill = channels(color) ? color : "#8a94a6";
  const second = channels(color2) ? color2 : "#c0c4cc";
  const tooDark = dark && luminance(second) < 0.03;
  return {
    fill,
    ring: tooDark ? "rgba(255, 255, 255, 0.85)" : second,
    open: dark
      ? [fill, second].sort((a, b) => luminance(b) - luminance(a)).find((c) => luminance(c) > 0.1) ?? "rgba(255, 255, 255, 0.7)"
      : [fill, second].sort((a, b) => luminance(a) - luminance(b))[0],
    head: dark && luminance(fill) < 0.035 ? (luminance(second) > 0.08 ? second : "rgba(255, 255, 255, 0.7)") : fill,
  };
}

/** How strong the background is at a percentile: faint at the median, fuller at the ends. */
export function washStrength(percentile, dark) {
  const [low, high] = dark ? [13, 40] : [18, 46];
  const distance = Math.abs(Math.max(0, Math.min(100, percentile)) - 50) / 50;
  return +(low + (high - low) * distance).toFixed(1);
}

/** An axis value at the precision its step needs: "15", "0.25", "12.5%". */
export function tickLabel(value, step, format) {
  const decimals = (gap) => {
    for (let digits = 0; digits < 4; digits += 1) if (Math.abs(gap * 10 ** digits - Math.round(gap * 10 ** digits)) < 1e-6) return digits;
    return 4;
  };
  if (format === "pct") return `${(value * 100).toFixed(decimals(step * 100))}%`;
  const text = Math.abs(value).toFixed(decimals(step));
  return value < 0 && Number(text) !== 0 ? `−${text}` : text;
}

/** Names as printed beside a face: the last name, with an initial where two share one. */
export function swarmNames(points, lastName) {
  const counts = {};
  for (const point of points) counts[lastName(point.name)] = (counts[lastName(point.name)] ?? 0) + 1;
  return Object.fromEntries(points.map((point) => {
    const last = lastName(point.name);
    return [point.id, counts[last] > 1 ? `${point.name[0]}. ${last}` : last];
  }));
}
