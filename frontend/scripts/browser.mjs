// Shared Puppeteer helpers for acceptance tests and screenshots.
import fs from "node:fs";
import path from "node:path";
import puppeteer from "puppeteer";

const CANDIDATES = [
  process.env.CHROME_PATH,
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
].filter(Boolean);

export function resolveChrome() {
  const found = CANDIDATES.find((candidate) => fs.existsSync(candidate));
  if (!found) {
    throw new Error(
      "未找到 Chrome/Edge。设置 CHROME_PATH 环境变量后重试。",
    );
  }
  return found;
}

export async function launch() {
  return puppeteer.launch({
    executablePath: resolveChrome(),
    headless: true,
    args: ["--no-sandbox", "--disable-dev-shm-usage", "--lang=zh-CN"],
    defaultViewport: { width: 1440, height: 900, deviceScaleFactor: 1 },
  });
}

export function watchPage(page, issues) {
  page.on("pageerror", (error) => {
    issues.push(`pageerror: ${error.message}`);
  });
  page.on("console", (message) => {
    if (message.type() === "error") {
      const text = message.text();
      if (!text.includes("favicon") && !text.includes("404")) {
        issues.push(`console: ${text}`);
      }
    }
  });
  page.on("requestfailed", (request) => {
    const failure = request.failure()?.errorText || "";
    if (failure.includes("ERR_ABORTED")) return;
    if (request.url().includes("favicon")) return;
    issues.push(`requestfailed: ${request.url()} ${failure}`);
  });
}

export async function goto(page, baseUrl, route, waitFor) {
  await page.goto(`${baseUrl}${route}`, {
    waitUntil: "domcontentloaded",
    timeout: 30_000,
  });
  if (waitFor) {
    await page.waitForSelector(waitFor, { timeout: 25_000 });
  }
  // Let client-side data settle and fonts paint.
  await new Promise((resolve) => setTimeout(resolve, 900));
}

export async function shot(page, dir, name, options = {}) {
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, `${name}.png`);
  await page.screenshot({ path: file, fullPage: options.fullPage ?? true });
  return file;
}

export async function waitForText(page, text, timeout = 15_000) {
  await page.waitForFunction(
    (needle) => document.body?.innerText.includes(needle),
    { timeout },
    text,
  );
}

export async function clickByText(page, text, selector = "button, a") {
  const clicked = await page.evaluate(
    ({ needle, css }) => {
      const elements = Array.from(document.querySelectorAll(css));
      const match = elements.find(
        (el) =>
          el.textContent?.replace(/\s+/g, " ").trim().includes(needle) &&
          !el.hasAttribute("disabled") &&
          el.getAttribute("aria-disabled") !== "true",
      );
      if (!match) return false;
      match.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
      return true;
    },
    { needle: text, css: selector },
  );
  if (!clicked) throw new Error(`未找到可点击元素：“${text}”`);
  await new Promise((resolve) => setTimeout(resolve, 500));
}

export async function fill(page, selector, value) {
  await page.waitForSelector(selector, { timeout: 10_000 });
  await page.click(selector, { clickCount: 3 });
  await page.keyboard.press("Backspace");
  await page.type(selector, value, { delay: 12 });
}

export async function selectOption(page, selector, value) {
  await page.waitForSelector(selector, { timeout: 10_000 });
  const matched = await page.select(selector, value);
  if (!matched.length) {
    throw new Error(`下拉框 ${selector} 中不存在选项 ${value}`);
  }
  await new Promise((resolve) => setTimeout(resolve, 350));
}

export async function clickTestId(page, testId) {
  await page.waitForSelector(`[data-testid="${testId}"]`, { timeout: 15_000 });
  await page.click(`[data-testid="${testId}"]`);
  await new Promise((resolve) => setTimeout(resolve, 450));
}

export async function expectVisible(page, selector, label) {
  const visible = await page
    .waitForSelector(selector, { timeout: 15_000 })
    .then(() => true)
    .catch(() => false);
  if (!visible) throw new Error(`预期可见但未出现：${label || selector}`);
}

export async function expectText(page, text, label) {
  try {
    await waitForText(page, text);
  } catch {
    throw new Error(`预期文案未出现：${label || text}`);
  }
}

let apiToken = null;

async function resolveToken(baseUrl) {
  if (apiToken !== null) return apiToken;
  const bootstrap = await fetch(`${baseUrl}/api/bootstrap`);
  apiToken = bootstrap.ok ? (await bootstrap.json()).api_token || "" : "";
  return apiToken;
}

export async function api(baseUrl, route, options = {}) {
  const token = await resolveToken(baseUrl);
  const response = await fetch(`${baseUrl}${route}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      "X-Api-Token": token,
      ...(options.headers || {}),
    },
  });
  const text = await response.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }
  return { status: response.status, data };
}
