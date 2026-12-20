// Outreach OS acceptance run: real browser, real backend, screenshots.
// Usage: node scripts/e2e.mjs
import path from "node:path";
import {
  api,
  clickByText,
  clickTestId,
  expectText,
  expectVisible,
  fill,
  goto,
  launch,
  selectOption,
  shot,
  waitForText,
  watchPage,
} from "./browser.mjs";

const BASE = process.env.BASE_URL || "http://127.0.0.1:3000";
const API = process.env.API_URL || "http://127.0.0.1:8001";
const SHOTS = process.env.SHOTS_DIR
  ? path.resolve(process.env.SHOTS_DIR)
  : path.resolve(process.cwd(), "../docs/screenshots");

const results = [];
const consoleIssues = [];
const createdContactName = "沈知夏";
const createdContactEmail = "zhixia.shen@example.com";
const createdContactCompany = "启明智能";
const baselineWidgetIds = new Set();

async function step(name, fn) {
  const started = Date.now();
  try {
    await fn();
    results.push({ name, ok: true, ms: Date.now() - started });
    console.log(`PASS  ${name}`);
  } catch (error) {
    results.push({ name, ok: false, ms: Date.now() - started, error: error.message });
    console.error(`FAIL  ${name}: ${error.message}`);
  }
}

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

async function main() {
  console.log("== Outreach OS E2E ==");
  console.log(`frontend ${BASE}`);
  console.log(`backend  ${API}`);

  const health = await api(API, "/health");
  assert(health.status === 200, `后端健康检查失败: ${health.status}`);

  // Remove leftovers from an interrupted previous run before creating fixtures.
  await cleanupContactFixture();

  const contactsBefore = await api(API, "/api/contacts?page_size=1");
  if (contactsBefore.data?.total === 0) {
    console.log("数据库无联系人，载入演示数据…");
    const seeded = await api(API, "/api/dev/seed-demo", { method: "POST" });
    assert(seeded.status === 200, `演示数据载入失败: ${seeded.status}`);
  }

  const widgetList = await api(API, "/api/widgets");
  for (const widget of widgetList.data?.items || []) baselineWidgetIds.add(widget.id);

  const browser = await launch();
  const page = await browser.newPage();
  await page.setViewport({ width: 1440, height: 900, deviceScaleFactor: 1 });
  page.setDefaultTimeout(20_000);
  watchPage(page, consoleIssues);

  try {
    await step("API 契约：widgets / catalog / templates / snapshot", async () => {
      const catalog = await api(API, "/api/widgets/catalog");
      assert(catalog.status === 200, "catalog 非 200");
      const types = new Set((catalog.data?.items || []).map((item) => item.type));
      for (const expected of [
        "pulse",
        "quick_actions",
        "followups",
        "recent_emails",
        "strategy_mix",
        "weekly_activity",
        "recent_contacts",
        "resume_vault",
        "note",
        "link",
        "goal",
        "countdown",
      ]) {
        assert(types.has(expected), `catalog 缺少 ${expected}`);
      }
      const templates = await api(API, "/api/templates");
      const strategies = new Set(
        (templates.data || []).map((template) => template.strategy_type),
      );
      for (const code of ["A", "B", "C", "D", "E", "F"]) {
        assert(strategies.has(code), `模板缺少策略 ${code}`);
      }
      const snapshot = await api(API, "/api/dashboard/snapshot");
      assert(snapshot.status === 200, "snapshot 非 200");
      for (const key of [
        "stats",
        "weekly_activity",
        "recent_emails",
        "followups",
        "strategy_mix",
        "recent_contacts",
        "resumes",
      ]) {
        assert(key in snapshot.data, `snapshot 缺少 ${key}`);
      }
      assert(
        snapshot.data.recent_emails.every(
          (item) => "followed_up_at" in item,
        ),
        "snapshot 邮件缺少 followed_up_at",
      );
      const contactStats = await api(API, "/api/contacts/stats/summary");
      assert(
        typeof contactStats.data.companies === "number",
        "联系人统计缺少 companies",
      );
      assert(
        Array.isArray(snapshot.data.weekly_activity) &&
          snapshot.data.weekly_activity.length === 7,
        "weekly_activity 应为 7 天",
      );
      assert(
        (snapshot.data.strategy_mix || []).every(
          (item) =>
            ["A", "B", "C", "D", "E", "F", "unspecified"].includes(
              item.strategy,
            ),
        ),
        "strategy_mix 含未知策略键",
      );
    });

    await step("API 规则：C 类缺少个性化变量时拒绝生成", async () => {
      const contacts = await api(API, "/api/contacts?page_size=1");
      const templates = await api(API, "/api/templates");
      const contact = contacts.data?.items?.[0];
      const template = (templates.data || []).find(
        (item) => item.strategy_type === "C",
      );
      assert(contact && template, "缺少联系人或不含 C 类模板");
      const rejected = await api(API, "/api/emails/generate", {
        method: "POST",
        body: JSON.stringify({
          contact_id: contact.id,
          template_id: template.id,
          strategy_type: "C",
          use_ai_enhancement: false,
          custom_variables: {},
        }),
      });
      assert(
        rejected.status === 422,
        `C 类缺少变量应返回 422，实际 ${rejected.status}`,
      );
    });

    await step("V4 公司库 / 发信配置 / SMTP / A-B 模板检查", async () => {
      const stats = await api(API, "/api/companies/stats");
      assert(
        stats.status === 200 && stats.data.total >= 200,
        "公司库种子数据不足",
      );
      assert(stats.data.with_email >= 80, "公司库可用邮箱不足");

      const withoutEmail = await api(
        API,
        "/api/companies?page_size=1&has_email=false",
      );
      assert(
        withoutEmail.data?.total ===
          stats.data.total - stats.data.with_email,
        "has_email=false 过滤不正确",
      );

      const blocked = await api(API, "/api/settings/email/test", {
        method: "POST",
        headers: { Origin: "http://evil.example" },
      });
      assert(blocked.status === 403, "跨站 Origin 未被拒绝");

      const email = await api(API, "/api/settings/email");
      assert(email.status === 200 && email.data.configured, "SMTP 未配置");
      assert(email.data.has_password, "SMTP 授权码未种入");
      assert(!("password" in (email.data || {})), "SMTP 密码被 API 泄露");

      const ai = await api(API, "/api/settings/ai");
      assert(ai.status === 200 && ai.data.has_api_key, "AI Key 未种入");
      assert(!("api_key" in (ai.data || {})), "AI Key 被 API 泄露");

      const templates = await api(API, "/api/templates");
      const byStrategy = new Map(
        (templates.data || []).map((item) => [item.strategy_type, item]),
      );
      assert(byStrategy.get("A")?.bulk_ready === true, "A 模板应可批量");
      assert(byStrategy.get("B")?.bulk_ready === true, "B 模板应可批量");
      assert(byStrategy.get("F")?.bulk_ready === true, "F 模板应可批量");
      assert(byStrategy.get("C")?.bulk_ready === false, "C 模板不应可批量");
      assert(byStrategy.get("D")?.bulk_ready === false, "D 模板不应可批量");

      const providers = await api(API, "/api/ai/providers");
      assert(
        providers.status === 200 &&
          (providers.data.providers || []).some((item) => item.configured),
        "AI providers 未反映本地 AI 配置",
      );

      const smtp = await api(API, "/api/settings/email/test", {
        method: "POST",
      });
      assert(
        smtp.status === 200 && smtp.data.ok === true,
        `SMTP 登录失败：${smtp.data?.message || smtp.status}`,
      );
    });

    await step("工作台加载与 Widget 渲染", async () => {
      await goto(page, BASE, "/", '[data-testid="workspace-page"]');
      await expectText(page, "求职脉搏", "工作台脉搏模块");
      await expectVisible(page, '[data-testid="widget-pulse"]', "pulse widget");
      await shot(page, SHOTS, "desktop-01-workspace");
    });

    await step("工作台编辑模式与添加 DIY 模块", async () => {
      await clickTestId(page, "edit-workspace");
      await shot(page, SHOTS, "desktop-02-workspace-edit");
      await clickTestId(page, "add-widget");
      await expectVisible(page, '[data-testid="add-widget-note"]', "便签模块入口");
      await shot(page, SHOTS, "desktop-03-add-widget", { fullPage: false });
      await clickTestId(page, "add-widget-note");
      await expectVisible(page, '[data-testid="widget-note"]', "新增便签模块");
      await page.keyboard.press("Escape");
      // Keep screenshots of the default workspace free of fixture widgets.
      await cleanupExtraWidgets();
    });

    await step("简历库页面", async () => {
      await goto(page, BASE, "/resumes", '[data-testid="resumes-page"]');
      await shot(page, SHOTS, "desktop-04-resumes");
    });

    await step("联系人页面与新增联系人", async () => {
      await goto(page, BASE, "/contacts", '[data-testid="contacts-page"]');
      await shot(page, SHOTS, "desktop-05-contacts");
      await clickTestId(page, "add-contact");
      await fill(page, '[data-testid="contact-form-name"]', createdContactName);
      await fill(page, '[data-testid="contact-form-email"]', createdContactEmail);
      await fill(
        page,
        'input[placeholder="例如：澜舟智研"]',
        createdContactCompany,
      );
      await shot(page, SHOTS, "desktop-06-contact-form", { fullPage: false });
      await clickTestId(page, "contact-form-submit");
      await waitForText(page, createdContactName);
      await new Promise((resolve) => setTimeout(resolve, 3800));
      await shot(page, SHOTS, "desktop-07-contacts-saved");
    });

    await step("公司库页面", async () => {
      await goto(page, BASE, "/companies", '[data-testid="companies-page"]');
      await expectText(page, "公司库", "公司库标题");
      await shot(page, SHOTS, "desktop-20-companies");
    });

    await step("API 回归：重复标记发送与模板实时回复率", async () => {
      const found = await api(
        API,
        `/api/contacts?search=${encodeURIComponent(createdContactEmail)}&page_size=10`,
      );
      const contact = (found.data?.items || []).find(
        (item) => item.email === createdContactEmail,
      );
      assert(contact, "找不到 E2E 联系人");
      const record = await api(API, "/api/emails/records", {
        method: "POST",
        body: JSON.stringify({
          contact_id: contact.id,
          subject: "回归测试：重复标记发送",
          body: "body",
        }),
      });
      assert(record.status === 201, "创建回归记录失败");
      const first = await api(
        API,
        `/api/emails/records/${record.data.id}/mark-sent`,
        { method: "POST" },
      );
      const second = await api(
        API,
        `/api/emails/records/${record.data.id}/mark-sent`,
        { method: "POST" },
      );
      assert(
        first.data?.sent_at === second.data?.sent_at,
        "重复标记发送重置了 sent_at",
      );
      await api(API, `/api/emails/records/${record.data.id}`, {
        method: "DELETE",
      });

      const templates = await api(API, "/api/templates");
      const fTemplate = (templates.data || []).find(
        (item) => item.strategy_type === "F",
      );
      assert(fTemplate, "缺少 F 模板");
      const detail = await api(API, `/api/templates/${fTemplate.id}`);
      const updated = await api(API, `/api/templates/${fTemplate.id}`, {
        method: "PUT",
        body: JSON.stringify({}),
      });
      assert(
        updated.status === 200 &&
          updated.data.success_rate === detail.data.success_rate,
        "PUT 模板返回的 success_rate 与 GET 不一致",
      );
    });

    await step("邮件生成主流程", async () => {
      await goto(page, BASE, "/emails", '[data-testid="emails-page"]');
      await page.waitForSelector('[data-testid="compose-contact"] option');
      const contactValue = await page.$eval(
        '[data-testid="compose-contact"]',
        (select, name) => {
          const match = Array.from(select.options).find((option) =>
            option.textContent?.includes(name),
          );
          return match?.value ?? "";
        },
        createdContactName,
      );
      assert(contactValue, "没有可选择的联系人");
      await selectOption(page, '[data-testid="compose-contact"]', contactValue);
      await selectOption(page, '[data-testid="compose-strategy"]', "A");
      await new Promise((resolve) => setTimeout(resolve, 600));
      const templateValue = await page.$eval(
        '[data-testid="compose-template"]',
        (select) =>
          Array.from(select.options)
            .map((option) => option.value)
            .find((value) => value !== ""),
      );
      if (templateValue) {
        await selectOption(page, '[data-testid="compose-template"]', templateValue);
      }
      await shot(page, SHOTS, "desktop-08-email-compose");
      await clickTestId(page, "generate-email");
      await page.waitForFunction(
        () =>
          document.querySelector('[data-testid="email-subject"]')?.value?.length > 0,
        { timeout: 25_000 },
      );
      await new Promise((resolve) => setTimeout(resolve, 3800));
      await shot(page, SHOTS, "desktop-09-email-generated");
      await clickTestId(page, "save-draft");
      await new Promise((resolve) => setTimeout(resolve, 1200));
    });

    await step("C 类策略必填个性化字段", async () => {
      await goto(page, BASE, "/emails", '[data-testid="emails-page"]');
      await page.waitForSelector('[data-testid="compose-contact"] option');
      const contact = await page.$eval(
        '[data-testid="compose-contact"]',
        (select) =>
          Array.from(select.options)
            .map((option) => option.value)
            .find((value) => value !== ""),
      );
      if (contact) {
        await selectOption(page, '[data-testid="compose-contact"]', contact);
      }
      await selectOption(page, '[data-testid="compose-strategy"]', "C");
      await expectText(page, "策略所需信息", "C 类个性化字段");
      await shot(page, SHOTS, "desktop-17-strategy-fields");
    });

    await step("模板库页面", async () => {
      await goto(page, BASE, "/templates", '[data-testid="templates-page"]');
      await expectText(page, "直接展示实力", "A 类模板");
      await shot(page, SHOTS, "desktop-10-templates");
      await clickByText(page, "编辑");
      await new Promise((resolve) => setTimeout(resolve, 700));
      await shot(page, SHOTS, "desktop-11-template-edit", { fullPage: false });
      await page.keyboard.press("Escape");
      await new Promise((resolve) => setTimeout(resolve, 400));
      await clickTestId(page, "template-create");
      await expectText(page, "新建模板", "新建模板对话框");
      await shot(page, SHOTS, "desktop-19-template-create", { fullPage: false });
      await page.keyboard.press("Escape");
    });

    await step("跟进追踪页面与跟进邮件", async () => {
      await goto(page, BASE, "/tracking", '[data-testid="tracking-page"]');
      await expectText(page, "回复率", "追踪统计");
      await shot(page, SHOTS, "desktop-12-tracking");
      await page.click('[aria-label="操作：苏晚"]');
      await new Promise((resolve) => setTimeout(resolve, 400));
      await clickByText(page, "写跟进邮件");
      await expectText(page, "写一封跟进邮件", "跟进邮件对话框");
      await shot(page, SHOTS, "desktop-18-follow-up", { fullPage: false });
      await page.keyboard.press("Escape");
    });

    await step("设置中心四个标签页", async () => {
      await goto(page, BASE, "/settings", '[data-testid="settings-page"]');
      await shot(page, SHOTS, "desktop-13-settings-profile");
      await clickByText(page, "发信配置");
      await new Promise((resolve) => setTimeout(resolve, 700));
      await shot(page, SHOTS, "desktop-23-settings-email");
      await clickByText(page, "模块管理");
      await shot(page, SHOTS, "desktop-14-settings-modules");
      await clickByText(page, "AI 与数据");
      await shot(page, SHOTS, "desktop-15-settings-ai-data");
    });

    await step("深色模式", async () => {
      await goto(page, BASE, "/", '[data-testid="workspace-page"]');
      await page.click('[aria-label="切换到深色模式"]');
      await page.waitForSelector(".recharts-pie-sector", { timeout: 10_000 });
      await new Promise((resolve) => setTimeout(resolve, 1200));
      await shot(page, SHOTS, "desktop-16-workspace-dark");
      await page.click('[aria-label="切换到浅色模式"]');
    });

    await step("移动端工作台与抽屉导航", async () => {
      await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2 });
      await goto(page, BASE, "/", '[data-testid="workspace-page"]');
      await shot(page, SHOTS, "mobile-01-workspace");
      await page.click('[aria-label="打开导航"]');
      await new Promise((resolve) => setTimeout(resolve, 400));
      await shot(page, SHOTS, "mobile-02-nav-drawer", { fullPage: false });
      await page.keyboard.press("Escape");
      await goto(page, BASE, "/emails", '[data-testid="emails-page"]');
      await shot(page, SHOTS, "mobile-03-emails");
      await clickByText(page, "邮件记录");
      await new Promise((resolve) => setTimeout(resolve, 800));
      await shot(page, SHOTS, "mobile-04-email-records");
      await goto(page, BASE, "/companies", '[data-testid="companies-page"]');
      await shot(page, SHOTS, "mobile-06-companies");
    });

    await step("移动端横向溢出检查", async () => {
      const checks = [
        { route: "/", wait: '[data-testid="workspace-page"]' },
        { route: "/settings", wait: '[data-testid="settings-page"]' },
        { route: "/contacts", wait: '[data-testid="contacts-page"]' },
        { route: "/companies", wait: '[data-testid="companies-page"]' },
        { route: "/campaigns", wait: '[data-testid="campaigns-page"]' },
        { route: "/tracking", wait: '[data-testid="tracking-page"]' },
      ];
      for (const check of checks) {
        await goto(page, BASE, check.route, check.wait);
        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth - window.innerWidth,
        );
        assert(
          overflow <= 1,
          `${check.route} 在 390px 下横向溢出 ${overflow}px`,
        );
      }
      await goto(page, BASE, "/settings", '[data-testid="settings-page"]');
      await shot(page, SHOTS, "mobile-05-settings");
    });

    await step("发信活动 dry-run 与 A/B 统计", async () => {
      await page.setViewport({ width: 1440, height: 900, deviceScaleFactor: 1 });
      const stamp = Date.now();
      const companyIds = [];
      const contactEmails = [];
      let campaignId = null;
      let retryCampaignId = null;
      let retryCompanyId = null;
      let retryEmail = null;

      try {
        // Remove leftovers from an interrupted earlier run (demo-only names).
        for (const name of ["远望智能·演示", "星桥科技·演示"]) {
          const prior = await api(
            API,
            `/api/companies?search=${encodeURIComponent(name)}&page_size=10`,
          );
          for (const company of prior.data?.items || []) {
            if (company.name === name) {
              await api(API, `/api/companies/${company.id}`, {
                method: "DELETE",
              });
            }
          }
        }

        for (let index = 0; index < 2; index += 1) {
          const email = `e2e.campaign.${stamp}.${index}@example.com`;
          const company = await api(API, "/api/companies", {
            method: "POST",
            body: JSON.stringify({
              name: index === 0 ? "远望智能·演示" : "星桥科技·演示",
              email,
              city: index === 0 ? "北京" : "上海",
              description: "AI Agent 与企业级大模型应用（E2E）",
              priority: 1,
            }),
          });
          assert(company.status === 201, "创建 E2E 公司失败");
          companyIds.push(company.data.id);
          contactEmails.push(email);
        }

        const templates = await api(API, "/api/templates");
        const ready = (templates.data || []).filter(
          (item) => item.bulk_ready && ["A", "B"].includes(item.strategy_type),
        );
        assert(ready.length >= 2, "缺少可批量的 A/B 模板");

        const campaign = await api(API, "/api/campaigns", {
          method: "POST",
          body: JSON.stringify({
            name: "AI Agent 实习 · 首轮触达",
            company_ids: companyIds,
            template_ids: [ready[0].id, ready[1].id],
            ab_mode: "round_robin",
            daily_limit: 5,
            interval_seconds: 5,
            dry_run: true,
          }),
        });
        assert(campaign.status === 201, "创建 E2E 活动失败");
        campaignId = campaign.data.id;

        const prepared = await api(API, `/api/campaigns/${campaignId}/prepare`, {
          method: "POST",
        });
        assert(
          prepared.status === 200 && prepared.data.prepared === 2,
          `准备名单失败：${JSON.stringify(prepared.data)}`,
        );
        const switched = await api(API, `/api/campaigns/${campaignId}`, {
          method: "PUT",
          body: JSON.stringify({ dry_run: false }),
        });
        assert(
          switched.status === 200 &&
            switched.data.counts?.queued === 2 &&
            switched.data.counts?.generated === 0,
          "关闭 dry-run 后记录未进入发送队列",
        );
        const reverted = await api(API, `/api/campaigns/${campaignId}`, {
          method: "PUT",
          body: JSON.stringify({ dry_run: true }),
        });
        assert(
          reverted.status === 200 &&
            reverted.data.counts?.generated === 2 &&
            reverted.data.counts?.queued === 0,
          "切回 dry-run 后记录未回到已生成",
        );
        const started = await api(API, `/api/campaigns/${campaignId}/start`, {
          method: "POST",
        });
        assert(
          started.status === 200 && started.data.status === "completed",
          "dry-run 活动未完成",
        );

        const records = await api(
          API,
          `/api/campaigns/${campaignId}/records?page_size=10`,
        );
        const items = records.data?.items || [];
        assert(items.length === 2, "活动记录数量不正确");
        await api(API, `/api/emails/records/${items[0].id}`, {
          method: "PUT",
          body: JSON.stringify({ status: "interview" }),
        });
        await api(API, `/api/emails/records/${items[1].id}`, {
          method: "PUT",
          body: JSON.stringify({ status: "sent" }),
        });

        await goto(page, BASE, "/campaigns", '[data-testid="campaigns-page"]');
        await expectText(page, "AI Agent 实习 · 首轮触达", "活动名称");
        await shot(page, SHOTS, "desktop-21-campaigns");
        await clickTestId(page, "new-campaign");
        await expectText(page, "新建发信活动", "新建活动对话框");
        await page.waitForFunction(
          () => !!document.activeElement?.closest('[role="dialog"]'),
          { timeout: 5000 },
        );
        await shot(page, SHOTS, "desktop-24-campaign-create", {
          fullPage: false,
        });
        await page.keyboard.press("Escape");

        await goto(
          page,
          BASE,
          `/campaigns/${campaignId}`,
          '[data-testid="campaign-detail"]',
        );
        await page.waitForSelector('[data-testid="campaign-variant-table"]', {
          timeout: 15_000,
        });
        await expectText(page, "A/B", "A/B 变体表");
        await shot(page, SHOTS, "desktop-22-campaign-detail");

        await page.click(
          '[data-testid="campaign-record-row"] button',
        );
        await expectText(page, "邮件内容预览", "邮件预览对话框");
        await expectText(page, "收件人邮箱", "预览收件人");
        await new Promise((resolve) => setTimeout(resolve, 400));
        await shot(page, SHOTS, "desktop-25-campaign-preview", {
          fullPage: false,
        });
        await page.keyboard.press("Escape");

        await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2 });
        await goto(
          page,
          BASE,
          `/campaigns/${campaignId}`,
          '[data-testid="campaign-detail"]',
        );
        await page.waitForSelector('[data-testid="campaign-variant-table"]', {
          timeout: 15_000,
        });
        await shot(page, SHOTS, "mobile-07-campaign-detail");
        const mobileOverflow = await page.evaluate(
          () => document.documentElement.scrollWidth - window.innerWidth,
        );
        assert(
          mobileOverflow <= 1,
          `移动端活动详情横向溢出 ${mobileOverflow}px`,
        );
        await page.setViewport({ width: 1440, height: 900, deviceScaleFactor: 1 });

        const detail = await api(API, `/api/campaigns/${campaignId}`);
        assert(detail.status === 200, "活动详情失败");
        assert(
          Array.isArray(detail.data.variants) &&
            detail.data.variants.length >= 2,
          "A/B 变体统计缺失",
        );

        // Retry-failed must only re-queue; it must never move the campaign to
        // running (one click used to start real sends).
        retryEmail = `e2e.retry.${stamp}@example.com`;
        const retryCompany = await api(API, "/api/companies", {
          method: "POST",
          body: JSON.stringify({
            name: "重试安全·演示",
            email: retryEmail,
            description: "E2E retry safety",
          }),
        });
        assert(retryCompany.status === 201, "创建重试测试公司失败");
        retryCompanyId = retryCompany.data.id;
        const retryCampaign = await api(API, "/api/campaigns", {
          method: "POST",
          body: JSON.stringify({
            name: "重试安全校验",
            company_ids: [retryCompanyId],
            template_ids: [ready[0].id],
            ab_mode: "random",
            daily_limit: 1,
            interval_seconds: 45,
            dry_run: false,
          }),
        });
        assert(retryCampaign.status === 201, "创建重试测试活动失败");
        retryCampaignId = retryCampaign.data.id;
        const retryPrepared = await api(
          API,
          `/api/campaigns/${retryCampaignId}/prepare`,
          { method: "POST" },
        );
        assert(
          retryPrepared.status === 200 && retryPrepared.data.prepared === 1,
          "重试测试活动准备失败",
        );
        const retryRecords = await api(
          API,
          `/api/campaigns/${retryCampaignId}/records?page_size=10`,
        );
        const retryRecord = (retryRecords.data?.items || [])[0];
        assert(retryRecord, "重试测试缺少邮件记录");
        const markedFailed = await api(
          API,
          `/api/emails/records/${retryRecord.id}`,
          {
            method: "PUT",
            body: JSON.stringify({ status: "failed" }),
          },
        );
        assert(markedFailed.status === 200, "标记测试记录失败未成功");
        const retried = await api(
          API,
          `/api/campaigns/${retryCampaignId}/retry-failed`,
          { method: "POST" },
        );
        assert(
          retried.status === 200 &&
            retried.data.status !== "running" &&
            retried.data.status !== "failed",
          "重试失败自动进入了发送状态",
        );
      } finally {
        if (retryCampaignId != null) {
          await api(API, `/api/campaigns/${retryCampaignId}`, {
            method: "DELETE",
          });
        }
        if (retryEmail != null) {
          const found = await api(
            API,
            `/api/contacts?search=${encodeURIComponent(retryEmail)}&page_size=10`,
          );
          for (const contact of found.data?.items || []) {
            if (contact.email === retryEmail) {
              await api(API, `/api/contacts/${contact.id}`, {
                method: "DELETE",
              });
            }
          }
        }
        if (retryCompanyId != null) {
          await api(API, `/api/companies/${retryCompanyId}`, {
            method: "DELETE",
          });
        }
        if (campaignId != null) {
          await api(API, `/api/campaigns/${campaignId}`, { method: "DELETE" });
        }
        for (const email of contactEmails) {
          const found = await api(
            API,
            `/api/contacts?search=${encodeURIComponent(email)}&page_size=10`,
          );
          for (const contact of found.data?.items || []) {
            if (contact.email === email) {
              await api(API, `/api/contacts/${contact.id}`, {
                method: "DELETE",
              });
            }
          }
        }
        for (const companyId of companyIds) {
          await api(API, `/api/companies/${companyId}`, { method: "DELETE" });
        }
      }
    });

    await step("控制台与网络错误检查", async () => {
      assert(consoleIssues.length === 0, `发现 ${consoleIssues.length} 条错误：${consoleIssues.slice(0, 3).join(" | ")}`);
    });
  } finally {
    await browser.close();
    await cleanup();
  }

  const passed = results.filter((item) => item.ok).length;
  const failed = results.length - passed;
  console.log(`\n结果：${passed}/${results.length} 通过`);
  for (const item of results.filter((entry) => !entry.ok)) {
    console.log(` - ${item.name}: ${item.error}`);
  }
  if (consoleIssues.length) {
    console.log(`\n浏览器错误（${consoleIssues.length}）：`);
    consoleIssues.slice(0, 10).forEach((issue) => console.log(` - ${issue}`));
  }
  process.exitCode = failed > 0 ? 1 : 0;
}

async function cleanupExtraWidgets() {
  const widgets = await api(API, "/api/widgets");
  for (const widget of widgets.data?.items || []) {
    if (widget.widget_type === "note" && !baselineWidgetIds.has(widget.id)) {
      await api(API, `/api/widgets/${widget.id}`, { method: "DELETE" });
    }
  }
}

async function cleanupContactFixture() {
  const search = await api(
    API,
    `/api/contacts?search=${encodeURIComponent(createdContactEmail)}&page_size=10`,
  );
  for (const contact of search.data?.items || []) {
    if (contact.email !== createdContactEmail) continue;
    const records = await api(
      API,
      `/api/emails/records?contact_id=${contact.id}&page_size=100`,
    );
    for (const record of records.data?.items || []) {
      await api(API, `/api/emails/records/${record.id}`, { method: "DELETE" });
    }
    await api(API, `/api/contacts/${contact.id}`, { method: "DELETE" });
  }
}

async function cleanup() {
  try {
    await cleanupExtraWidgets();
    await cleanupContactFixture();
    console.log("已清理 E2E 创建的临时联系人/邮件/模块");
  } catch (error) {
    console.log(`清理失败（可手动处理）：${error.message}`);
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
