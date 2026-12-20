"use client";

import {
  Bar,
  BarChart as RechartsBarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { cn } from "@/lib/cn";
import { CHART_COLORS } from "@/lib/format";

export interface TwoSeriesBarDatum {
  label: string;
  created: number;
  sent: number;
}

export interface TwoSeriesBarChartProps {
  data: TwoSeriesBarDatum[];
  /** Fixed chart height in px. */
  height?: number;
  createdColor?: string;
  sentColor?: string;
  createdLabel?: string;
  sentLabel?: string;
  showLegend?: boolean;
  className?: string;
}

/**
 * BoardUI-style two-series bar chart: rounded caps, hidden Y axis, and a
 * quiet dot legend so the bars keep the attention. Used by the weekly
 * activity widget (创建 lime #9ae600 / 发送 teal #00d5be).
 */
export function TwoSeriesBarChart({
  data,
  height = 220,
  createdColor = CHART_COLORS[1],
  sentColor = CHART_COLORS[0],
  createdLabel = "创建",
  sentLabel = "发送",
  showLegend = true,
  className,
}: TwoSeriesBarChartProps) {
  return (
    <div className={cn("w-full min-w-0", className)}>
      {showLegend ? (
        <div className="mb-2 flex flex-wrap items-center justify-end gap-x-4 gap-y-1 text-[11px] font-medium text-ink-3">
          <span className="inline-flex items-center gap-1.5">
            <span
              aria-hidden
              className="h-2 w-2 shrink-0 rounded-full"
              style={{ backgroundColor: createdColor }}
            />
            {createdLabel}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span
              aria-hidden
              className="h-2 w-2 shrink-0 rounded-full"
              style={{ backgroundColor: sentColor }}
            />
            {sentLabel}
          </span>
        </div>
      ) : null}

      <div className="w-full" style={{ height }}>
        <ResponsiveContainer width="100%" height="100%">
          <RechartsBarChart
            data={data}
            margin={{ top: 8, right: 2, bottom: 0, left: 2 }}
            barCategoryGap="22%"
            barGap={6}
          >
            <XAxis
              dataKey="label"
              tickLine={false}
              axisLine={false}
              tickMargin={10}
              interval={0}
              tick={{ fontSize: 11, fill: "var(--text-3, #737373)" }}
            />
            <YAxis hide allowDecimals={false} />
            <Tooltip
              cursor={{ fill: "var(--surface-hover, #f2f2f2)", opacity: 0.6 }}
              formatter={(value, name) => [`${Number(value)} 封`, name]}
              contentStyle={{
                background: "var(--surface-raised, #ffffff)",
                border: "1px solid var(--border, #ebebeb)",
                borderRadius: 10,
                boxShadow: "0 8px 24px rgba(0, 0, 0, 0.08)",
                fontSize: 12,
                padding: "8px 10px",
              }}
              itemStyle={{ color: "var(--text, #121212)", padding: 0 }}
              labelStyle={{ color: "var(--text-3, #737373)", marginBottom: 4 }}
            />
            <Bar
              dataKey="created"
              name={createdLabel}
              fill={createdColor}
              radius={[6, 6, 0, 0]}
              maxBarSize={36}
              background={{ fill: "var(--chart-track)", radius: 6 }}
              isAnimationActive={false}
            />
            <Bar
              dataKey="sent"
              name={sentLabel}
              fill={sentColor}
              radius={[6, 6, 0, 0]}
              maxBarSize={36}
              background={{ fill: "var(--chart-track)", radius: 6 }}
              isAnimationActive={false}
            />
          </RechartsBarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
