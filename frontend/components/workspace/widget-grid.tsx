"use client";

import { RiLayoutGridLine } from "@remixicon/react";
import { cn } from "@/lib/cn";
import type { DashboardSnapshot, WidgetInstance } from "@/lib/types";
import { UnknownWidget } from "@/components/widgets/fallback-widget";
import {
  getWidgetRenderer,
  getWidgetTile,
} from "@/components/widgets/registry";
import { WidgetChrome } from "./widget-chrome";
import { spanClass } from "./utils";

interface WidgetGridProps {
  widgets: WidgetInstance[];
  snapshot: DashboardSnapshot;
  editing: boolean;
  onConfigure: (widget: WidgetInstance) => void;
  onMove: (widget: WidgetInstance, direction: -1 | 1) => void;
  onRemove: (widget: WidgetInstance) => void;
}

export function WidgetGrid({
  widgets,
  snapshot,
  editing,
  onConfigure,
  onMove,
  onRemove,
}: WidgetGridProps) {
  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-12">
      {widgets.map((widget, index) => {
        const entry = getWidgetRenderer(widget.widget_type);
        const Body = entry?.render;

        return (
          <div
            key={widget.id}
            className={cn("col-span-1", spanClass(widget.span))}
            data-testid={`widget-${widget.widget_type}`}
          >
            <WidgetChrome
              widget={widget}
              icon={entry?.icon ?? RiLayoutGridLine}
              tile={getWidgetTile(widget.widget_type)}
              href={entry?.href}
              caption={entry?.caption}
              editing={editing}
              canMoveUp={index > 0}
              canMoveDown={index < widgets.length - 1}
              onConfigure={() => onConfigure(widget)}
              onMoveUp={() => onMove(widget, -1)}
              onMoveDown={() => onMove(widget, 1)}
              onRemove={() => onRemove(widget)}
            >
              {Body ? (
                <Body
                  widget={widget}
                  snapshot={snapshot}
                  onConfigure={() => onConfigure(widget)}
                />
              ) : (
                <UnknownWidget
                  widget={widget}
                  snapshot={snapshot}
                  onConfigure={() => onConfigure(widget)}
                />
              )}
            </WidgetChrome>
          </div>
        );
      })}
    </div>
  );
}
