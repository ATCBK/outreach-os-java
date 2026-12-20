"use client";

import { Cell, Pie, PieChart, ResponsiveContainer } from "recharts";
import { cn } from "@/lib/cn";

export interface DonutChartDatum {
  label: string;
  value: number;
  color: string;
}

export interface DonutChartProps {
  data: DonutChartDatum[];
  /** Center figure override; defaults to the sum of all slices. */
  total?: number;
  /** Caption under the center figure. */
  centerLabel?: string;
  /** Fixed chart height in px — keeps the SVG from overflowing its card. */
  height?: number;
  /** Renders a compact dot legend under the chart. */
  legend?: boolean;
  className?: string;
}

/**
 * BoardUI-style donut: vivid slices, 3px padding angle, rounded corners, and
 * a centered total. Colors are supplied by the caller (STRATEGY_META).
 */
export function DonutChart({
  data,
  total,
  centerLabel = "策略",
  height = 200,
  legend = false,
  className,
}: DonutChartProps) {
  const sum = total ?? data.reduce((acc, item) => acc + item.value, 0);
  const slices = data.filter((item) => item.value > 0);
  return (
    <div className={cn("w-full min-w-0", className)}>
      <div className="relative w-full" style={{ height }}>
        <ResponsiveContainer width="100%" height="100%">
          <PieChart margin={{ top: 0, right: 0, bottom: 0, left: 0 }}>
            <Pie
              data={slices}
              dataKey="value"
              nameKey="label"
              innerRadius="54%"
              outerRadius="86%"
              paddingAngle={3}
              cornerRadius={6}
              stroke="none"
              isAnimationActive={false}
            >
              {slices.map((entry) => (
                <Cell key={entry.label} fill={entry.color} />
              ))}
            </Pie>

          </PieChart>
        </ResponsiveContainer>

        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-0.5">
          <span className="text-[26px] font-semibold leading-none tracking-tight text-ink tabular-nums">
            {sum}
          </span>
          <span className="text-[11px] font-medium text-ink-3">
            {centerLabel}
          </span>
        </div>
      </div>

      {legend ? (
        <ul className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2">
          {data.map((item) => (
            <li
              key={item.label}
              className="flex min-w-0 items-center gap-2 text-[12px]"
            >
              <span
                aria-hidden
                className="h-2 w-2 shrink-0 rounded-full"
                style={{ backgroundColor: item.color }}
              />
              <span className="min-w-0 flex-1 truncate text-ink-3">
                {item.label}
              </span>
              <span className="shrink-0 font-medium tabular-nums text-ink-2">
                {item.value}
              </span>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
