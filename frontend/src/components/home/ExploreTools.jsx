// "Explore the data": eight cards at the foot of the home page, one per tool, each with a
// small drawing of what the tool shows (December 2026, from Start Here in Nate's round 3
// mockups). The drawings are diagrams, not data: they say what kind of page it is.
import { Link } from "react-router-dom";
import { SectionHead } from "./HubParts";

const hexagon = (radius) =>
  [0, 1, 2, 3, 4, 5].map((index) => {
    const angle = -Math.PI / 2 + (index * Math.PI) / 3;
    return `${80 + Math.cos(angle) * radius},${46 + Math.sin(angle) * radius}`;
  }).join(" ");

const PREVIEWS = {
  leaderboards: () =>
    [0, 1, 2, 3, 4].map((index) => (
      <g key={index}>
        <rect x="10" y={12 + index * 14} width="10" height="8" rx="2" fill="var(--faint)" />
        <rect x="26" y={12 + index * 14} width={70 - index * 6} height="8" rx="2" fill="var(--muted)" opacity="0.5" />
        <rect x="118" y={12 + index * 14} width={28 - index * 3} height="8" rx="2" fill="var(--accent)" opacity={1 - index * 0.15} />
      </g>
    )),
  dashboard: () => {
    const shape = [0.95, 0.7, 0.85, 0.5, 0.75, 0.6].map((value, index) => {
      const angle = -Math.PI / 2 + (index * Math.PI) / 3;
      return `${80 + Math.cos(angle) * 34 * value},${46 + Math.sin(angle) * 34 * value}`;
    }).join(" ");
    return (
      <>
        <polygon points={hexagon(34)} fill="none" stroke="var(--faint)" />
        <polygon points={hexagon(20)} fill="none" stroke="var(--faint)" />
        <polygon points={shape} fill="var(--accent)" fillOpacity="0.25" stroke="var(--accent)" strokeWidth="2" />
      </>
    );
  },
  comparison: () =>
    [62, 40, 55, 30].map((first, index) => (
      <g key={index}>
        <rect x={80 - first} y={14 + index * 18} width={first} height="10" rx="3" fill="var(--accent)" />
        <rect x="82" y={14 + index * 18} width={[48, 52, 35, 44][index]} height="10" rx="3" fill="var(--muted)" opacity="0.55" />
      </g>
    )),
  teams: () => (
    <>
      <rect x="12" y="14" width="136" height="64" rx="6" fill="none" stroke="var(--faint)" />
      {[1, 2, 3, 4, 5, 6].map((index) => (
        <line key={index} x1={12 + index * 19.4} x2={12 + index * 19.4} y1="14" y2="78" stroke="var(--faint)" strokeDasharray="2 3" />
      ))}
      <rect x="30" y="30" width="60" height="8" rx="4" fill="var(--accent)" />
      <rect x="30" y="44" width="92" height="8" rx="4" fill="var(--accent)" opacity="0.6" />
      <rect x="30" y="58" width="40" height="8" rx="4" fill="var(--muted)" opacity="0.5" />
    </>
  ),
  scatter: () => (
    <>
      <line x1="14" y1="80" x2="150" y2="12" stroke="var(--faint)" strokeDasharray="3 3" />
      {Array.from({ length: 26 }, (_, index) => {
        const x = 18 + ((index * 37) % 128);
        const y = Math.max(14, Math.min(78, 78 - (x - 14) * 0.45 - ((index * 53) % 24) + 10));
        const lit = index % 7 === 0;
        return <circle key={index} cx={x} cy={y} r={lit ? 4 : 2.6} fill={lit ? "var(--accent)" : "var(--muted)"} opacity={lit ? 1 : 0.5} />;
      })}
    </>
  ),
  swarm: () =>
    [20, 46, 72].flatMap((y, lane) =>
      Array.from({ length: 16 }, (_, index) => {
        const lit = index === 15 - lane * 3;
        return (
          <circle key={`${lane}-${index}`} cx={16 + index * 8 + ((index * 7 + lane * 3) % 5)} cy={y + (((index * 13 + lane) % 3) - 1) * 6}
            r="2.6" fill={lit ? "var(--accent)" : "var(--muted)"} opacity={lit ? 1 : 0.45} />
        );
      }),
    ),
  network: () => {
    const nodes = [[30, 46], [118, 18], [132, 46], [118, 74], [86, 22], [86, 70]];
    return (
      <>
        {nodes.slice(1).map(([x, y], index) => (
          <line key={index} x1="30" y1="46" x2={x} y2={y} stroke="var(--accent)" strokeWidth={[5, 3.5, 2.5, 2, 1.5][index]} opacity="0.7" />
        ))}
        {nodes.map(([x, y], index) => (
          <circle key={index} cx={x} cy={y} r={index ? 6 : 9} fill={index ? "var(--surface)" : "var(--accent)"}
            stroke={index ? "var(--muted)" : "none"} strokeWidth="1.5" />
        ))}
      </>
    );
  },
  query: () => (
    <>
      <rect x="12" y="12" width="44" height="12" rx="6" fill="var(--accent)" opacity="0.25" />
      <rect x="60" y="12" width="52" height="12" rx="6" fill="var(--muted)" opacity="0.25" />
      {[8, 14, 22, 30, 38, 34, 26, 18, 12, 8, 5, 3].map((height, index) => {
        const lit = index >= 4 && index <= 7;
        return (
          <rect key={index} x={14 + index * 11} y={80 - height * 1.2} width="8" height={height * 1.2} rx="1.5"
            fill={lit ? "var(--accent)" : "var(--muted)"} opacity={lit ? 0.9 : 0.4} />
        );
      })}
    </>
  ),
};

const TOOLS = [
  { key: "leaderboards", title: "Leaderboards", sub: "Customizable leaderboards", to: "/leaderboards/fantasy" },
  { key: "dashboard", title: "Player Dashboard", sub: "In-depth player looks", to: "/players" },
  { key: "comparison", title: "Player Comparison", sub: "Compare up to five players", to: "/players/compare" },
  { key: "teams", title: "Team Pages", sub: "In-depth team looks", to: "/teams" },
  { key: "scatter", title: "Scatter", sub: "Visualize players using two stats", to: "/explore/scatter" },
  { key: "swarm", title: "Swarm", sub: "Visualize players using one stat", to: "/explore/swarm" },
  { key: "network", title: "Passing Network", sub: "Where each quarterback's targets go", to: "/explore/network" },
  { key: "query", title: "Query Builder", sub: "Look up games and seasons by any stat", to: "/explore/query" },
];

export function ExploreTools() {
  return (
    <section>
      <SectionHead title="Explore the data" />
      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        {TOOLS.map((tool) => (
          <Link key={tool.key} to={tool.to} className="glass-card home-lift block overflow-hidden">
            <div className="grid h-[92px] place-items-center border-b border-edge bg-[linear-gradient(180deg,var(--surface-2),color-mix(in_srgb,var(--surface-2)_40%,var(--surface)))] sm:h-[108px]">
              <svg viewBox="0 0 160 92" preserveAspectRatio="xMidYMid meet" className="h-[92%] w-[78%]" aria-hidden="true">
                {PREVIEWS[tool.key]()}
              </svg>
            </div>
            <div className="px-3.5 pb-3.5 pt-3">
              <b className="block text-[14.5px] font-semibold leading-snug text-fg">{tool.title}</b>
              <span className="block text-[12.5px] leading-snug text-muted">{tool.sub}</span>
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}
