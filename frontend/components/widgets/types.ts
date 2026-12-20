import type { ComponentType } from "react";
import type { DashboardSnapshot, WidgetInstance } from "@/lib/types";

/** Shared props every workspace widget renderer receives. */
export interface WidgetRenderProps {
  widget: WidgetInstance;
  snapshot: DashboardSnapshot;
  /** Opens the configuration dialog — used by DIY widgets' pencil action. */
  onConfigure?: () => void;
}

export type WidgetComponent = ComponentType<WidgetRenderProps>;
