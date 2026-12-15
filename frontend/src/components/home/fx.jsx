// The home page's motion pieces (December 2026). Each is a small copy of a component from
// a library on the shadcn/ui base, written against `motion` (the library those are built on):
//
//   NumberTicker   Magic UI's number ticker: counts up to a value when it scrolls in.
//   BorderBeam     Magic UI's border beam: a light that runs around a card's edge.
//   ProgressRing   Tremor's progress circle, drawn in with motion.
//   Tracker        Tremor's tracker: a row of blocks, one per period, with a tooltip.
//   HoverTip       the tooltip those use, portalled to the body like every popover here.
//
// Everything respects "reduce motion": the numbers and rings land at once instead.
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { motion, useInView, useMotionValue, useReducedMotion, useSpring } from "motion/react";

/** Magic UI's NumberTicker. Counts from `from` to `value` once it is on screen, and from
 *  the old value to the new one whenever `value` changes (a scoring switch). */
export function NumberTicker({ value, decimals = 0, from = 0, delay = 0, className = "" }) {
  const ref = useRef(null);
  const reduce = useReducedMotion();
  const motionValue = useMotionValue(reduce ? value : from);
  const spring = useSpring(motionValue, { damping: 40, stiffness: 120 });
  const inView = useInView(ref, { once: true, margin: "0px" });
  const format = (number) =>
    Number(number).toLocaleString("en-US", { minimumFractionDigits: decimals, maximumFractionDigits: decimals });

  useEffect(() => {
    if (value == null || Number.isNaN(Number(value))) return undefined;
    if (reduce) {
      if (ref.current) ref.current.textContent = format(value);
      return undefined;
    }
    if (!inView) return undefined;
    const timer = setTimeout(() => motionValue.set(Number(value)), delay * 1000);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, inView, reduce]);

  useEffect(
    () => spring.on("change", (latest) => {
      if (ref.current) ref.current.textContent = format(latest);
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [spring, decimals],
  );

  return <span ref={ref} className={`stat-num tabular-nums ${className}`}>{format(reduce ? value : from)}</span>;
}

/** Magic UI's BorderBeam: a short gradient that travels around the parent's border. The
 *  parent needs `position: relative` and a border radius to follow. */
export function BorderBeam({ size = 90, duration = 7, from = "var(--accent)", to = "color-mix(in srgb, var(--accent) 30%, transparent)", width = 1.5 }) {
  const reduce = useReducedMotion();
  if (reduce) return null;
  // The outer box clips the travelling beam, so it never widens the page as it rounds a corner.
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]">
    <div
      className="pointer-events-none absolute inset-0 rounded-[inherit] border-transparent [mask-clip:padding-box,border-box] [mask-composite:intersect] [mask-image:linear-gradient(transparent,transparent),linear-gradient(#000,#000)]"
      style={{ borderWidth: width, borderStyle: "solid" }}
    >
      <motion.div
        className="absolute aspect-square"
        style={{
          width: size,
          offsetPath: `rect(0 auto auto 0 round ${size}px)`,
          background: `linear-gradient(to left, ${from}, ${to}, transparent)`,
        }}
        initial={{ offsetDistance: "0%" }}
        animate={{ offsetDistance: "100%" }}
        transition={{ repeat: Infinity, ease: "linear", duration }}
      />
    </div>
    </div>
  );
}

/** Tremor's ProgressCircle, drawn in on view. `value` is 0 to 1. */
export function ProgressRing({ value, size = 40, stroke = 4, color = "var(--accent)", track = "var(--surface-2)", delay = 0, children }) {
  const reduce = useReducedMotion();
  const radius = (size - stroke) / 2;
  const share = Math.max(0, Math.min(1, value ?? 0));
  return (
    <span className="relative inline-grid shrink-0 place-items-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="absolute inset-0 -rotate-90" aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke={track} strokeWidth={stroke} />
        <motion.circle
          cx={size / 2} cy={size / 2} r={radius} fill="none" stroke={color} strokeWidth={stroke} strokeLinecap="round"
          initial={{ pathLength: reduce ? share : 0 }}
          whileInView={{ pathLength: share }}
          viewport={{ once: true }}
          transition={{ duration: reduce ? 0 : 0.9, delay, ease: [0.3, 0.9, 0.4, 1] }}
        />
      </svg>
      <span className="relative">{children}</span>
    </span>
  );
}

/** A small tooltip card above an element, portalled so no card clips it. */
export function HoverTip({ anchor, children }) {
  const [box, setBox] = useState(null);
  useEffect(() => {
    if (!anchor) return setBox(null);
    const rect = anchor.getBoundingClientRect();
    setBox({ left: rect.left + rect.width / 2, top: rect.top - 8 });
    return undefined;
  }, [anchor]);
  if (!anchor || !box) return null;
  return createPortal(
    <div role="tooltip"
      className="pointer-events-none fixed z-50 -translate-x-1/2 -translate-y-full whitespace-nowrap rounded-lg border border-line px-2.5 py-1.5 text-[12px] shadow-xl"
      style={{ left: box.left, top: box.top, background: "var(--surface-solid)" }}>
      {children}
    </div>,
    document.body,
  );
}

/**
 * Tremor's Tracker: one block per item, rounded at the ends, each with its own tooltip.
 * `items` are { key, color, style?, label?, tip }.
 */
export function Tracker({ items, height = 26, gap = 2, className = "" }) {
  const [hover, setHover] = useState(null);
  return (
    <div className={`flex w-full ${className}`} style={{ gap, height }} onMouseLeave={() => setHover(null)}>
      {items.map((item, index) => (
        <motion.span
          key={item.key}
          className="stat-num grid min-w-0 flex-1 place-items-center rounded-[2px] text-[10.5px] font-semibold first:rounded-l-[5px] last:rounded-r-[5px]"
          style={{ background: item.color, color: item.ink, ...item.style }}
          initial={{ opacity: 0, scaleY: 0.4 }}
          whileInView={{ opacity: 1, scaleY: 1 }}
          viewport={{ once: true }}
          transition={{ duration: 0.25, delay: index * 0.025 }}
          onMouseEnter={(event) => setHover({ anchor: event.currentTarget, tip: item.tip })}
        >
          {item.label}
        </motion.span>
      ))}
      <HoverTip anchor={hover?.anchor}>{hover?.tip}</HoverTip>
    </div>
  );
}
