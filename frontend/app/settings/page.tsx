"use client";

import * as React from "react";
import { PageHeader, Tabs } from "@/components/ui";
import { ProfileTab } from "@/components/settings/profile-tab";
import { EmailSettingsTab } from "@/components/settings/email-settings-tab";
import { ModulesTab } from "@/components/settings/modules-tab";
import { AiDataTab } from "@/components/settings/ai-data-tab";
import { AutomationRulesTab } from "@/components/settings/automation-rules-tab";

type SettingsTab = "profile" | "email" | "rules" | "modules" | "ai-data";

export default function SettingsPage() {
  const [activeTab, setActiveTab] = React.useState<SettingsTab>("profile");

  return (
    <div data-testid="settings-page" className="space-y-6">
      <PageHeader
        title="设置"
        description="管理个人档案、发信配置、自动化规则、工作台模块与本地 AI / 数据设置。"
      />

      <Tabs
        value={activeTab}
        onChange={(value) => setActiveTab(value as SettingsTab)}
        aria-label="设置分类"
        items={[
          { value: "profile", label: "个人档案" },
          {
            value: "email",
            label: <span data-testid="email-settings-tab">发信配置</span>,
          },
          {
            value: "rules",
            label: <span data-testid="automation-rules-tab-link">自动化规则</span>,
          },
          {
            value: "modules",
            label: <span data-testid="modules-tab">模块管理</span>,
          },
          {
            value: "ai-data",
            label: <span data-testid="ai-data-tab">AI 与数据</span>,
          },
        ]}
      />

      <div hidden={activeTab !== "profile"}>
        <ProfileTab />
      </div>
      {activeTab === "email" ? <EmailSettingsTab /> : null}
      {activeTab === "rules" ? <AutomationRulesTab /> : null}
      {activeTab === "modules" ? <ModulesTab /> : null}
      {activeTab === "ai-data" ? <AiDataTab /> : null}
    </div>
  );
}
