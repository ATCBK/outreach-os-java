import type {
  ContactCategory,
  EmailStatus,
  StrategyType,
} from "./types";

export type BadgeTone =
  | "neutral"
  | "accent"
  | "success"
  | "warning"
  | "danger"
  | "info"
  | "teal"
  | "lime"
  | "pink"
  | "sky"
  | "purple";

export const STRATEGY_META: Record<
  StrategyType,
  {
    code: StrategyType;
    name: string;
    short: string;
    description: string;
    audience: string;
    tone: BadgeTone;
    color: string;
  }
> = {
  A: {
    code: "A",
    name: "直接展示实力",
    short: "展示实力",
    description: "让对方快速知道你是谁、做过什么、想要什么。",
    audience: "HR、招聘负责人",
    tone: "info",
    color: "#00d5be",
  },
  B: {
    code: "B",
    name: "请教引路",
    short: "请教引路",
    description: "不直接要工作，而是请对方指引正确的招聘入口。",
    audience: "CTO、创始人、研发总监",
    tone: "accent",
    color: "#9ae600",
  },
  C: {
    code: "C",
    name: "技术交流",
    short: "技术交流",
    description: "用一个具体的技术问题打开交流，再自然表达意向。",
    audience: "资深工程师、Agent 架构师",
    tone: "danger",
    color: "#fb64b6",
  },
  D: {
    code: "D",
    name: "先创造价值",
    short: "创造价值",
    description: "先做出一个具体成果，再以成果作为联系理由。",
    audience: "AI 创业公司创始人、产品技术负责人",
    tone: "success",
    color: "#00bcff",
  },
  E: {
    code: "E",
    name: "个性化建立联系",
    short: "个性联系",
    description: "引用对方真实公开内容，建立真实的技术关联。",
    audience: "有公开输出的技术负责人",
    tone: "neutral",
    color: "#c07cff",
  },
  F: {
    code: "F",
    name: "经历与职业建议",
    short: "职业建议",
    description: "坦诚介绍当前阶段，寻求行业前辈的专业判断。",
    audience: "资深前辈、创业者、行业专家",
    tone: "warning",
    color: "#458eff",
  },
};

/** BoardUI chart palette (Tailwind v4 accents) used across workspace charts. */
export const CHART_COLORS = [
  "#00d5be",
  "#9ae600",
  "#fb64b6",
  "#00bcff",
  "#c07cff",
  "#458eff",
  "#00d492",
  "#fac800",
] as const;

export function strategyColor(code?: string | null): string {
  if (!code || !(code in STRATEGY_META)) return "#d4d4d4";
  return STRATEGY_META[code as StrategyType].color;
}

export const STRATEGY_ORDER: StrategyType[] = ["A", "B", "C", "D", "E", "F"];

export const STATUS_META: Record<
  EmailStatus,
  { label: string; tone: BadgeTone }
> = {
  draft: { label: "草稿", tone: "neutral" },
  generated: { label: "已生成", tone: "neutral" },
  queued: { label: "排队中", tone: "info" },
  sending: { label: "发送中", tone: "sky" },
  sent: { label: "已发送", tone: "info" },
  delivered: { label: "已投递", tone: "success" },
  undelivered: { label: "未投递", tone: "warning" },
  replied: { label: "已回复", tone: "success" },
  interview: { label: "面试邀约", tone: "lime" },
  bounced: { label: "退信", tone: "danger" },
  rejected: { label: "拒绝", tone: "warning" },
  failed: { label: "发送失败", tone: "danger" },
};

export const STATUS_ORDER: EmailStatus[] = [
  "draft",
  "generated",
  "queued",
  "sending",
  "sent",
  "delivered",
  "undelivered",
  "replied",
  "interview",
  "bounced",
  "rejected",
  "failed",
];

export const CATEGORY_META: Record<
  ContactCategory,
  { label: string; tone: BadgeTone; hint: string }
> = {
  recruiter: { label: "招聘方", tone: "info", hint: "HR / 招聘负责人" },
  hiring_manager: {
    label: "用人经理",
    tone: "warning",
    hint: "技术负责人 / 研发经理",
  },
  referral: { label: "内推人脉", tone: "success", hint: "可引荐的联系人" },
  general: { label: "其他", tone: "neutral", hint: "前辈 / 行业联系人" },
};

export const CATEGORY_ORDER: ContactCategory[] = [
  "recruiter",
  "hiring_manager",
  "referral",
  "general",
];

const dateFormatter = new Intl.DateTimeFormat("zh-CN", {
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

const dateTimeFormatter = new Intl.DateTimeFormat("zh-CN", {
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
});

export function formatDate(value?: string | null): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return dateFormatter.format(date);
}

export function formatDateTime(value?: string | null): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return dateTimeFormatter.format(date);
}

export function formatRelative(value?: string | null): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  const diff = Date.now() - date.getTime();
  if (diff < 0) return formatDate(value);
  const minutes = Math.floor(diff / 60_000);
  if (minutes < 1) return "刚刚";
  if (minutes < 60) return `${minutes} 分钟前`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} 小时前`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days} 天前`;
  return formatDate(value);
}

export function daysSince(value?: string | null): number | null {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return Math.floor((Date.now() - date.getTime()) / 86_400_000);
}

export function formatFileSize(bytes?: number | null): string {
  if (!bytes || bytes <= 0) return "—";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

export function strategyMeta(strategy?: StrategyType | string | null) {
  if (!strategy || !(strategy in STRATEGY_META)) return null;
  return STRATEGY_META[strategy as StrategyType];
}

export function statusMeta(status?: EmailStatus | string | null) {
  if (!status || !(status in STATUS_META)) return STATUS_META.draft;
  return STATUS_META[status as EmailStatus];
}

export function categoryMeta(category?: ContactCategory | string | null) {
  if (!category || !(category in CATEGORY_META)) return CATEGORY_META.general;
  return CATEGORY_META[category as ContactCategory];
}


export type CampaignStatus =
  | "draft"
  | "prepared"
  | "running"
  | "paused"
  | "completed"
  | "failed"
  | "cancelled";

export const CAMPAIGN_STATUS_META: Record<
  CampaignStatus,
  { label: string; tone: BadgeTone }
> = {
  draft: { label: "草稿", tone: "neutral" },
  prepared: { label: "已准备", tone: "info" },
  running: { label: "发送中", tone: "sky" },
  paused: { label: "已暂停", tone: "warning" },
  completed: { label: "已完成", tone: "success" },
  failed: { label: "失败", tone: "danger" },
  cancelled: { label: "已取消", tone: "neutral" },
};

export const AB_MODE_LABELS: Record<string, string> = {
  random: "随机分配",
  round_robin: "轮询均衡",
  weighted: "历史表现加权",
  explore: "70% 最佳 + 30% 探索",
};

export function priorityLabel(priority?: number | null): string {
  if (priority === 1) return "Tier 1";
  if (priority === 2) return "Tier 2";
  if (priority === 3) return "Tier 3";
  return "未分级";
}
