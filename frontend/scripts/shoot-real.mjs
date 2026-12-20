// Real-business version screenshot run: real browser, real backend (outreach_os_real).
// Read-only: it never creates, edits or deletes business records.
// Usage: BASE_URL=http://127.0.0.1:3001 API_URL=http://127.0.0.1:8001 \
//        SHOTS_DIR=../docs/shots/real-version node scripts/shoot-real.mjs
import path from "node:path";
import {
  clickByText,
  clickTestId,
  expectText,
  expectVisible,
  goto,
  launch,
  selectOption,
  shot,
  waitForText,
  watchPage,
} from "./browser.mjs";

const BASE = process.env.BASE_URL || "http://127.0.0.1:3001";
const API = process.env.API_URL || "http://127.0.0.1:8001";
const SHOTS = process.env.SHOTS_DIR
  ? path.resolve(process.env.SHOTS_DIR)
  : path.resolve(process.cwd(), "../docs/shots/real-version");

const results = [];
const consoleIssues = [];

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

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function main() {
  console.log("== Outreach OS real-business screenshots ==");
  console.log(`frontend ${BASE}`);
  console.log(`backend  ${API}`);
  console.log(`shots    ${SHOTS}`);

  // Guard: the backend must be serving the real-business database, not demo rows.
  const snapshot = await (await fetch(`${API}/api/dashboard/snapshot`)).json();
  const stats = snapshot.stats || {};
  assert(stats.contacts >= 4 && stats.emails_total >= 4, "真实业务库数据不足");
  const contacts = await (await fetch(`${API}/api/contacts?page_size=50`)).json();
  const demoContacts = (contacts.items || []).filter((c) => c.is_demo);
  assert(demoContacts.length === 0, "真实业务库中不应有演示联系人");
  const records = await (await fetch(`${API}/api/emails/records?page_size=50`)).json();
  const demoRecords = (records.items || []).filter((r) => r.is_demo);
  assert(demoRecords.length === 0, "真实业务库中不应有演示邮件");
  console.log(
    `real data: contacts=${stats.contacts} emails=${stats.emails_total} companies=${stats.companies} resumes=${stats.resumes}`,
  );

  const browser = await launch();
  const page = await browser.newPage();
  await page.setViewport({ width: 1440, height: 900, deviceScaleFactor: 1 });
  page.setDefaultTimeout(25_000);
  watchPage(page, consoleIssues);

  try {
    await step("工作台（真实业务数据）", async () => {
      await goto(page, BASE, "/", '[data-testid="workspace-page"]');
      await expectText(page, "求职脉搏", "工作台脉搏模块");
      await expectVisible(page, '[data-testid="widget-pulse"]', "pulse widget");
      await expectText(page, "本周计划", "便签模块");
      await sleep(800);
      await shot(page, SHOTS, "desktop-01-workspace");
    });

    await step("工作台编辑模式", async () => {
      await clickTestId(page, "edit-workspace");
      await sleep(600);
      await shot(page, SHOTS, "desktop-02-workspace-edit");
      await clickTestId(page, "add-widget");
      await expectVisible(page, '[data-testid="add-widget-note"]', "便签模块入口");
      await sleep(400);
      await shot(page, SHOTS, "desktop-03-add-widget", { fullPage: false });
      await page.keyboard.press("Escape");
      await sleep(400);
      await clickTestId(page, "edit-workspace");
      await sleep(300);
    });

    await step("简历库", async () => {
      await goto(page, BASE, "/resumes", '[data-testid="resumes-page"]');
      await expectText(page, "滕昌保", "简历解析姓名");
      await shot(page, SHOTS, "desktop-04-resumes");
    });

    await step("联系人", async () => {
      await goto(page, BASE, "/contacts", '[data-testid="contacts-page"]');
      await expectText(page, "张敏", "真实联系人");
      await shot(page, SHOTS, "desktop-05-contacts");
      await clickTestId(page, "add-contact");
      await expectVisible(page, '[data-testid="contact-form-name"]', "新增联系人表单");
      await sleep(400);
      await shot(page, SHOTS, "desktop-06-contact-form", { fullPage: false });
      await page.keyboard.press("Escape");
      await sleep(400);
    });

    await step("公司库与 AI 评估", async () => {
      await goto(page, BASE, "/companies", '[data-testid="companies-page"]');
      await expectText(page, "公司库", "公司库标题");
      await shot(page, SHOTS, "desktop-07-companies");
      const search = await page.$('[data-testid="company-search"]');
      await search.click({ clickCount: 3 });
      await page.keyboard.press("Backspace");
      await page.type('[data-testid="company-search"]', "智谱", { delay: 30 });
      await sleep(1400);
      await expectText(page, "智谱AI", "搜索命中智谱AI");
      await shot(page, SHOTS, "desktop-08-company-search");
      await page.click('[data-testid="company-analyze"]');
      await expectVisible(page, '[data-testid="company-analysis-dialog"]', "AI 评估对话框");
      // The dialog re-runs the analysis on open (real AI call); wait for the
      // result body ("评估理由") rather than the description text.
      await waitForText(page, "评估理由", 120_000);
      await sleep(1500);
      await shot(page, SHOTS, "desktop-09-company-analysis", { fullPage: false });
      await page.keyboard.press("Escape");
      await sleep(400);
    });

    await step("写邮件（真实联系人与模板）", async () => {
      await goto(page, BASE, "/emails", '[data-testid="emails-page"]');
      await page.waitForSelector('[data-testid="compose-contact"] option');
      const contactValue = await page.$eval('[data-testid="compose-contact"]', (select) => {
        const match = Array.from(select.options).find((option) =>
          option.textContent?.includes("张敏"),
        );
        return match?.value ?? "";
      });
      assert(contactValue, "未找到联系人 张敏");
      await selectOption(page, '[data-testid="compose-contact"]', contactValue);
      await selectOption(page, '[data-testid="compose-strategy"]', "A");
      await sleep(800);
      const templateValue = await page.$eval('[data-testid="compose-template"]', (select) =>
        Array.from(select.options)
          .map((option) => option.value)
          .find((value) => value !== ""),
      );
      if (templateValue) {
        await selectOption(page, '[data-testid="compose-template"]', templateValue);
      }
      await sleep(600);
      await shot(page, SHOTS, "desktop-10-email-compose");
    });

    await step("邮件记录", async () => {
      await goto(page, BASE, "/emails", '[data-testid="emails-page"]');
      await clickByText(page, "邮件记录");
      await sleep(1200);
      await expectText(page, "张敏", "邮件记录联系人");
      await shot(page, SHOTS, "desktop-11-email-outbox");
    });

    await step("跟进追踪与跟进邮件对话框", async () => {
      await goto(page, BASE, "/tracking", '[data-testid="tracking-page"]');
      await expectText(page, "回复率", "追踪统计");
      await expectText(page, "张敏", "追踪记录");
      await sleep(800);
      await shot(page, SHOTS, "desktop-12-tracking");
      await page.click('[aria-label="操作：张敏"]');
      await sleep(500);
      await clickByText(page, "写跟进邮件");
      await expectText(page, "写一封跟进邮件", "跟进邮件对话框");
      await sleep(800);
      await shot(page, SHOTS, "desktop-13-follow-up", { fullPage: false });
      await page.keyboard.press("Escape");
      await sleep(400);
    });

    await step("模板库", async () => {
      await goto(page, BASE, "/templates", '[data-testid="templates-page"]');
      await expectText(page, "直接展示实力", "A 类模板");
      await shot(page, SHOTS, "desktop-14-templates");
      await clickByText(page, "编辑");
      await sleep(800);
      await shot(page, SHOTS, "desktop-15-template-edit", { fullPage: false });
      await page.keyboard.press("Escape");
      await sleep(400);
      await clickTestId(page, "template-create");
      await expectText(page, "新建模板", "新建模板对话框");
      await sleep(400);
      await shot(page, SHOTS, "desktop-16-template-create", { fullPage: false });
      await page.keyboard.press("Escape");
    });

    await step("设置中心五个标签页", async () => {
      await goto(page, BASE, "/settings", '[data-testid="settings-page"]');
      await expectText(page, "个人档案", "设置页标题");
      await sleep(600);
      await shot(page, SHOTS, "desktop-17-settings-profile");
      await clickByText(page, "发信配置");
      await sleep(900);
      await shot(page, SHOTS, "desktop-18-settings-email");
      await clickByText(page, "自动化规则");
      await sleep(900);
      await shot(page, SHOTS, "desktop-19-settings-rules");
      await clickByText(page, "模块管理");
      await sleep(900);
      await shot(page, SHOTS, "desktop-20-settings-modules");
      await clickByText(page, "AI 与数据");
      await sleep(900);
      await shot(page, SHOTS, "desktop-21-settings-ai-data");
    });

    await step("深色模式工作台", async () => {
      await goto(page, BASE, "/", '[data-testid="workspace-page"]');
      await page.click('[aria-label="切换到深色模式"]');
      await page.waitForSelector(".recharts-pie-sector", { timeout: 10_000 });
      await sleep(1400);
      await shot(page, SHOTS, "desktop-22-workspace-dark");
      await page.click('[aria-label="切换到浅色模式"]');
      await sleep(400);
    });

    await step("发信活动列表、详情与预览", async () => {
      await goto(page, BASE, "/campaigns", '[data-testid="campaigns-page"]');
      await expectText(page, "AI Agent 实习", "活动名称");
      await sleep(700);
      await shot(page, SHOTS, "desktop-23-campaigns");
      await clickTestId(page, "new-campaign");
      await expectText(page, "新建发信活动", "新建活动对话框");
      await page.waitForFunction(
        () => !!document.activeElement?.closest('[role="dialog"]'),
        { timeout: 5000 },
      );
      await sleep(400);
      await shot(page, SHOTS, "desktop-24-campaign-create", { fullPage: false });
      await page.keyboard.press("Escape");
      await sleep(400);

      await goto(page, BASE, "/campaigns/1", '[data-testid="campaign-detail"]');
      await page.waitForSelector('[data-testid="campaign-variant-table"]', {
        timeout: 15_000,
      });
      await expectText(page, "A/B", "A/B 变体表");
      await sleep(900);
      await shot(page, SHOTS, "desktop-25-campaign-detail");

      await page.click('[data-testid="campaign-record-row"] button');
      await expectText(page, "邮件内容预览", "邮件预览对话框");
      await expectText(page, "收件人邮箱", "预览收件人");
      await sleep(500);
      await shot(page, SHOTS, "desktop-26-campaign-preview", { fullPage: false });
      await page.keyboard.press("Escape");
    });

    await step("移动端页面", async () => {
      await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2 });
      await goto(page, BASE, "/", '[data-testid="workspace-page"]');
      await shot(page, SHOTS, "mobile-01-workspace");
      await page.click('[aria-label="打开导航"]');
      await sleep(500);
      await shot(page, SHOTS, "mobile-02-nav-drawer", { fullPage: false });
      await page.keyboard.press("Escape");
      await sleep(300);
      await goto(page, BASE, "/emails", '[data-testid="emails-page"]');
      await shot(page, SHOTS, "mobile-03-emails");
      await clickByText(page, "邮件记录");
      await sleep(1000);
      await shot(page, SHOTS, "mobile-04-email-records");
      await goto(page, BASE, "/companies", '[data-testid="companies-page"]');
      await shot(page, SHOTS, "mobile-05-companies");
      await goto(page, BASE, "/settings", '[data-testid="settings-page"]');
      await shot(page, SHOTS, "mobile-06-settings");
      await goto(page, BASE, "/campaigns/1", '[data-testid="campaign-detail"]');
      await page.waitForSelector('[data-testid="campaign-variant-table"]', {
        timeout: 15_000,
      });
      await sleep(600);
      await shot(page, SHOTS, "mobile-07-campaign-detail");

      // Horizontal overflow guard on the main routes.
      for (const check of [
        { route: "/", wait: '[data-testid="workspace-page"]' },
        { route: "/contacts", wait: '[data-testid="contacts-page"]' },
        { route: "/companies", wait: '[data-testid="companies-page"]' },
        { route: "/tracking", wait: '[data-testid="tracking-page"]' },
        { route: "/settings", wait: '[data-testid="settings-page"]' },
      ]) {
        await goto(page, BASE, check.route, check.wait);
        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth - window.innerWidth,
        );
        assert(overflow <= 1, `${check.route} 在 390px 下横向溢出 ${overflow}px`);
      }
    });

    await step("控制台与网络错误检查", async () => {
      assert(consoleIssues.length === 0, `浏览器报错: ${consoleIssues.join(" | ")}`);
    });
  } finally {
    await browser.close();
  }

  const failed = results.filter((r) => !r.ok);
  console.log(`\n== ${results.length - failed.length}/${results.length} steps passed ==`);
  if (failed.length) {
    for (const f of failed) console.log(`  FAIL ${f.name}: ${f.error}`);
    process.exitCode = 1;
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
