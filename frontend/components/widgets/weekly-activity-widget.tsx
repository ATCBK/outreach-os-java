"use client";

import { RiBarChartLine } from "@remixicon/react";
import { TwoSeriesBarChart } from "@/components/charts/bar-chart";
import { CHART_COLORS } from "@/lib/format";
import { WidgetEmpty } from "./shared";
import type { WidgetRenderProps } from "./types";

const CREATED_COLOR = CHART_COLORS[1];
const SENT_COLOR = CHART_COLORS[0];

export function WeeklyActivityWidget({ snapshot }: WidgetRenderProps) {
  const points = snapshot.weekly_activity ?? [];
  const totalCreated = points.reduce((sum, point) => sum + point.created, 0);
  const totalSent = points.reduce((sum, point) => sum + point.sent, 0);

  if (points.length === 0 || (totalCreated === 0 && totalSent === 0)) {
    return (
      <WidgetEmpty icon={RiBarChartLine}>
        本周还没有创建或发送邮件，先写一封打开节奏。
      </WidgetEmpty>
    );
  }

  return (
    <div className="flex h-full flex-col">
      <div className="mb-3 flex flex-wrap items-end justify-between gap-x-4 gap-y-1">
        <p className="text-[26px] font-semibold leading-none tracking-tight text-ink">
          本周发送 <span className="tabular-nums">{totalSent}</span>
          <span className="ml-1 text-[13px] font-medium text-ink-3">封</span>
        </p>
        <p className="text-[11px] leading-relaxed text-ink-3">
          创建 {totalCreated} 封 · 近 7 天
        </p>
      </div>

      <TwoSeriesBarChart
        data={points}
        height={220}
        createdColor={CREATED_COLOR}
        sentColor={SENT_COLOR}
        createdLabel="创建"
        sentLabel="发送"
      />
    </div>
  );
}
