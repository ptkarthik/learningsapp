'use client';
import { useState } from 'react';
import type { DayActivityDto } from '@devskill/shared';
import { Button } from '@devskill/ui';

const W = 560;
const H = 160;
const PAD = { top: 12, right: 8, bottom: 24, left: 32 };

const fmtDay = (d: string, opts: Intl.DateTimeFormatOptions) =>
  new Date(`${d}T00:00:00Z`).toLocaleDateString(undefined, { timeZone: 'UTC', ...opts });

/** Single-series bar chart of active minutes per day, with hover tooltip and a table view. */
export function ActivityChart({ days }: { days: DayActivityDto[] }) {
  const [hover, setHover] = useState<number | null>(null);
  const [asTable, setAsTable] = useState(false);
  const max = Math.max(30, ...days.map((d) => d.activeMinutes));
  const niceMax = Math.ceil(max / 15) * 15;
  const innerW = W - PAD.left - PAD.right;
  const innerH = H - PAD.top - PAD.bottom;
  const slot = innerW / days.length;
  const barW = Math.min(22, slot - 2);
  const y = (v: number) => PAD.top + innerH - (v / niceMax) * innerH;
  const ticks = [0, niceMax / 2, niceMax];

  return (
    <div>
      <div className="mb-2 flex justify-end">
        <Button variant="ghost" size="sm" onClick={() => setAsTable((v) => !v)} aria-pressed={asTable}>
          {asTable ? 'View as chart' : 'View as table'}
        </Button>
      </div>
      {asTable ? (
        <table className="w-full text-sm">
          <caption className="sr-only">Active minutes per day, last 14 days</caption>
          <thead>
            <tr className="text-left text-xs text-fg-muted">
              <th className="py-1 font-medium">Day</th>
              <th className="py-1 text-right font-medium">Active minutes</th>
            </tr>
          </thead>
          <tbody>
            {days.map((d) => (
              <tr key={d.day} className="border-t border-border">
                <td className="py-1">
                  {fmtDay(d.day, { weekday: 'short', month: 'short', day: 'numeric' })}
                </td>
                <td className="py-1 text-right tabular-nums">{d.activeMinutes}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <div className="relative">
          <svg
            viewBox={`0 0 ${W} ${H}`}
            className="h-auto w-full"
            role="img"
            aria-label="Active minutes per day for the last 14 days"
          >
            {ticks.map((t) => (
              <g key={t}>
                <line
                  x1={PAD.left}
                  x2={W - PAD.right}
                  y1={y(t)}
                  y2={y(t)}
                  stroke="var(--chart-grid)"
                  strokeWidth={1}
                />
                <text
                  x={PAD.left - 6}
                  y={y(t)}
                  dy="0.32em"
                  textAnchor="end"
                  fontSize={10}
                  fill="var(--fg-subtle)"
                >
                  {t}
                </text>
              </g>
            ))}
            {days.map((d, i) => {
              const x = PAD.left + i * slot + (slot - barW) / 2;
              const h = Math.max(0, y(0) - y(d.activeMinutes));
              const r = Math.min(4, h, barW / 2);
              const top = y(0) - h;
              return (
                <g key={d.day}>
                  {h > 0 && (
                    <path
                      d={`M${x},${y(0)} V${top + r} Q${x},${top} ${x + r},${top} H${x + barW - r} Q${x + barW},${top} ${x + barW},${top + r} V${y(0)} Z`}
                      fill="var(--chart-1)"
                      opacity={hover === null || hover === i ? 1 : 0.55}
                    />
                  )}
                  {(i % 2 === 1 || days.length <= 7) && (
                    <text
                      x={x + barW / 2}
                      y={H - 8}
                      textAnchor="middle"
                      fontSize={10}
                      fill="var(--fg-subtle)"
                    >
                      {fmtDay(d.day, { day: 'numeric', month: 'short' })}
                    </text>
                  )}
                  {/* hit target larger than the mark */}
                  <rect
                    x={PAD.left + i * slot}
                    y={PAD.top}
                    width={slot}
                    height={innerH}
                    fill="transparent"
                    onMouseEnter={() => setHover(i)}
                    onMouseLeave={() => setHover(null)}
                  />
                </g>
              );
            })}
          </svg>
          {hover !== null && days[hover] && (
            <div
              role="tooltip"
              className="pointer-events-none absolute top-0 -translate-x-1/2 rounded-md border border-border bg-surface px-2 py-1 text-xs shadow-md"
              style={{ left: `${((PAD.left + hover * slot + slot / 2) / W) * 100}%` }}
            >
              <div className="text-fg-muted">
                {fmtDay(days[hover].day, { weekday: 'short', month: 'short', day: 'numeric' })}
              </div>
              <div className="font-medium tabular-nums text-fg">{days[hover].activeMinutes} min</div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
