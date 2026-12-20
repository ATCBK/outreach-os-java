"use client";

import * as React from "react";
import { PageHeader, Tabs } from "@/components/ui";
import { EmailCompose } from "@/components/emails/email-compose";
import { EmailOutbox } from "@/components/emails/email-outbox";

type EmailTab = "compose" | "outbox";

const tabs = [
  { value: "compose", label: "写信" },
  { value: "outbox", label: "邮件记录" },
];

export default function EmailsPage() {
  const [activeTab, setActiveTab] = React.useState<EmailTab>("compose");

  return (
    <div data-testid="emails-page" className="space-y-6">
      <PageHeader
        title="写邮件"
        description="选一位收件人，用一种策略，写一封像人写的信"
      />

      <Tabs
        value={activeTab}
        onChange={(value) => setActiveTab(value as EmailTab)}
        items={tabs}
        aria-label="写邮件与邮件记录"
      />

      <div hidden={activeTab !== "compose"}>
        <EmailCompose onSent={() => setActiveTab("outbox")} />
      </div>

      {activeTab === "outbox" ? (
        <EmailOutbox onCompose={() => setActiveTab("compose")} />
      ) : null}
    </div>
  );
}
