// The watermark drawn inside a chart (Swarm and Scatter): the mark and the site's address.
// Part of the chart rather than of the export, so a screenshot of the page carries it too,
// and there is no option to leave it out. Where it goes is the chart's geometry.
import { MARK_ASPECT, MARK_PATHS } from "../Brand";
import { SITE_URL } from "../../constants/brand";

export function ChartWatermark({ place, compact }) {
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
