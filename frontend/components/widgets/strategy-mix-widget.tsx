"use client";

import { RiPieChartLine } from "@remixicon/react";
import { DonutChart, type DonutChartDatum } from "@/components/charts/donut-chart";
import { cn } from "@/lib/cn";
import { STRATEGY_META, STRATEGY_ORDER } from "@/lib/format";
import { WidgetEmpty } from "./shared";
import type { WidgetRenderProps } from "./types";

const UNSPECIFIED_COLOR = "#d4d4d4";

export function StrategyMixWidget({ snapshot }: WidgetRenderProps) {
  const counts: Record<string, number> = {};
  for (const code of STRATEGY_ORDER) counts[code] = 0;
  let unspecified = 0;
  for (const item of snapshot.strategy_mix) {
    if (item.strategy === "unspecified") {
      unspecified += item.count;
    } else if (item.strategy in counts) {
      counts[item.strategy] = item.count;
    }
  }

  const total =
    STRATEGY_ORDER.reduce((sum, code) => sum + counts[code], 0) + unspecified;

  if (total === 0) {
    return (
      <WidgetEmpty icon={RiPieChartLine}>
        生成第一封邮件后，这里会出现策略分布。
      </WidgetEmpty>
    );
  }

  const slices: DonutChartDatum[] = [
    ...STRATEGY_ORDER.filter((code) => counts[code] > 0).map((code) => ({
      label: `${code} ${STRATEGY_META[code].short}`,
      value: counts[code],
      color: STRATEGY_META[code].color,
    })),
    ...(unspecified > 0
      ? [
          {
            label: "未标记",
            value: unspecified,
            color: UNSPECIFIED_COLOR,
          },
        ]
      : []),
  ];

  const legend = [
    ...STRATEGY_ORDER.map((code) => ({
      key: code,
      code,
      name: STRATEGY_META[code].short,
      count: counts[code],
      color: STRATEGY_META[code].color,
    })),
    ...(unspecified > 0
      ? [
          {
            key: "unspecified",
            code: "?",
            name: "未标记",
            count: unspecified,
            color: UNSPECIFIED_COLOR,
          },
        ]
      : []),
  ];

  return (
    <div className="flex h-full flex-col">
      <DonutChart
        data={slices}
        total={total}
        centerLabel="策略"
        height={200}
      />

      {/* The card is the container; one column under ~300px, two above. */}
      <ul className="mt-auto grid grid-cols-1 gap-x-4 gap-y-2 pt-3 @[300px]/card:grid-cols-2">
        {legend.map((item) => (
          <li
            key={item.key}
            title={`${item.code} · ${item.name}`}
            className="flex min-w-0 items-center gap-1.5 text-[12px]"
          >
            <span
              aria-hidden
              className="h-2 w-2 shrink-0 rounded-full"
              style={{ backgroundColor: item.color }}
            />
            <span
              className={cn(
                "shrink-0 font-semibold tabular-nums",
                item.count > 0 ? "text-ink-2" : "text-ink-3",
              )}
            >
              {item.code}
            </span>
            <span className="min-w-0 flex-1 truncate text-ink-3">
              {item.name}
            </span>
            <span className="shrink-0 font-medium tabular-nums text-ink-2">
              {item.count}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
