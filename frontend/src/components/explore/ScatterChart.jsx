// The Scatter page's chart: every player at a position as a dot at his two numbers, with a
// few drawn as a headshot, a name and their numbers. The plot is plain: a dot's place
// already says how good it is at both, so the swarm's percentile gradient would say it twice
// (dropped in December 2026).
//
// The geometry is utils/scatter.js, and everything the swarm settled (the team paint, the
// percentile colours, the watermarks) is the swarm's. Like every Explore chart it must
// render with no providers (utils/exportImage.js mounts it offscreen), so everything it
// draws arrives as props.
//
// ScatterPlot.jsx is a different chart: the player page's and Player Comparison's, where
// one or a few named players sit in front of the league.
import { useMemo } from "react";
import { useThemeName } from "../../hooks/useThemeName";
import { lastName } from "../../utils/explore";
import { percentileInk } from "../../utils/percentileScale";
import { scatterLayout } from "../../utils/scatter";
import { swarmNames, teamPaint, tickLabel } from "../../utils/swarm";
import { hoverProps } from "./ChartTooltip";
import { ChartWatermark } from "./ChartWatermark";
import { ClipDef, SvgHeadshot, useClipId } from "./SvgHeadshot";

const HALO = { paintOrder: "stroke", stroke: "var(--surface-solid)", strokeWidth: 3.5, strokeLinejoin: "round" };
// Rough advance widths, for placing names: exact would need the DOM.
const NAME_EM = 0.6;

/**
 * @param points  [{ id, name, team, color, color2, headshot_url, x, y, size, rank,
 *   percentiles: { x, y }, open }]. `open` is a player below his position's minimum, drawn
 *   unfilled with a dashed ring, as everywhere else (utils/qualifiers.js)
 * @param xStat, yStat  { label, format, axisFormat, whole }: the axis title, a value as
 *   printed beside a name, "pct" or anything else for the axis, and whether it is a count
 * @param identity  one domain for both axes and a diagonal, for expected against actual
 * @param corners  what each corner of the chart means
 * @param highlighted  ids drawn as a headshot with a name
 * @param tip, tipFor, onPick  hover card and click; left out of an export
 */
export function ScatterChart({
  points, width, height, xStat, yStat, identity = false, corners, heads = false, highlighted = [],
  compact = false, label, tip, tipFor, onPick,
}) {
  const dark = useThemeName() !== "light";
  const clipId = useClipId();
  const lit = useMemo(() => new Set(highlighted), [highlighted]);
  const names = useMemo(() => swarmNames(points.filter((point) => lit.has(point.id)), lastName), [points, lit]);
  const size = compact
    ? { tick: 9.5, mark: 9, name: 11.5, value: 9.5, title: 10.5 }
    : { tick: 10.5, mark: 10, name: 13, value: 10.5, title: 12 };
  const numbers = (point) => [xStat.format(point.x), yStat.format(point.y)];

  const layout = useMemo(() => {
    if (!points.length || !width) return null;
    return scatterLayout({
      points, width, height, heads, identity, corners, compact, highlighted: lit,
      whole: { x: xStat.whole, y: yStat.whole },
      labelWidth: (point) => Math.max(
        (names[point.id] ?? "").length * size.name * NAME_EM,
        (numbers(point).join("").length + 3) * size.value * NAME_EM,
      ) + 4,
    });
    // `size`, `numbers` and the stats' formats follow compact, points and the axis labels.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [points, width, height, heads, identity, corners, compact, lit, names, xStat.label, yStat.label]);

  if (!layout) return null;
  const { box, x, y, medians, diagonal, nodes, hubs, tethers, captions, labels, watermarks } = layout;
  const right = box.x + box.w;
  const bottom = box.y + box.h;
  const paint = (point) => teamPaint(point.color, point.color2, dark);
  const ink = (percentile) => percentileInk(percentile) ?? "var(--muted)";
  const interactive = (point) => (tip
    ? {
      ...hoverProps(tip, () => tipFor(point)),
      onClick: () => { tip.hide(); onPick?.(point); },
      style: { cursor: onPick ? "pointer" : undefined },
    }
    : {});
  const drawHead = (node, ringWidth) => (
    <SvgHeadshot url={node.point.headshot_url} name={node.point.name} r={node.r} clipId={clipId}
      ring={paint(node.point).head} ringWidth={ringWidth} ringDash={node.point.open ? "3 2.4" : undefined} />
  );

  return (
    <svg className="chart" viewBox={`0 0 ${width} ${height}`} role="img" aria-label={label}
      style={{ display: "block", width: "100%", height: "auto" }}>
      <defs>
        <ClipDef id={clipId} />
      </defs>

      <rect x={box.x} y={box.y} width={box.w} height={box.h} rx="14" style={{ fill: "var(--surface-solid)" }} />

      {x.ticks.map((tick) => (
        <g key={`x${tick.value}`}>
          <line x1={tick.at} x2={tick.at} y1={box.y} y2={bottom} style={{ stroke: "var(--fg)", strokeOpacity: 0.06 }} />
          <text x={tick.at} y={bottom + (compact ? 14 : 17)} textAnchor="middle" className="mono" style={{ fontSize: size.tick, fontWeight: 700, fill: "var(--muted)" }}>
            {tickLabel(tick.value, x.step, xStat.axisFormat)}
          </text>
        </g>
      ))}
      {y.ticks.map((tick) => (
        <g key={`y${tick.value}`}>
          <line x1={box.x} x2={right} y1={tick.at} y2={tick.at} style={{ stroke: "var(--fg)", strokeOpacity: 0.06 }} />
          <text x={box.x - 7} y={tick.at + 3.5} textAnchor="end" className="mono" style={{ fontSize: size.tick, fontWeight: 700, fill: "var(--muted)" }}>
            {tickLabel(tick.value, y.step, yStat.axisFormat)}
          </text>
        </g>
      ))}
      <text x={box.x + box.w / 2} y={height - (compact ? 8 : 9)} textAnchor="middle" style={{ fontSize: size.title, fontWeight: 600, fill: "var(--fg)" }}>
        {xStat.label} →
      </text>
      <text textAnchor="middle" transform={`translate(${compact ? 9 : 13} ${box.y + box.h / 2}) rotate(-90)`} style={{ fontSize: size.title, fontWeight: 600, fill: "var(--fg)" }}>
        {yStat.label} →
      </text>

      {medians && (
        <g>
          <line x1={medians.x} x2={medians.x} y1={box.y + 2} y2={bottom - 2} style={{ stroke: "var(--plot-rule)", strokeWidth: 1, strokeDasharray: "4 5" }} />
          <line x1={box.x + 2} x2={right - 2} y1={medians.y} y2={medians.y} style={{ stroke: "var(--plot-rule)", strokeWidth: 1, strokeDasharray: "4 5" }} />
          <text x={medians.x} y={box.y - 8} textAnchor="middle" className="mono" style={{ fontSize: size.mark, fontWeight: 700, fill: "var(--muted)" }}>MED</text>
          <text x={right + 7} y={medians.y + 3.5} className="mono" style={{ fontSize: size.mark, fontWeight: 700, fill: "var(--muted)" }}>MED</text>
        </g>
      )}
      {diagonal && (
        <line x1={diagonal.x1} x2={diagonal.x2} y1={diagonal.y1} y2={diagonal.y2} style={{ stroke: "var(--plot-rule)", strokeWidth: 1.2, strokeDasharray: "4 5" }} />
      )}
      {captions.map((caption) => (
        <text key={caption.key} textAnchor={caption.anchor} style={{ fontSize: caption.font, fontWeight: 600, fill: "var(--muted)" }}>
          {caption.lines.map((line, index) => (
            <tspan key={line} x={caption.x} y={caption.y + (index + 1) * (caption.font + 3) - 4}>{line}</tspan>
          ))}
        </text>
      ))}

      <ChartWatermark place={watermarks.top} compact={compact} />
      <ChartWatermark place={watermarks.bottom} compact={compact} />

      {hubs.map((hub) => <circle key={`${hub.x}|${hub.y}`} cx={hub.x} cy={hub.y} r={2} style={{ fill: "var(--plot-rule)" }} />)}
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

      {tethers.map((tether) => (
        <g key={tether.point.id} pointerEvents="none">
          <line x1={tether.x1} y1={tether.y1} x2={tether.x2} y2={tether.y2} style={{ stroke: "var(--fg)", strokeOpacity: 0.6, strokeWidth: 1.2 }} />
          <circle cx={tether.x2} cy={tether.y2} r={compact ? 2.2 : 2.8} style={{ fill: "var(--fg)" }} />
        </g>
      ))}
      {labels.filter((entry) => entry.line).map((entry) => (
        <line key={entry.point.id} {...entry.line} pointerEvents="none" style={{ stroke: "var(--fg)", strokeOpacity: 0.45, strokeWidth: 1 }} />
      ))}
      {nodes.filter((node) => node.big).map((node) => (
        <g key={node.point.id} transform={`translate(${node.cx.toFixed(1)},${node.cy.toFixed(1)})`} {...interactive(node.point)}>
          {drawHead(node, compact ? 2 : 2.6)}
        </g>
      ))}
      {labels.map((entry) => {
        const [xText, yText] = numbers(entry.point);
        return (
          <g key={entry.point.id} pointerEvents="none">
            <text x={entry.x} y={entry.y + size.name} textAnchor={entry.anchor} style={{ ...HALO, fontSize: size.name, fontWeight: 700, fill: "var(--fg)" }}>
              {names[entry.point.id]}
            </text>
            <text x={entry.x} y={entry.y + size.name + size.value + 2} textAnchor={entry.anchor} className="mono"
              style={{ ...HALO, fontSize: size.value, fontWeight: 600, fill: "var(--muted)" }}>
              <tspan style={{ fill: ink(entry.point.percentiles.x) }}>{xText}</tspan>
              {" · "}
              <tspan style={{ fill: ink(entry.point.percentiles.y) }}>{yText}</tspan>
            </text>
          </g>
        );
      })}
    </svg>
  );
}
