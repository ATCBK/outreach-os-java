import type { RemixiconComponentType } from "@remixicon/react";
import {
  RiBarChartLine,
  RiContactsBookLine,
  RiFileTextLine,
  RiFlagLine,
  RiFlashlightLine,
  RiLayoutGridLine,
  RiLineChartLine,
  RiLink,
  RiMailLine,
  RiPieChartLine,
  RiStickyNoteLine,
  RiTimeLine,
  RiTimerLine,
} from "@remixicon/react";
import { CountdownWidget } from "./countdown-widget";
import { FollowupsWidget } from "./followups-widget";
import { GoalWidget } from "./goal-widget";
import { LinkWidget } from "./link-widget";
import { NoteWidget } from "./note-widget";
import { PulseWidget } from "./pulse-widget";
import { QuickActionsWidget } from "./quick-actions-widget";
import { RecentContactsWidget } from "./recent-contacts-widget";
import { RecentEmailsWidget } from "./recent-emails-widget";
import { ResumeVaultWidget } from "./resume-vault-widget";
import { StrategyMixWidget } from "./strategy-mix-widget";
import { WeeklyActivityWidget } from "./weekly-activity-widget";
import type { WidgetComponent } from "./types";

/** Vivid two-stop gradient used by a widget's icon tile. */
export interface WidgetTile {
  from: string;
  to: string;
}

export const DEFAULT_WIDGET_TILE: WidgetTile = {
  from: "#a3a3a3",
  to: "#737373",
};

/**
 * Tile gradients sampled from the BoardUI chart / strategy palette, so each
 * module reads instantly in the chrome, dialogs, and settings lists.
 */
const WIDGET_TILES: Record<string, WidgetTile> = {
  pulse: { from: "#458eff", to: "#2b7fff" },
  quick_actions: { from: "#ff8904", to: "#fac800" },
  followups: { from: "#fac800", to: "#ff8904" },
  recent_emails: { from: "#00bcff", to: "#458eff" },
  strategy_mix: { from: "#fb64b6", to: "#c07cff" },
  weekly_activity: { from: "#00d5be", to: "#9ae600" },
  recent_contacts: { from: "#c07cff", to: "#458eff" },
  resume_vault: { from: "#458eff", to: "#00bcff" },
  note: { from: "#fac800", to: "#9ae600" },
  link: { from: "#00bcff", to: "#00d5be" },
  goal: { from: "#fb64b6", to: "#ff8904" },
  countdown: { from: "#ff8904", to: "#fb64b6" },
};

export function getWidgetTile(type: string): WidgetTile {
  return WIDGET_TILES[type] ?? DEFAULT_WIDGET_TILE;
}

export interface WidgetRegistryEntry {
  icon: RemixiconComponentType;
  render: WidgetComponent;
  /** Optional "查看全部" destination shown by the widget chrome. */
  href?: string;
  /** Muted one-line caption under the widget title when none is stored. */
  caption?: string;
}

/**
 * The single frontend extension point for widget types.
 * Adding a widget = backend catalog entry + one entry here.
 */
const WIDGET_REGISTRY: Record<string, WidgetRegistryEntry> = {
  pulse: {
    icon: RiLineChartLine,
    render: PulseWidget,
    caption: "本周关键指标",
  },
  quick_actions: {
    icon: RiFlashlightLine,
    render: QuickActionsWidget,
    caption: "一键进入常用流程",
  },
  followups: {
    icon: RiTimeLine,
    render: FollowupsWidget,
    href: "/tracking",
    caption: "超过 5 天未回应的邮件",
  },
  recent_emails: {
    icon: RiMailLine,
    render: RecentEmailsWidget,
    href: "/emails",
    caption: "最近的邮件动态",
  },
  strategy_mix: {
    icon: RiPieChartLine,
    render: StrategyMixWidget,
    href: "/templates",
    caption: "A–F 策略使用分布",
  },
  weekly_activity: {
    icon: RiBarChartLine,
    render: WeeklyActivityWidget,
    href: "/emails",
    caption: "近 7 天创建与发送",
  },
  recent_contacts: {
    icon: RiContactsBookLine,
    render: RecentContactsWidget,
    href: "/contacts",
    caption: "刚刚加入的人脉",
  },
  resume_vault: {
    icon: RiFileTextLine,
    render: ResumeVaultWidget,
    href: "/resumes",
    caption: "简历版本与解析状态",
  },
  note: {
    icon: RiStickyNoteLine,
    render: NoteWidget,
    caption: "随手记下想法",
  },
  link: {
    icon: RiLink,
    render: LinkWidget,
    caption: "固定一个常用入口",
  },
  goal: {
    icon: RiFlagLine,
    render: GoalWidget,
    caption: "本周投递推进度",
  },
  countdown: {
    icon: RiTimerLine,
    render: CountdownWidget,
    caption: "重要节点的日子",
  },
};

export function getWidgetRenderer(
  type: string,
): WidgetRegistryEntry | undefined {
  return Object.prototype.hasOwnProperty.call(WIDGET_REGISTRY, type)
    ? WIDGET_REGISTRY[type]
    : undefined;
}

export function getWidgetIcon(type: string): RemixiconComponentType {
  return getWidgetRenderer(type)?.icon ?? RiLayoutGridLine;
}

/** Backend catalog icon names (PascalCase) → Remix icon components. */
const CATALOG_ICON_MAP: Record<string, RemixiconComponentType> = {
  LineChart: RiLineChartLine,
  Flashlight: RiFlashlightLine,
  Time: RiTimeLine,
  Mail: RiMailLine,
  PieChart: RiPieChartLine,
  BarChart: RiBarChartLine,
  ContactsBook: RiContactsBookLine,
  FileText: RiFileTextLine,
  StickyNote: RiStickyNoteLine,
  Link: RiLink,
  Flag: RiFlagLine,
  Timer: RiTimerLine,
};

export function getCatalogIcon(name?: string | null): RemixiconComponentType {
  if (name && Object.prototype.hasOwnProperty.call(CATALOG_ICON_MAP, name)) {
    return CATALOG_ICON_MAP[name];
  }
  return RiLayoutGridLine;
}
