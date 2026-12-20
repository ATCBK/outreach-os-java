"use client";

import { useEffect, useState } from "react";
import {
  RiErrorWarningLine,
  RiFileCopyLine,
  RiRefreshLine,
  RiUserSharedLine,
} from "@remixicon/react";
import {
  Badge,
  Button,
  Dialog,
  EmptyState,
  Skeleton,
} from "@/components/ui";
import { useToast } from "@/components/providers";
import { api } from "@/lib/api";
import { CATEGORY_META } from "@/lib/format";
import type {
  ContactCategory,
  DuplicateContact,
  DuplicatesResponse,
} from "@/lib/types";

interface GroupChoice {
  key: string;
  label: string;
  hint: string;
  contacts: DuplicateContact[];
}

function toGroups(data: DuplicatesResponse): GroupChoice[] {
  return [
    ...data.by_email.map((group) => ({
      key: `email:${group.email}`,
      label: group.email,
      hint: `${group.count} 位联系人共用这个邮箱`,
      contacts: group.contacts,
    })),
    ...data.similar.map((group) => ({
      key: `name:${group.name}:${group.company ?? ""}`,
      label: group.name,
      hint: group.reason,
      contacts: group.contacts,
    })),
  ];
}

export interface ContactDuplicatesDialogProps {
  open: boolean;
  onClose: () => void;
  onMerged: () => void;
}

export function ContactDuplicatesDialog({
  open,
  onClose,
  onMerged,
}: ContactDuplicatesDialogProps) {
  const toast = useToast();
  const [groups, setGroups] = useState<GroupChoice[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [keep, setKeep] = useState<Record<string, number>>({});
  const [merging, setMerging] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    let alive = true;
    setLoading(true);
    setError(null);
    api.contacts
      .duplicates()
      .then((data) => {
        if (!alive) return;
        const next = toGroups(data);
        setGroups(next);
        setKeep(
          Object.fromEntries(
            next.map((group) => [group.key, group.contacts[0]?.id]),
          ),
        );
      })
      .catch((err: unknown) => {
        if (alive)
          setError(err instanceof Error ? err.message : "重复检测失败");
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [open]);

  const handleMerge = async (group: GroupChoice) => {
    const keepId = keep[group.key];
    const mergeIds = group.contacts
      .map((contact) => contact.id)
      .filter((id) => id !== keepId);
    if (!keepId || mergeIds.length === 0) return;
    setMerging(group.key);
    try {
      const result = await api.contacts.merge(keepId, mergeIds);
      toast.success(
        "已合并",
        `合并 ${result.merged_ids.length} 位联系人，迁移 ${result.moved_records} 封邮件`,
      );
      setGroups((current) => current.filter((item) => item.key !== group.key));
      onMerged();
    } catch (err) {
      toast.error(
        "合并失败",
        err instanceof Error ? err.message : "请稍后重试",
      );
    } finally {
      setMerging(null);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="重复联系人"
      description="同一邮箱的联系人，或姓名与公司相同但邮箱不同的联系人。选择保留哪一位，其余会被合并并迁移邮件记录。"
      size="lg"
      footer={
        <Button variant="secondary" onClick={onClose}>
          关闭
        </Button>
      }
    >
      {loading ? (
        <div className="space-y-3" aria-busy="true">
          {[0, 1].map((index) => (
            <Skeleton key={index} className="h-32 w-full rounded-[14px]" />
          ))}
        </div>
      ) : error ? (
        <EmptyState
          icon={RiErrorWarningLine}
          title="重复检测失败"
          description={error}
          action={
            <Button
              variant="outline"
              leadingIcon={RiRefreshLine}
              onClick={() => {
                setGroups([]);
                setError(null);
                setLoading(true);
                api.contacts
                  .duplicates()
                  .then((data) => {
                    const next = toGroups(data);
                    setGroups(next);
                    setKeep(
                      Object.fromEntries(
                        next.map((group) => [
                          group.key,
                          group.contacts[0]?.id,
                        ]),
                      ),
                    );
                  })
                  .catch((err: unknown) =>
                    setError(
                      err instanceof Error ? err.message : "重复检测失败",
                    ),
                  )
                  .finally(() => setLoading(false));
              }}
            >
              重试
            </Button>
          }
        />
      ) : groups.length === 0 ? (
        <EmptyState
          icon={RiFileCopyLine}
          title="没有发现重复联系人"
          description="当前联系人库中没有共用邮箱或同名同公司的记录。"
        />
      ) : (
        <div className="space-y-3" data-testid="duplicate-groups">
          {groups.map((group) => (
            <div
              key={group.key}
              className="rounded-[14px] border border-line bg-surface-2 p-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2">
                  <RiUserSharedLine size={16} aria-hidden className="text-ink-3" />
                  <p className="truncate text-[13px] font-medium text-ink">
                    {group.label}
                  </p>
                </div>
                <span className="text-xs text-ink-3">{group.hint}</span>
              </div>
              <div className="mt-3 space-y-2">
                {group.contacts.map((contact) => (
                  <label
                    key={contact.id}
                    className="flex cursor-pointer items-center justify-between gap-3 rounded-[10px] border border-line bg-surface px-3 py-2"
                  >
                    <span className="flex min-w-0 items-center gap-2.5">
                      <input
                        type="radio"
                        name={`keep-${group.key}`}
                        checked={keep[group.key] === contact.id}
                        onChange={() =>
                          setKeep((current) => ({
                            ...current,
                            [group.key]: contact.id,
                          }))
                        }
                        className="h-3.5 w-3.5 accent-accent"
                        aria-label={`保留 ${contact.name}`}
                      />
                      <span className="min-w-0">
                        <span className="block truncate text-[13px] text-ink">
                          {contact.name}
                          {contact.is_demo ? (
                            <Badge tone="warning" className="ml-1.5">
                              演示
                            </Badge>
                          ) : null}
                        </span>
                        <span className="block truncate text-xs text-ink-3">
                          {contact.email || "无邮箱"}
                          {contact.company ? ` · ${contact.company}` : ""}
                        </span>
                      </span>
                    </span>
                    <Badge tone="neutral">
                      {CATEGORY_META[contact.category as ContactCategory]?.label ??
                        contact.category}
                    </Badge>
                  </label>
                ))}
              </div>
              <div className="mt-3 flex items-center justify-between gap-2">
                <span className="text-xs text-ink-3">保留单选中的联系人</span>
                <Button
                  size="sm"
                  loading={merging === group.key}
                  data-testid={`merge-${group.key}`}
                  onClick={() => void handleMerge(group)}
                >
                  合并其余 {group.contacts.length - 1} 位
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}
    </Dialog>
  );
}
