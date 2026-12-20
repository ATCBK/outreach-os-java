"use client";

import { useCallback, useEffect, useState } from "react";
import {
  RiAddLine,
  RiDeleteBinLine,
  RiErrorWarningLine,
  RiRefreshLine,
  RiRobot2Line,
  RiSaveLine,
} from "@remixicon/react";
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  Input,
  Select,
  Skeleton,
  Switch,
} from "@/components/ui";
import { useToast } from "@/components/providers";
import { api } from "@/lib/api";
import type {
  AutomationRule,
  AutomationRulesResponse,
  RuleConfig,
  RuleType,
} from "@/lib/types";

const RULE_META: Record<
  RuleType,
  { label: string; description: string; summary: (config: RuleConfig) => string }
> = {
  follow_up: {
    label: "跟进提醒",
    description: "发出邮件后多久提醒跟进，以及最多跟进几次。",
    summary: (c) =>
      `${c.delay_days ?? 30} 天后提醒 · 最多跟进 ${c.max_follow_ups ?? 1} 次 · ${
        c.count_mode === "business" ? "仅工作日" : "自然日"
      }`,
  },
  send_window: {
    label: "发送时段",
    description: "只在指定时间段内发送，避免深夜或周末打扰对方。",
    summary: (c) =>
      `${c.start ?? "09:00"}–${c.end ?? "18:00"}${c.weekdays_only ? " · 仅工作日" : ""}`,
  },
  daily_limit: {
    label: "每日上限",
    description: "每个发信活动每天最多发送多少封。",
    summary: (c) => `每天最多 ${c.daily_limit ?? 20} 封`,
  },
  significance: {
    label: "A/B 显著性",
    description: "判断两个模板的回复率差异是否显著所用的 α 值。",
    summary: (c) => `α = ${c.alpha ?? 0.05}`,
  },
};

const RULE_ORDER: RuleType[] = [
  "follow_up",
  "send_window",
  "daily_limit",
  "significance",
];

const SCOPE_OPTIONS = [
  { value: "global", label: "全局默认" },
  { value: "campaign", label: "指定活动" },
];

function draftFrom(rule: AutomationRule): RuleConfig {
  return { ...rule.config };
}

export function AutomationRulesTab() {
  const toast = useToast();
  const [data, setData] = useState<AutomationRulesResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<Record<string, RuleConfig>>({});
  const [scopeType, setScopeType] = useState<"global" | "campaign">("global");
  const [campaignId, setCampaignId] = useState("");
  const [saving, setSaving] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AutomationRule | null>(null);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await api.automationRules.list();
      setData(result);
      setDrafts(
        Object.fromEntries(
          RULE_ORDER.map((type) => [
            type,
            { ...result.defaults[type], ...result.resolved[type] },
          ]),
        ),
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "规则加载失败");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const scope =
    scopeType === "global" ? "global" : `campaign:${campaignId.trim() || "0"}`;

  const updateDraft = (type: RuleType, patch: RuleConfig) =>
    setDrafts((current) => ({
      ...current,
      [type]: { ...current[type], ...patch },
    }));

  const save = async (type: RuleType) => {
    const config = drafts[type];
    if (!config) return;
    setSaving(type);
    try {
      await api.automationRules.upsert({
        rule_type: type,
        scope,
        config,
        enabled: true,
      });
      toast.success("规则已保存", `${RULE_META[type].label} · ${scope}`);
      await load();
    } catch (err) {
      toast.error("保存失败", err instanceof Error ? err.message : "请稍后重试");
    } finally {
      setSaving(null);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.automationRules.remove(deleteTarget.id);
      toast.success("规则已删除", `${RULE_META[deleteTarget.rule_type].label} · ${deleteTarget.scope}`);
      setDeleteTarget(null);
      await load();
    } catch (err) {
      toast.error("删除失败", err instanceof Error ? err.message : "请稍后重试");
    } finally {
      setDeleting(false);
    }
  };

  if (loading && !data) {
    return (
      <div className="space-y-3" aria-busy="true">
        {[0, 1, 2].map((index) => (
          <Skeleton key={index} className="h-36 w-full rounded-[16px]" />
        ))}
      </div>
    );
  }

  if (error && !data) {
    return (
      <Card>
        <EmptyState
          icon={RiErrorWarningLine}
          title="自动化规则加载失败"
          description={error}
          action={
            <Button variant="outline" leadingIcon={RiRefreshLine} onClick={() => void load()}>
              重试
            </Button>
          }
        />
      </Card>
    );
  }

  return (
    <div className="space-y-5" data-testid="automation-rules-tab">
      <Card className="p-4">
        <div className="flex flex-wrap items-end gap-3">
          <Select
            label="作用范围"
            options={SCOPE_OPTIONS}
            value={scopeType}
            onChange={(event) =>
              setScopeType(event.target.value as "global" | "campaign")
            }
            className="w-[160px]"
          />
          {scopeType === "campaign" ? (
            <Input
              label="活动 ID"
              inputMode="numeric"
              placeholder="例如 3"
              value={campaignId}
              onChange={(event) =>
                setCampaignId(event.target.value.replace(/\D/g, ""))
              }
              className="w-[140px]"
              data-testid="rule-campaign-id"
            />
          ) : null}
          <p className="pb-2 text-xs text-ink-3">
            保存的规则作用于：<code>{scope}</code>；活动级规则优先于全局。
          </p>
        </div>
      </Card>

      <div className="grid gap-3 lg:grid-cols-2">
        {RULE_ORDER.map((type) => {
          const meta = RULE_META[type];
          const config = drafts[type] ?? {};
          return (
            <Card key={type} className="p-4" data-testid={`rule-${type}`}>
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-[14px] font-semibold text-ink">{meta.label}</p>
                  <p className="mt-0.5 text-xs leading-relaxed text-ink-3">
                    {meta.description}
                  </p>
                </div>
                <Badge tone="neutral">{meta.summary(config)}</Badge>
              </div>

              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                {type === "follow_up" ? (
                  <>
                    <Input
                      label="间隔天数"
                      type="number"
                      min={1}
                      value={config.delay_days ?? 30}
                      onChange={(event) =>
                        updateDraft(type, { delay_days: Number(event.target.value) })
                      }
                      data-testid="rule-follow-up-delay"
                    />
                    <Input
                      label="最多跟进次数"
                      type="number"
                      min={0}
                      value={config.max_follow_ups ?? 1}
                      onChange={(event) =>
                        updateDraft(type, {
                          max_follow_ups: Number(event.target.value),
                        })
                      }
                    />
                    <Select
                      label="计算方式"
                      options={[
                        { value: "natural", label: "自然日" },
                        { value: "business", label: "仅工作日" },
                      ]}
                      value={config.count_mode ?? "natural"}
                      onChange={(event) =>
                        updateDraft(type, {
                          count_mode: event.target.value as "natural" | "business",
                        })
                      }
                    />
                  </>
                ) : null}
                {type === "send_window" ? (
                  <>
                    <Input
                      label="开始时间"
                      type="time"
                      value={config.start ?? "09:00"}
                      onChange={(event) =>
                        updateDraft(type, { start: event.target.value })
                      }
                      data-testid="rule-send-window-start"
                    />
                    <Input
                      label="结束时间"
                      type="time"
                      value={config.end ?? "18:00"}
                      onChange={(event) =>
                        updateDraft(type, { end: event.target.value })
                      }
                    />
                    <Switch
                      label="仅工作日发送"
                      checked={config.weekdays_only ?? true}
                      onChange={(checked) =>
                        updateDraft(type, { weekdays_only: checked })
                      }
                    />
                  </>
                ) : null}
                {type === "daily_limit" ? (
                  <Input
                    label="每日上限（封）"
                    type="number"
                    min={1}
                    value={config.daily_limit ?? 20}
                    onChange={(event) =>
                      updateDraft(type, {
                        daily_limit: Number(event.target.value),
                      })
                    }
                    data-testid="rule-daily-limit"
                  />
                ) : null}
                {type === "significance" ? (
                  <Input
                    label="显著性水平 α"
                    type="number"
                    step={0.01}
                    min={0.01}
                    max={0.99}
                    value={config.alpha ?? 0.05}
                    onChange={(event) =>
                      updateDraft(type, { alpha: Number(event.target.value) })
                    }
                    hint="越小越严格，常用 0.05"
                  />
                ) : null}
              </div>

              <div className="mt-3 flex justify-end">
                <Button
                  size="sm"
                  leadingIcon={RiSaveLine}
                  loading={saving === type}
                  onClick={() => void save(type)}
                  data-testid={`save-rule-${type}`}
                >
                  保存到 {scopeType === "global" ? "全局" : "该活动"}
                </Button>
              </div>
            </Card>
          );
        })}
      </div>

      <Card className="overflow-hidden">
        <div className="flex items-center gap-2 border-b border-line bg-surface-2 px-4 py-3">
          <RiRobot2Line size={15} aria-hidden className="text-ink-3" />
          <p className="text-[13px] font-medium text-ink">已保存的规则</p>
          <span className="text-xs text-ink-3">
            {data?.rules.length ?? 0} 条
          </span>
        </div>
        {data && data.rules.length > 0 ? (
          <ul className="divide-y divide-line">
            {data.rules.map((rule) => (
              <li
                key={rule.id}
                className="flex flex-wrap items-center justify-between gap-2 px-4 py-3"
              >
                <div className="min-w-0">
                  <p className="text-[13px] text-ink">
                    {RULE_META[rule.rule_type]?.label ?? rule.rule_type}
                    <span className="ml-2 text-xs text-ink-3">{rule.scope}</span>
                  </p>
                  <p className="mt-0.5 text-xs text-ink-3">
                    {RULE_META[rule.rule_type]?.summary(rule.config) ?? ""}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Badge tone={rule.enabled ? "success" : "neutral"}>
                    {rule.enabled ? "启用" : "停用"}
                  </Badge>
                  <Button
                    variant="ghost"
                    size="sm"
                    leadingIcon={RiDeleteBinLine}
                    className="text-danger hover:text-danger"
                    onClick={() => setDeleteTarget(rule)}
                  >
                    删除
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <div className="px-4 py-6 text-center text-[13px] text-ink-3">
            <RiAddLine size={16} aria-hidden className="mx-auto mb-1.5" />
            还没有自定义规则，当前使用上方默认值。
          </div>
        )}
      </Card>

      <ConfirmDialog
        open={deleteTarget !== null}
        onClose={() => {
          if (!deleting) setDeleteTarget(null);
        }}
        onConfirm={() => void handleDelete()}
        title="删除这条规则？"
        description={
          deleteTarget
            ? `${RULE_META[deleteTarget.rule_type]?.label ?? deleteTarget.rule_type}（${deleteTarget.scope}）删除后，该范围将回落到默认值。`
            : undefined
        }
        confirmLabel="删除"
        tone="danger"
        loading={deleting}
      />
    </div>
  );
}
