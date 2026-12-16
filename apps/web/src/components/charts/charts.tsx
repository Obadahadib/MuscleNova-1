"use client";

import { useEffect, useId, useRef, useState } from "react";

export type ChartPoint = { label: string; value: number; detail?: string };

const INK = "#45546e"; // secondary text
const GRID = "#e7ecf3";
const SERIES = "#1f5bff"; // electric blue: the single series colour
const H = 210;
const PAD = { top: 16, right: 16, bottom: 28, left: 44 };

function useWidth() {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(560);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => setWidth(Math.max(260, Math.round(entry.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return { ref, width };
}

/** Round axis values that enclose [min, max]. */
function ticks(min: number, max: number, count = 4): number[] {
  if (max <= min) max = min + 1;
  const raw = (max - min) / count;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw) ?? raw;
  const start = Math.floor(min / step) * step;
  const out: number[] = [];
  for (let v = start; v < max + step * 0.999; v += step) out.push(Math.round(v * 1000) / 1000);
  return out;
}

const fmt = (n: number) => (Math.abs(n) >= 10000 ? `${Math.round(n / 100) / 10}K` : n.toLocaleString("en-GB", { maximumFractionDigits: 1 }));

function Tooltip({ point, x, width, unit }: { point: ChartPoint; x: number; width: number; unit: string }) {
  const left = Math.min(Math.max(x, 70), width - 70);
  return (
    <div className="pointer-events-none absolute top-0 z-10 -translate-x-1/2 rounded-lg border border-line bg-surface px-2.5 py-1.5 text-center shadow-card" style={{ left }} role="status">
      <div className="text-sm font-bold text-navy">
        {fmt(point.value)} {unit}
      </div>
      <div className="text-xs text-navy-soft">{point.detail ?? point.label}</div>
    </div>
  );
}

function DataTable({ data, unit, labelHeading, valueHeading }: { data: ChartPoint[]; unit: string; labelHeading: string; valueHeading: string }) {
  return (
    <details className="mt-2 text-sm">
      <summary className="cursor-pointer text-xs font-semibold text-electric-deep">View as table</summary>
      <div className="mt-2 max-h-56 overflow-auto rounded-lg border border-line">
        <table className="w-full text-left text-sm">
          <thead className="bg-mist text-xs text-navy-soft">
            <tr>
              <th className="px-3 py-1.5 font-semibold">{labelHeading}</th>
              <th className="px-3 py-1.5 text-right font-semibold">
                {valueHeading} ({unit})
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {data.map((d, i) => (
              <tr key={i}>
                <td className="px-3 py-1.5 text-navy">{d.detail ?? d.label}</td>
                <td className="px-3 py-1.5 text-right font-semibold text-navy">{fmt(d.value)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}

type Common = { data: ChartPoint[]; unit: string; title: string; labelHeading?: string; valueHeading?: string; target?: { value: number; label: string } };

/** Columns for counts and totals over time. One series, so no legend: the title says what is plotted. */
export function BarChart({ data, unit, title, labelHeading = "Period", valueHeading = "Value", target }: Common) {
  const { ref, width } = useWidth();
  const [active, setActive] = useState<number | null>(null);
  const id = useId();
  const max = Math.max(...data.map((d) => d.value), target?.value ?? 0, 1);
  const axis = ticks(0, max);
  const top = axis[axis.length - 1];
  const innerW = width - PAD.left - PAD.right;
  const innerH = H - PAD.top - PAD.bottom;
  const band = innerW / data.length;
  const bar = Math.min(24, Math.max(4, band - 6));
  const y = (v: number) => PAD.top + innerH - (v / top) * innerH;
  const every = Math.ceil(data.length / Math.max(2, Math.floor(innerW / 56)));

  return (
    <figure className="min-w-0">
      <div ref={ref} className="relative w-full overflow-hidden" style={{ height: H }} onPointerLeave={() => setActive(null)}>
        {active !== null ? <Tooltip point={data[active]} x={PAD.left + band * active + band / 2} width={width} unit={unit} /> : null}
        <svg width={width} height={H} role="img" aria-labelledby={id} className="absolute left-0 top-0">
          <title id={id}>{title}</title>
          {axis.map((t) => (
            <g key={t}>
              <line x1={PAD.left} x2={width - PAD.right} y1={y(t)} y2={y(t)} stroke={GRID} strokeWidth={1} />
              <text x={PAD.left - 8} y={y(t) + 4} textAnchor="end" fontSize={11} fill={INK}>
                {fmt(t)}
              </text>
            </g>
          ))}
          {data.map((d, i) => {
            const x = PAD.left + band * i + (band - bar) / 2;
            const h = (d.value / top) * innerH;
            const r = Math.min(4, h);
            const yTop = y(d.value);
            return (
              <g key={i}>
                {h > 0 ? (
                  <path
                    d={`M${x},${y(0)} V${yTop + r} Q${x},${yTop} ${x + r},${yTop} H${x + bar - r} Q${x + bar},${yTop} ${x + bar},${yTop + r} V${y(0)} Z`}
                    fill={SERIES}
                    opacity={active === null || active === i ? 1 : 0.55}
                  />
                ) : null}
                <rect
                  x={PAD.left + band * i}
                  y={PAD.top}
                  width={band}
                  height={innerH}
                  fill="transparent"
                  tabIndex={0}
                  role="img"
                  aria-label={`${d.detail ?? d.label}: ${fmt(d.value)} ${unit}`}
                  onPointerMove={() => setActive(i)}
                  onFocus={() => setActive(i)}
                  onBlur={() => setActive(null)}
                  style={{ outline: "none" }}
                />
                {i % every === 0 ? (
                  <text x={PAD.left + band * i + band / 2} y={H - 8} textAnchor="middle" fontSize={11} fill={INK}>
                    {d.label}
                  </text>
                ) : null}
              </g>
            );
          })}
          {target ? (
            <g>
              <line x1={PAD.left} x2={width - PAD.right} y1={y(target.value)} y2={y(target.value)} stroke={INK} strokeWidth={1.5} strokeDasharray="6 4" />
              <text x={width - PAD.right} y={y(target.value) - 5} textAnchor="end" fontSize={11} fill={INK}>
                {target.label}: {fmt(target.value)}
              </text>
            </g>
          ) : null}
        </svg>
      </div>
      <DataTable data={data} unit={unit} labelHeading={labelHeading} valueHeading={valueHeading} />
    </figure>
  );
}

/** A line for a measurement that changes over time. Points are spaced evenly in the order given. */
export function LineChart({ data, unit, title, labelHeading = "Date", valueHeading = "Value" }: Common) {
  const { ref, width } = useWidth();
  const [active, setActive] = useState<number | null>(null);
  const id = useId();
  const values = data.map((d) => d.value);
  const lo = Math.min(...values);
  const hi = Math.max(...values);
  const pad = Math.max((hi - lo) * 0.15, hi * 0.01, 0.5);
  const axis = ticks(Math.max(0, lo - pad), hi + pad);
  const bottom = axis[0];
  const top = axis[axis.length - 1];
  const innerW = width - PAD.left - PAD.right - 40; // room for the end label
  const innerH = H - PAD.top - PAD.bottom;
  const x = (i: number) => PAD.left + (data.length === 1 ? innerW / 2 : (i / (data.length - 1)) * innerW);
  const y = (v: number) => PAD.top + innerH - ((v - bottom) / (top - bottom)) * innerH;
  const path = data.map((d, i) => `${i === 0 ? "M" : "L"}${x(i)},${y(d.value)}`).join(" ");
  const every = Math.ceil(data.length / Math.max(2, Math.floor(innerW / 64)));
  const last = data.length - 1;

  function nearest(clientX: number, el: SVGSVGElement) {
    const px = clientX - el.getBoundingClientRect().left;
    let best = 0;
    for (let i = 1; i < data.length; i++) if (Math.abs(x(i) - px) < Math.abs(x(best) - px)) best = i;
    setActive(best);
  }

  return (
    <figure className="min-w-0">
      <div ref={ref} className="relative w-full overflow-hidden" style={{ height: H }} onPointerLeave={() => setActive(null)}>
        {active !== null ? <Tooltip point={data[active]} x={x(active)} width={width} unit={unit} /> : null}
        <svg width={width} height={H} role="img" aria-labelledby={id} className="absolute left-0 top-0" onPointerMove={(e) => nearest(e.clientX, e.currentTarget)}>
          <title id={id}>{title}</title>
          {axis.map((t) => (
            <g key={t}>
              <line x1={PAD.left} x2={width - PAD.right} y1={y(t)} y2={y(t)} stroke={GRID} strokeWidth={1} />
              <text x={PAD.left - 8} y={y(t) + 4} textAnchor="end" fontSize={11} fill={INK}>
                {fmt(t)}
              </text>
            </g>
          ))}
          {active !== null ? <line x1={x(active)} x2={x(active)} y1={PAD.top} y2={PAD.top + innerH} stroke={INK} strokeWidth={1} /> : null}
          <path d={path} fill="none" stroke={SERIES} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
          {data.map((d, i) => (
            <g key={i}>
              {i === last || i === active || data.length <= 12 ? <circle cx={x(i)} cy={y(d.value)} r={i === active ? 5 : 4} fill={SERIES} stroke="#ffffff" strokeWidth={2} /> : null}
              <circle
                cx={x(i)}
                cy={y(d.value)}
                r={12}
                fill="transparent"
                tabIndex={0}
                role="img"
                aria-label={`${d.detail ?? d.label}: ${fmt(d.value)} ${unit}`}
                onFocus={() => setActive(i)}
                onBlur={() => setActive(null)}
                style={{ outline: "none" }}
              />
              {i % every === 0 && (i === last || last - i >= every * 0.6) ? (
                <text x={x(i)} y={H - 8} textAnchor="middle" fontSize={11} fill={INK}>
                  {d.label}
                </text>
              ) : null}
            </g>
          ))}
          <text x={x(last) + 9} y={y(data[last].value) + 4} fontSize={12} fontWeight={700} fill="#0b1f3f">
            {fmt(data[last].value)}
          </text>
        </svg>
      </div>
      <DataTable data={data} unit={unit} labelHeading={labelHeading} valueHeading={valueHeading} />
    </figure>
  );
}

/** A labelled progress meter: how much of a daily target has been reached. */
export function Meter({ label, value, target, unit }: { label: string; value: number; target: number | null; unit: string }) {
  const pct = target ? Math.min(100, (value / target) * 100) : 0;
  const over = target !== null && value > target * 1.05;
  return (
    <div>
      <div className="flex items-baseline justify-between gap-2 text-sm">
        <span className="font-semibold text-navy">{label}</span>
        <span className="text-navy-soft">
          <strong className="text-navy">{fmt(Math.round(value))}</strong>
          {target ? ` of ${fmt(target)} ${unit}` : ` ${unit}`}
          {over ? " · over target" : ""}
        </span>
      </div>
      {target ? (
        <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-mist" role="progressbar" aria-valuenow={Math.round(value)} aria-valuemin={0} aria-valuemax={target} aria-label={`${label}: ${Math.round(value)} of ${target} ${unit}`}>
          <div className="h-full rounded-full bg-electric" style={{ width: `${pct}%` }} />
        </div>
      ) : null}
    </div>
  );
}
