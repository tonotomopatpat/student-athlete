import { useEffect, useRef, useState } from "react";
import { LOAD_LABEL, LOAD_PARTS, formatHours, totalHours, type LoadPart, type WeekLoad } from "../lib/weekLoad";
import { formatDay } from "../lib/time";

/** Fill per part; values live in index.css (light and dark steps, checked with the palette validator). */
const FILL: Record<LoadPart, string> = {
  study: "var(--color-viz-study)",
  class: "var(--color-viz-class)",
  training: "var(--color-viz-training)",
  games: "var(--color-viz-games)",
  other: "var(--color-viz-other)",
};

const HEIGHT = 220;
const PAD = { top: 12, right: 8, bottom: 28, left: 36 };
const BAR = 24;
const GAP = 2;
const RADIUS = 4;

/** A clean axis top and step: 0, 5, 10, ... (or 0, 10, 20 ... for busy weeks). */
function scaleFor(max: number): { top: number; step: number } {
  const step = max <= 10 ? 2 : max <= 25 ? 5 : max <= 50 ? 10 : 20;
  return { top: Math.max(step * 2, Math.ceil(max / step) * step), step };
}

/** Rectangle with the top corners rounded (the data end), square at the baseline. */
function topRounded(x: number, y: number, width: number, height: number): string {
  const r = Math.min(RADIUS, height, width / 2);
  return `M${x},${y + height}V${y + r}Q${x},${y} ${x + r},${y}H${x + width - r}Q${x + width},${y} ${x + width},${y + r}V${y + height}Z`;
}

const weekName = (load: WeekLoad, last: boolean) => (last ? "This week" : formatDay(load.start, "short").replace(/^\w+, /, ""));

function breakdown(load: WeekLoad, parts: readonly LoadPart[]): string {
  const shown = parts.filter((part) => load.hours[part] > 0);
  return shown.length === 0 ? "nothing" : shown.map((part) => `${formatHours(load.hours[part])} ${LOAD_LABEL[part].toLowerCase()}`).join(", ");
}

/** The element's real width, so chart text stays at its true size instead of scaling with the SVG. */
function useWidth<T extends HTMLElement>(fallback: number) {
  const ref = useRef<T>(null);
  const [width, setWidth] = useState(fallback);
  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => setWidth(Math.max(280, Math.round(entry.contentRect.width))));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  return [ref, width] as const;
}

export function WeekLoadChart({ loads }: { loads: WeekLoad[] }) {
  const [plotRef, WIDTH] = useWidth<HTMLDivElement>(640);
  const [shown, setShown] = useState<LoadPart[]>([...LOAD_PARTS]);
  const [hovered, setHovered] = useState<number | null>(null);
  const [asTable, setAsTable] = useState(false);
  const [info, setInfo] = useState(false);

  const parts = LOAD_PARTS.filter((part) => shown.includes(part));
  const { top, step } = scaleFor(Math.max(0, ...loads.map((load) => totalHours(load, parts))));
  const plotHeight = HEIGHT - PAD.top - PAD.bottom;
  const band = (WIDTH - PAD.left - PAD.right) / loads.length;
  const y = (hours: number) => PAD.top + plotHeight - (hours / top) * plotHeight;
  const ticks = Array.from({ length: top / step + 1 }, (_, i) => i * step);
  const thisWeek = loads[loads.length - 1];
  const toggle = (part: LoadPart) => setShown((current) => (current.includes(part) ? current.filter((p) => p !== part) : [...current, part]));
  const chip = "inline-flex min-h-9 items-center gap-2 rounded-full px-3 text-sm font-medium";

  return (
    <section aria-labelledby="load-heading" className="rounded-xl bg-surface p-4 md:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="load-heading" className="text-lg font-bold [font-stretch:100%]">
          Week load, last 8 weeks
        </h2>
        <div className="flex gap-2">
          <button
            type="button"
            aria-expanded={info}
            aria-controls="load-info"
            onClick={() => setInfo(!info)}
            className={`${chip} bg-muted`}
          >
            <span aria-hidden className="flex h-5 w-5 items-center justify-center rounded-full border border-ink-soft text-xs">
              i
            </span>
            What counts
          </button>
          <button type="button" aria-pressed={asTable} onClick={() => setAsTable(!asTable)} className={`${chip} bg-muted`}>
            {asTable ? "Show as chart" : "Show as table"}
          </button>
        </div>
      </div>

      {info && (
        <div id="load-info" className="mt-3 space-y-1 rounded-lg bg-muted p-3 text-sm">
          <p>Hours per week, Sunday to Saturday. Each item counts on the day it starts.</p>
          <p>
            <span className="font-semibold">Class, training, games, other:</span> from your plan, not attendance. The app doesn't know if a practice
            was cancelled. Editing or deleting a weekly commitment changes past weeks too.
          </p>
          <p>
            <span className="font-semibold">Study done:</span> activities you finished, at their planned length. Skipped and planned ones don't count.
          </p>
        </div>
      )}

      <div role="group" aria-label="Parts shown" className="mt-3 flex flex-wrap items-center gap-2">
        {LOAD_PARTS.map((part) => {
          const on = shown.includes(part);
          return (
            <button
              key={part}
              type="button"
              aria-pressed={on}
              onClick={() => toggle(part)}
              className={`${chip} ${on ? "bg-muted text-ink" : "text-ink-soft line-through"}`}
            >
              <span aria-hidden className="h-3 w-3 rounded-sm" style={{ backgroundColor: on ? FILL[part] : "transparent", outline: on ? undefined : `1.5px solid ${FILL[part]}` }} />
              {LOAD_LABEL[part]}
            </button>
          );
        })}
        <span className="mx-1 h-5 w-px bg-line" aria-hidden />
        <button type="button" onClick={() => setShown([...LOAD_PARTS])} className={`${chip} text-accent`}>
          All
        </button>
        <button type="button" onClick={() => setShown([])} className={`${chip} text-accent`}>
          None
        </button>
      </div>

      {asTable ? (
        <div className="mt-4 overflow-x-auto">
          <table className="num w-full min-w-[32rem] text-sm">
            <caption className="sr-only">Hours per week</caption>
            <thead>
              <tr className="text-left text-ink-soft">
                <th scope="col" className="py-2 pr-3 font-medium">
                  Week of
                </th>
                {parts.map((part) => (
                  <th key={part} scope="col" className="py-2 pr-3 text-right font-medium">
                    {LOAD_LABEL[part]}
                  </th>
                ))}
                <th scope="col" className="py-2 text-right font-medium">
                  Total
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {loads.map((load, i) => (
                <tr key={load.start.getTime()}>
                  <th scope="row" className="py-2 pr-3 text-left font-semibold">
                    {weekName(load, i === loads.length - 1)}
                  </th>
                  {parts.map((part) => (
                    <td key={part} className="py-2 pr-3 text-right">
                      {formatHours(load.hours[part])}
                    </td>
                  ))}
                  <td className="py-2 text-right font-semibold">{formatHours(totalHours(load, parts))}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div ref={plotRef} className="relative mt-4">
          <svg
            viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
            width={WIDTH}
            height={HEIGHT}
            className="block max-w-full"
            role="img"
            aria-label={`Hours per week for the last 8 weeks. This week: ${breakdown(thisWeek, parts)}.`}
          >
            {ticks.map((tick) => (
              <g key={tick}>
                <line x1={PAD.left} x2={WIDTH - PAD.right} y1={y(tick)} y2={y(tick)} stroke="var(--color-line)" strokeWidth={1} />
                <text x={PAD.left - 8} y={y(tick)} dy="0.32em" textAnchor="end" className="num fill-ink-soft text-[11px]">
                  {tick} h
                </text>
              </g>
            ))}
            {loads.map((load, i) => {
              const x = PAD.left + band * i + (band - BAR) / 2;
              const visible = parts.filter((part) => load.hours[part] > 0);
              let base = 0;
              return (
                <g key={load.start.getTime()}>
                  {visible.map((part, j) => {
                    const from = y(base);
                    base += load.hours[part];
                    const to = y(base);
                    // 2px surface gap under every segment except the bottom one.
                    const height = Math.max(0, from - to - (j > 0 ? GAP : 0));
                    return j === visible.length - 1 ? (
                      <path key={part} d={topRounded(x, to, BAR, height)} fill={FILL[part]} />
                    ) : (
                      <rect key={part} x={x} y={to} width={BAR} height={height} fill={FILL[part]} />
                    );
                  })}
                  <text
                    x={x + BAR / 2}
                    y={HEIGHT - 8}
                    textAnchor="middle"
                    className={`text-[11px] ${i === loads.length - 1 ? "fill-ink font-semibold" : "fill-ink-soft"}`}
                  >
                    {weekName(load, i === loads.length - 1)}
                  </text>
                  {/* Hit target wider and taller than the bar, so the tooltip is easy to reach. */}
                  <rect
                    x={PAD.left + band * i}
                    y={PAD.top}
                    width={band}
                    height={plotHeight}
                    fill="transparent"
                    onPointerEnter={() => setHovered(i)}
                    onPointerLeave={() => setHovered(null)}
                  />
                </g>
              );
            })}
          </svg>
          {hovered !== null && (
            <div
              role="status"
              className="pointer-events-none absolute top-0 z-10 w-48 rounded-lg bg-muted p-3 text-sm shadow-lg"
              style={
                // Beside the bar, never on it: right of it in the left half, left of it in the right half.
                hovered < loads.length / 2
                  ? { left: PAD.left + band * hovered + (band + BAR) / 2 + 8 }
                  : { left: `calc(${PAD.left + band * hovered + (band - BAR) / 2 - 8}px - 12rem)` }
              }
            >
              <p className="font-semibold">{hovered === loads.length - 1 ? "This week" : `Week of ${weekName(loads[hovered], false)}`}</p>
              <ul className="mt-1 space-y-0.5">
                {[...parts].reverse().map((part) => (
                  <li key={part} className="num flex items-center justify-between gap-3">
                    <span className="flex items-center gap-2 text-ink-soft">
                      <span aria-hidden className="h-0.5 w-3 rounded-full" style={{ backgroundColor: FILL[part] }} />
                      {LOAD_LABEL[part]}
                    </span>
                    <span className="font-semibold">{formatHours(loads[hovered].hours[part])}</span>
                  </li>
                ))}
                <li className="num flex justify-between gap-3 border-t border-line pt-1">
                  <span className="text-ink-soft">Total</span>
                  <span className="font-semibold">{formatHours(totalHours(loads[hovered], parts))}</span>
                </li>
              </ul>
            </div>
          )}
        </div>
      )}

      <p className="num mt-3 text-sm">
        <span className="font-semibold">This week:</span> {breakdown(thisWeek, parts)}.
      </p>
    </section>
  );
}
