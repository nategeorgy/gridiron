// The Scatter page's geometry: where every dot, face, name, caption and watermark goes.
// The two-stat twin of utils/swarm.js, whose axis ticks it shares.
// Plain arithmetic, no DOM. ⚠️ Imports only from ./swarm.js: the tweet kit's build.py
// inlines this file after swarm.js for the deck's F10, and fails on any other import.
//
// A dot is always exactly where its two numbers put it. Two things may move: players tied
// on both stats fan out around the shared point, and a highlighted face that would cover
// another is nudged off it, with a line back to a dot at its own spot.
import { swarmTicks } from "./swarm.js";

/** Where the percentile scales are marked, the ones to keep first where two would collide. */
const TURN = Math.PI * 2;
/** How close two highlighted faces may sit, as a share of touching: a little overlap moves nobody. */
const FACE_OVERLAP = 0.74;
const DIAGONAL_LABEL = "Line: scoring exactly as expected";

const overlap = (a, b) => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x))
  * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
const hits = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
/** Whether a straight line passes over a rectangle, checked at points along it. */
const crosses = (from, to, rect) => [0.15, 0.3, 0.45, 0.6, 0.75, 0.9].some((share) => hits(
  { x: from[0] + (to[0] - from[0]) * share - 1, y: from[1] + (to[1] - from[1]) * share - 1, w: 2, h: 2 }, rect,
));
const around = ({ cx, cy, r }, pad = 0) => ({ x: cx - r - pad, y: cy - r - pad, w: 2 * (r + pad), h: 2 * (r + pad) });

function median(values) {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = sorted.length >> 1;
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

function linear(d0, d1, r0, r1) {
  const scale = (value) => r0 + ((value - d0) / (d1 - d0 || 1)) * (r1 - r0);
  scale.invert = (pixel) => d0 + ((pixel - r0) / (r1 - r0 || 1)) * (d1 - d0);
  return scale;
}

/** Break a corner's caption in two near its middle, where the plot is too narrow for one line. */
export function cornerLines(text, limit) {
  if (!text || text.length <= limit || !text.includes(" ")) return text ? [text] : [];
  const spaces = [...text].map((char, index) => (char === " " ? index : -1)).filter((index) => index > 0);
  const cut = spaces.sort((a, b) => Math.abs(a - text.length / 2) - Math.abs(b - text.length / 2))[0];
  return [text.slice(0, cut), text.slice(cut + 1)];
}

/**
 * Where players tied on both stats go around their shared point: a ring up to five, then a
 * honeycomb with one in the middle. `ring` keeps the middle free for a face.
 */
function tieSpots(count, step, ring) {
  if (!ring && count < 6) {
    const reach = step / 2 / Math.sin(Math.PI / Math.max(2, count));
    const start = count === 2 ? 0 : -Math.PI / 2;
    return Array.from({ length: count }, (_, index) => {
      const angle = start + (index / count) * TURN;
      return [Math.cos(angle) * reach, Math.sin(angle) * reach];
    });
  }
  const spots = ring ? [] : [[0, 0]];
  for (let shell = 1; spots.length < count; shell += 1) {
    for (let side = 0; side < 6; side += 1) {
      for (let along = 0; along < shell && spots.length < count; along += 1) {
        const [from, to] = [side, side + 1].map((turn) => (turn / 6) * TURN);
        const share = along / shell;
        spots.push([
          (Math.cos(from) * (1 - share) + Math.cos(to) * share) * shell * step,
          (Math.sin(from) * (1 - share) + Math.sin(to) * share) * shell * step,
        ]);
      }
    }
  }
  return spots;
}

/** Push overlapping faces apart, each held near its own spot and inside the plot. */
function spreadFaces(faces, box) {
  for (let pass = 0; pass < 80; pass += 1) {
    let moved = false;
    for (let i = 0; i < faces.length; i += 1) {
      for (let j = i + 1; j < faces.length; j += 1) {
        const [a, b] = [faces[i], faces[j]];
        const reach = (a.r + b.r) * FACE_OVERLAP;
        let dx = b.cx - a.cx;
        let dy = b.cy - a.cy;
        const gap = Math.hypot(dx, dy);
        if (gap >= reach) continue;
        // Two on the very same spot part sideways, whichever is first going left.
        if (gap < 0.01) [dx, dy] = [1, 0.2];
        const push = (reach - gap) / 2 / (Math.hypot(dx, dy) || 1);
        a.cx -= dx * push; a.cy -= dy * push;
        b.cx += dx * push; b.cy += dy * push;
        moved = true;
      }
    }
    for (const face of faces) {
      const limit = face.r * 1.9;
      const away = Math.hypot(face.cx - face.x0, face.cy - face.y0);
      if (away > limit) {
        face.cx = face.x0 + ((face.cx - face.x0) / away) * limit;
        face.cy = face.y0 + ((face.cy - face.y0) / away) * limit;
      }
      const pad = face.r + 3;
      face.cx = Math.max(box.x + pad, Math.min(box.x + box.w - pad, face.cx));
      face.cy = Math.max(box.y + pad, Math.min(box.y + box.h - pad, face.cy));
    }
    if (!moved) break;
  }
}

// Where a name may sit, best first: beside the face, then above or below, then diagonally.
const ANGLES = [0, 0.5, 0.25, 0.75, 0.06, 0.44, 0.94, 0.56, 0.12, 0.38, 0.88, 0.62];
const ANGLE_COST = [0, 0.5, 2, 2, 1.5, 2, 1.5, 2, 3, 3.5, 3, 3.5];

/**
 * Name the highlighted faces. Every spot around a face, near and then further out on a
 * leader line, is scored on what it would cover: another name or face (ruled out in
 * effect), a corner caption, then dots. A few rounds, so an early choice can give way.
 */
function placeNames({ faces, nodes, box, size, corners, labelWidth }) {
  const labels = faces.map((face) => ({ point: face.point, face, w: labelWidth(face.point), h: size.h, rect: null }));
  const spots = (label) => {
    const { face, w, h } = label;
    const options = [];
    for (const [ring, away] of [7, 18, 34, 54, 80, 112, 150].entries()) {
      ANGLES.forEach((turn, index) => {
        const [cos, sin] = [Math.cos(turn * TURN), Math.sin(turn * TURN)];
        const ax = face.cx + cos * (face.r + away);
        const ay = face.cy + sin * (face.r + away);
        const anchor = cos > 0.35 ? "start" : cos < -0.35 ? "end" : "middle";
        const x = anchor === "start" ? ax : anchor === "end" ? ax - w : ax - w / 2;
        const y = Math.abs(sin) > 0.9 ? (sin < 0 ? ay - h : ay) : ay - h / 2;
        const rect = { x, y, w, h };
        if (x < box.x + 4 || x + w > box.x + box.w - 4 || y < box.y + 4 || y + h > box.y + box.h - 4) return;
        let cost = ring * 7 + ANGLE_COST[index];
        for (const other of faces) if (other !== face && hits(rect, around(other, 1))) cost += 260;
        if (hits(rect, around(face))) cost += 120;
        const near = [Math.max(x, Math.min(x + w, face.cx)), Math.max(y, Math.min(y + h, face.cy))];
        const lead = ring > 0 ? [[face.cx + cos * face.r, face.cy + sin * face.r], near] : null;
        if (lead) for (const other of faces) if (other !== face && crosses(...lead, around(other))) cost += 90;
        for (const node of nodes) if (!node.big && hits(rect, around(node))) cost += node.r > 9 ? 24 : 13;
        for (const corner of corners) if (hits(rect, corner)) cost += 90;
        options.push({ rect, anchor, ring, lead, cost });
      });
    }
    return options;
  };
  const options = labels.map(spots);
  for (let pass = 0; pass < 4; pass += 1) {
    labels.forEach((label, index) => {
      let best = null;
      for (const option of options[index]) {
        let cost = option.cost;
        for (const other of labels) {
          if (other === label || !other.rect) continue;
          if (hits(option.rect, other.rect)) cost += 300 + overlap(option.rect, other.rect) * 0.2;
          if (option.lead && crosses(...option.lead, other.rect)) cost += 90;
          if (other.lead && crosses(...other.lead, option.rect)) cost += 90;
        }
        if (!best || cost < best.cost) best = { ...option, cost };
      }
      // A plot too narrow for the name anywhere: beside the face, pulled inside.
      best ??= {
        rect: { x: Math.max(box.x + 4, Math.min(box.x + box.w - 4 - label.w, label.face.cx - label.w / 2)), y: label.face.cy + label.face.r + 3, w: label.w, h: label.h },
        anchor: "middle", ring: 0, lead: null,
      };
      Object.assign(label, { rect: best.rect, anchor: best.anchor, ring: best.ring, lead: best.lead ?? null });
    });
  }
  return labels.map(({ point, face, rect, anchor, ring }) => {
    const x = anchor === "start" ? rect.x : anchor === "end" ? rect.x + rect.w : rect.x + rect.w / 2;
    const nearX = Math.max(rect.x, Math.min(rect.x + rect.w, face.cx));
    const nearY = Math.max(rect.y + 2, Math.min(rect.y + rect.h - 2, face.cy));
    const gap = Math.hypot(nearX - face.cx, nearY - face.cy);
    const lead = ring > 0 && gap > face.r + 8;
    const from = lead ? [face.cx + ((nearX - face.cx) / gap) * (face.r + 2), face.cy + ((nearY - face.cy) / gap) * (face.r + 2)] : null;
    return { point, face, rect, anchor, x, y: rect.y, line: lead ? { x1: from[0], y1: from[1], x2: nearX, y2: nearY } : null };
  });
}

/** The diagonal as a run of small squares, for keeping a caption off it. */
const alongDiagonal = (line) => Array.from({ length: 80 }, (_, index) => ({
  x: line.x1 + ((line.x2 - line.x1) * index) / 79 - 3, y: line.y1 + ((line.y2 - line.y1) * index) / 79 - 3, w: 6, h: 6,
}));

/**
 * The captions in the corners that mean something. One slides in from its corner, never
 * past the median, when a face or dot is sitting on it.
 */
function placeCaptions({ corners, box, nodes, medians, diagonal, compact }) {
  const font = compact ? 10 : 11.5;
  const inset = compact ? 8 : 12;
  const texts = diagonal && !corners.topRight ? { ...corners, topRight: DIAGONAL_LABEL } : corners;
  return ["topLeft", "topRight", "bottomLeft", "bottomRight"].filter((key) => texts[key]).map((key) => {
    const right = key.endsWith("Right");
    const bottom = key.startsWith("bottom");
    const space = medians ? (right ? box.x + box.w - medians.x : medians.x - box.x) - inset - 6 : box.w;
    const lines = cornerLines(texts[key], Math.min(compact ? 18 : 44, Math.floor(space / (font * 0.56))));
    const w = Math.max(...lines.map((line) => line.length)) * font * 0.56;
    const h = lines.length * (font + 3);
    // The diagonal runs into the top right corner: its label stops short of it.
    const edge = texts[key] === DIAGONAL_LABEL && key === "topRight" ? (compact ? 26 : 40) : inset;
    const start = { x: right ? box.x + box.w - edge - w : box.x + edge, y: bottom ? box.y + box.h - inset - h + 2 : box.y + inset - 2 };
    const room = medians ? Math.max(0, (right ? start.x - medians.x : medians.x - start.x - w) - 6) : box.w * 0.3;
    let best = null;
    for (let down = 0; down <= 7; down += 1) {
      for (let across = 0; across * 10 <= room; across += 1) {
        const rect = { x: start.x + (right ? -1 : 1) * across * 10, y: start.y + (bottom ? -1 : 1) * down * 12, w, h };
        let cost = across * 2 + down * 8;
        for (const node of nodes) if (hits(rect, around(node, 1))) cost += node.big ? 120 : 16;
        if (diagonal && alongDiagonal(diagonal).some((spot) => hits(rect, spot))) cost += 150;
        if (!best || cost < best.cost) best = { rect, cost };
      }
    }
    const { rect } = best;
    return { key, lines, font, anchor: right ? "end" : "start", x: right ? rect.x + w : rect.x, y: rect.y, rect };
  });
}

/**
 * Where the two watermarks go. The top left one is cut off a crop only with the highest
 * player (or the left axis); the bottom right one only with the player furthest right (or
 * the bottom axis). Within that, the clearest spot near its corner.
 */
function placeMarks({ box, nodes, labels, corners, size }) {
  const blocks = [
    ...nodes.map((node) => ({ rect: around(node, 1), cost: node.big ? 320 : 34 })),
    ...labels.map((label) => ({ rect: label.rect, cost: 420 })),
    ...corners.map((rect) => ({ rect, cost: 420 })),
  ];
  const highest = Math.min(...nodes.map((node) => node.cy));
  const rightmost = Math.max(...nodes.map((node) => node.cx));
  const find = (start, step, allowed) => {
    let best = null;
    for (let down = 0; down * 5 < box.h * 0.5; down += 1) {
      for (let across = 0; across * 8 < box.w * 0.45; across += 1) {
        const mark = { x: start.x + step.x * across * 8, y: start.y + step.y * down * 5, w: size.w, h: size.h };
        if (!allowed(mark)) continue;
        let cost = down * 5 * 0.22 + across * 8 * 0.3;
        for (const block of blocks) if (hits(mark, block.rect)) cost += block.cost;
        if (!best || cost < best.cost) best = { ...mark, cost };
      }
    }
    return best ?? { ...start, w: size.w, h: size.h };
  };
  return {
    top: find({ x: box.x + size.inset, y: Math.max(box.y + size.inset, highest - size.h + 6) }, { x: 1, y: 1 },
      (mark) => mark.y + mark.h > highest + 2),
    bottom: find({ x: box.x + box.w - size.inset - size.w, y: box.y + box.h - size.inset - size.h }, { x: -1, y: -1 },
      (mark) => mark.x < rightmost - 2),
  };
}

/**
 * Lay out one scatter.
 *
 * @param points  [{ id, x, y, size, rank, percentiles: { x, y }, ... }], everyone drawn.
 *   `size` (null when the chart has no third stat) sets how big the mark is
 * @param highlighted  a Set of ids drawn as a headshot with a name
 * @param heads  draw everyone as a headshot rather than a dot
 * @param identity  one domain for both axes, with a diagonal in place of the medians
 * @param whole  { x, y } true where the stat is a count, whose axis gets whole numbers
 * @param corners  { topLeft, topRight, bottomLeft, bottomRight } captions
 * @param labelWidth  (point) => the width its name needs
 */
export function scatterLayout({
  points, width, height, highlighted = new Set(), heads = false, identity = false, whole = {},
  corners = {}, compact = false, labelWidth = () => 100,
}) {
  // The top and right margins hold the medians' labels, which a diagonal chart has none of.
  const margin = compact ? { top: 22, right: 34, bottom: 42, left: 42 } : { top: 28, right: 46, bottom: 50, left: 66 };
  if (identity) Object.assign(margin, compact ? { top: 10, right: 12 } : { top: 14, right: 18 });
  const box = { x: margin.left, y: margin.top, w: width - margin.left - margin.right, h: height - margin.top - margin.bottom };

  const domain = (key) => {
    const values = points.map((point) => point[key]);
    return [Math.min(...values), Math.max(...values)];
  };
  let [x0, x1] = domain("x");
  let [y0, y1] = domain("y");
  const [floorX, floorY] = [x0 >= 0, y0 >= 0];
  if (identity) {
    x0 = y0 = Math.min(x0, y0);
    x1 = y1 = Math.max(x1, y1);
  }
  const padded = (low, high, share) => {
    const pad = (high - low) * share || Math.abs(high) * 0.1 || 1;
    return [low - pad, high + pad];
  };
  [x0, x1] = padded(x0, x1, compact ? 0.09 : 0.065);
  [y0, y1] = padded(y0, y1, compact ? 0.07 : 0.08);
  const X = linear(x0, x1, box.x, box.x + box.w);
  const Y = linear(y0, y1, box.y + box.h, box.y);

  const axis = (low, high, count, isWhole, atLeastZero) => {
    const { values, step } = swarmTicks(low, high, count);
    return { step, values: values.filter((tick) => (!isWhole || Number.isInteger(tick)) && (!atLeastZero || tick >= 0)) };
  };
  const inX = (pixel, edge) => pixel >= box.x + edge && pixel <= box.x + box.w - edge;
  const inY = (pixel, edge) => pixel >= box.y + edge && pixel <= box.y + box.h - edge;
  const xAxis = axis(x0, x1, compact ? 5 : 8, whole.x, floorX);
  const yAxis = axis(y0, y1, compact ? 6 : 7, whole.y, floorY);
  const xTicks = xAxis.values.map((value) => ({ value, at: X(value) })).filter((tick) => inX(tick.at, 4));
  const yTicks = yAxis.values.map((value) => ({ value, at: Y(value) })).filter((tick) => inY(tick.at, 4));

  // Of the players at the minimum, like every percentile here: the open dots are not in it.
  const counted = points.some((point) => !point.open) ? points.filter((point) => !point.open) : points;
  const medians = identity ? null : { x: X(median(counted.map((point) => point.x))), y: Y(median(counted.map((point) => point.y))) };
  const diagonal = identity ? (() => {
    const [from, to] = [Math.max(x0, y0), Math.min(x1, y1)];
    return { x1: X(from), y1: Y(from), x2: X(to), y2: Y(to) };
  })() : null;

  // Marks: bigger for more of the chart's third stat, smaller where more of them share the plot.
  const sizes = points.map((point) => point.size).filter((value) => value !== null && value !== undefined);
  const [s0, s1] = [Math.min(...sizes), Math.max(...sizes)];
  const crowd = Math.max(0.74, Math.min(1.25, Math.sqrt((55 * box.w * box.h) / (points.length * 780 * 620))));
  const count = points.filter((point) => highlighted.has(point.id)).length;
  const faceScale = Math.max(0.78, Math.min(1, Math.sqrt(12 / Math.max(1, count))));
  const radius = (point, big) => {
    const share = sizes.length && point.size !== null && point.size !== undefined ? Math.sqrt((point.size - s0) / (s1 - s0 || 1)) : null;
    if (big) return (compact ? (share === null ? 12.5 : 10.5 + 4.5 * share) : share === null ? 19 : 15 + 8 * share) * faceScale;
    if (heads) return (compact ? (share === null ? 9 : 7 + 4.5 * share) : share === null ? 14 : 10 + 8.5 * share) * Math.min(1.1, crowd);
    const dot = (compact ? (share === null ? 4.4 : 3.2 + 3.2 * share) : share === null ? 6.6 : 4.4 + 5.6 * share) * Math.min(1.15, Math.max(0.85, crowd));
    // An unfilled dot's dashes run together when it is any smaller.
    return point.open ? Math.max(compact ? 3.6 : 5, dot) : dot;
  };

  // Exact ties share the point out between them.
  const groups = new Map();
  for (const point of points) {
    const key = `${point.x}|${point.y}`;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(point);
  }
  const nodes = [];
  const hubs = [];
  for (const group of groups.values()) {
    const [hx, hy] = [X(group[0].x), Y(group[0].y)];
    const drawn = group.map((point) => ({ point, big: highlighted.has(point.id), r: radius(point, highlighted.has(point.id)) }));
    const tied = drawn.filter((node) => !node.big);
    const step = Math.max(0, ...tied.map((node) => node.r)) * (heads ? 1.5 : 1.95);
    const spots = tied.length > 1 || tied.length < drawn.length ? tieSpots(tied.length, step, tied.length < drawn.length) : [[0, 0]];
    for (const node of drawn) {
      const [dx, dy] = node.big ? [0, 0] : spots[tied.indexOf(node)];
      const inside = (value, from, span) => Math.max(from + node.r + 2, Math.min(from + span - node.r - 2, value));
      nodes.push({ ...node, x0: hx, y0: hy, cx: dx ? inside(hx + dx, box.x, box.w) : hx, cy: dy ? inside(hy + dy, box.y, box.h) : hy });
    }
    if (tied.length > 1 && tied.length < 6) hubs.push({ x: hx, y: hy });
  }
  nodes.sort((a, b) => a.big - b.big || b.point.rank - a.point.rank);
  const faces = nodes.filter((node) => node.big);
  spreadFaces(faces, box);
  const tethers = faces.filter((face) => Math.hypot(face.cx - face.x0, face.cy - face.y0) > 4)
    .map((face) => ({ point: face.point, x1: face.cx, y1: face.cy, x2: face.x0, y2: face.y0 }));

  const captions = placeCaptions({ corners, box, nodes, medians, diagonal, compact });
  const cornerRects = captions.map((caption) => caption.rect);

  const labels = placeNames({ faces, nodes, box, size: { h: compact ? 24 : 29 }, corners: cornerRects, labelWidth });
  const marks = placeMarks({
    box, nodes, labels, corners: cornerRects, size: compact ? { w: 98, h: 14, inset: 8 } : { w: 136, h: 18, inset: 12 },
  });

  return {
    box, x: { ...xAxis, ticks: xTicks }, y: { ...yAxis, ticks: yTicks },
    medians, diagonal, nodes, hubs, tethers, captions, labels, watermarks: marks,
  };
}

/**
 * The players furthest from everyone else: from the medians, in each stat's own spread, or
 * from the diagonal where both axes are the same number.
 */
export function outliers(points, identity, count) {
  if (!points.length) return [];
  const spread = (key) => {
    const values = points.map((point) => point[key]);
    const middle = median(values);
    return { middle, span: Math.max(...values) - Math.min(...values) || 1 };
  };
  const [sx, sy] = [spread("x"), spread("y")];
  const distance = (point) => (identity
    ? Math.abs(point.y - point.x)
    : Math.hypot((point.x - sx.middle) / sx.span, (point.y - sy.middle) / sy.span));
  return [...points].sort((a, b) => distance(b) - distance(a)).slice(0, count);
}
