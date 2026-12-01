// The player swarm: every player at a position as a dot at the height of his number, on
// the percentile gradient, with a few drawn as a headshot and a name.
//
// The geometry is utils/swarm.js, shared with the tweet deck. Like every Explore chart it
// must render with no providers (utils/exportImage.js mounts it offscreen), so everything
// it draws arrives as props, and every colour is a CSS variable or the team's own.
//
// The two watermarks are part of the chart, not of the export: a screenshot of the page
// carries them too. There is no option to leave them out.
import { useMemo } from "react";
import { MARK_ASPECT, MARK_PATHS } from "../Brand";
import { SITE_URL } from "../../constants/brand";
import { useThemeName } from "../../hooks/useThemeName";
import { lastName } from "../../utils/explore";
import { ordinal } from "../../utils/format";
import { percentileColor, percentileInk } from "../../utils/percentileScale";
import { swarmLayout, swarmNames, teamPaint, tickLabel, washStrength } from "../../utils/swarm";
import { hoverProps } from "./ChartTooltip";
import { ClipDef, SvgHeadshot, useClipId } from "./SvgHeadshot";

const HALO = { paintOrder: "stroke", stroke: "var(--surface-solid)", strokeWidth: 3.5, strokeLinejoin: "round" };
// Rough advance widths, for keeping a watermark off a name: exact would need the DOM.
const NAME_EM = 0.6;

function Watermark({ place, compact }) {
  const height = compact ? 12 : 17;
  const markWidth = height * MARK_ASPECT;
  return (
    <g transform={`translate(${place.x.toFixed(1)},${place.y.toFixed(1)})`} opacity="0.6" pointerEvents="none">
      <g transform={`scale(${(height / 620.36).toFixed(5)})`}>
        <path d={MARK_PATHS.ink} fillRule="evenodd" style={{ fill: "var(--fg)" }} />
        <path d={MARK_PATHS.accent} fillRule="evenodd" style={{ fill: "var(--accent)" }} />
      </g>
      <text x={markWidth + (compact ? 5 : 7)} y={height * 0.78} style={{ fontSize: compact ? 9.5 : 12.5, fontWeight: 600, fill: "var(--fg)" }}>
        {SITE_URL}
      </text>
    </g>
  );
}

/**
 * @param points  [{ id, name, team, color, color2, headshot_url, value, percentile, open }]
 *   `open` is a player below his position's minimum, whose percentile is as if qualified:
 *   drawn unfilled with a dashed ring, as everywhere else (utils/qualifiers.js)
 * @param format  a value as printed beside a name
 * @param axisFormat  "pct", or anything else for a plain number
 * @param highlighted  ids drawn as a headshot with a name
 * @param tip, tipFor, onPick  hover card and click; left out of an export
 */
export function SwarmChart({
  points, width, height, format, axisFormat, higherIsBetter = true, heads = false, highlighted = [],
  compact = false, capWidth, label, tip, tipFor, onPick, className = "",
}) {
  const dark = useThemeName() !== "light";
  const clipId = useClipId();
  const lit = useMemo(() => new Set(highlighted), [highlighted]);
  const names = useMemo(() => swarmNames(points.filter((point) => lit.has(point.id)), lastName), [points, lit]);
  const detail = (point) => `${format(point.value)} · ${point.percentile === null || point.percentile === undefined ? "—" : ordinal(Math.round(point.percentile))}`;

  const layout = useMemo(() => {
    if (!points.length || !width) return null;
    return swarmLayout({
      points, width, height, heads, highlighted: lit, higherIsBetter, compact, capWidth,
      labelWidth: (point, small, oneLine) => {
        const name = (names[point.id] ?? "").length * (small ? 11.5 : 13) * NAME_EM;
        const value = detail(point).length * (small ? 9.5 : 10.5) * NAME_EM;
        return oneLine ? name + value + 8 : Math.max(name, value);
      },
    });
    // `detail` and `names` follow points and format, which are already here.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [points, width, height, heads, lit, higherIsBetter, compact, capWidth, names]);

  if (!layout) return null;
  const { box, ticks, tickStep, marks, median, stops, nodes, labels, watermarks } = layout;
  const paint = (point) => teamPaint(point.color, point.color2, dark);
  const interactive = (point) => (tip
    ? {
      ...hoverProps(tip, () => tipFor(point)),
      onClick: () => { tip.hide(); onPick?.(point); },
      style: { cursor: onPick ? "pointer" : undefined },
    }
    : {});
  const size = compact
    ? { tick: 9.5, mark: 9.5, name: 11.5, value: 9.5 }
    : { tick: 10.5, mark: 10.5, name: 13, value: 10.5 };

  const drawHead = (node, ringWidth) => {
    const { head } = paint(node.point);
    return (
      <SvgHeadshot url={node.point.headshot_url} name={node.point.name} r={node.r} clipId={clipId}
        ring={head} ringWidth={ringWidth} ringDash={node.point.open ? "3 2.4" : undefined} />
    );
  };

  return (
    <svg className={`chart ${className}`} viewBox={`0 0 ${width} ${height}`} role="img" aria-label={label}
      style={{ display: "block", width: "100%", height: "auto" }}>
      <defs>
        <ClipDef id={clipId} />
        <linearGradient id={`${clipId}-wash`} x1="0" y1="0" x2="0" y2="1">
          {stops.map((stop) => (
            <stop key={stop.offset} offset={stop.offset.toFixed(4)}
              style={{ stopColor: `color-mix(in srgb, ${percentileColor(stop.percentile)} ${washStrength(stop.percentile, dark)}%, transparent)` }} />
          ))}
        </linearGradient>
      </defs>

      <rect x={box.x} y={box.y} width={box.w} height={box.h} rx="14" style={{ fill: "var(--surface-solid)" }} />
      <rect x={box.x} y={box.y} width={box.w} height={box.h} rx="14" fill={`url(#${clipId}-wash)`} />

      {ticks.map((tick) => (
        <g key={tick.value}>
          <line x1={box.x} x2={box.x + box.w} y1={tick.y} y2={tick.y} style={{ stroke: "var(--fg)", strokeOpacity: 0.06 }} />
          <text x={box.x - 8} y={tick.y + 3.5} textAnchor="end" className="mono" style={{ fontSize: size.tick, fontWeight: 700, fill: "var(--muted)" }}>
            {tickLabel(tick.value, tickStep, axisFormat)}
          </text>
        </g>
      ))}
      {marks.map((mark) => (
        <g key={mark.percentile}>
          <line x1={box.x + box.w - 7} x2={box.x + box.w + 4} y1={mark.y} y2={mark.y}
            style={{ stroke: percentileInk(mark.percentile), strokeWidth: 2 }} />
          <text x={box.x + box.w + 8} y={mark.y + 4} className="mono"
            style={{ fontSize: size.mark, fontWeight: 700, fill: percentileInk(mark.percentile) }}>
            {mark.percentile === 50 ? "MED" : ordinal(mark.percentile)}
          </text>
        </g>
      ))}
      {median && (
        <line x1={box.x + 8} x2={box.x + box.w - 8} y1={median.y} y2={median.y}
          style={{ stroke: "var(--plot-rule)", strokeWidth: 1, strokeDasharray: "4 5" }} />
      )}

      <Watermark place={watermarks.top} compact={compact} />
      <Watermark place={watermarks.bottom} compact={compact} />

      {nodes.filter((node) => !node.big).map((node) => {
        const { point } = node;
        const team = paint(point);
        return (
          <g key={point.id} transform={`translate(${node.cx.toFixed(1)},${node.cy.toFixed(1)})`} {...interactive(point)}>
            {heads ? drawHead(node, 1.6) : point.open ? (
              <circle r={node.r - 0.8} style={{ fill: "var(--surface-solid)", fillOpacity: 0.35, stroke: team.open, strokeWidth: 1.6, strokeDasharray: "2.4 2" }} />
            ) : (
              <circle r={node.r} style={{ fill: team.fill, stroke: team.ring, strokeWidth: 1.6 }} />
            )}
          </g>
        );
      })}

      {labels.filter((entry) => entry.line).map((entry) => (
        <path key={entry.point.id} d={entry.line} fill="none" pointerEvents="none"
          style={{ stroke: "var(--fg)", strokeOpacity: 0.45, strokeWidth: 1 }} />
      ))}
      {nodes.filter((node) => node.big).map((node) => (
        <g key={node.point.id} transform={`translate(${node.cx.toFixed(1)},${node.cy.toFixed(1)})`} {...interactive(node.point)}>
          {drawHead(node, compact ? 2 : 2.6)}
        </g>
      ))}
      {labels.map((entry) => {
        const ink = percentileInk(entry.point.percentile) ?? "var(--muted)";
        const name = names[entry.point.id];
        if (entry.oneLine) {
          const small = Math.max(7.5, Math.min(size.name - 1, entry.gap * 0.8));
          return (
            <text key={entry.point.id} x={entry.x} y={entry.y + small * 0.35} textAnchor={entry.anchor} pointerEvents="none"
              style={{ ...HALO, fontSize: small, fontWeight: 700, fill: "var(--fg)" }}>
              {name}
              <tspan dx="5" className="mono" style={{ fontSize: small * 0.88, fontWeight: 600, fill: ink }}>{detail(entry.point)}</tspan>
            </text>
          );
        }
        return (
          <g key={entry.point.id} pointerEvents="none">
            <text x={entry.x} y={entry.y - 1} textAnchor={entry.anchor}
              style={{ ...HALO, fontSize: size.name, fontWeight: 700, fill: "var(--fg)" }}>
              {name}
            </text>
            <text x={entry.x} y={entry.y + (compact ? 10.5 : 12.5)} textAnchor={entry.anchor} className="mono"
              style={{ ...HALO, fontSize: size.value, fontWeight: 600, fill: ink }}>
              {detail(entry.point)}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
