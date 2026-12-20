// Visual audit: captures every route at several widths, light + dark.
// Usage: node scripts/audit-shots.mjs <outDir> [tag]
import fs from "node:fs";
import path from "node:path";
import { goto, launch, watchPage } from "./browser.mjs";

const BASE = process.env.BASE_URL || "http://127.0.0.1:3000";
const outDir = path.resolve(process.argv[2] || "../docs/audit");
const tag = process.argv[3] || "shot";
fs.mkdirSync(outDir, { recursive: true });

const ROUTES = process.argv[4]
  ? process.argv[4].split(",")
  : ["/", "/resumes", "/contacts", "/companies", "/emails", "/templates", "/campaigns", "/tracking", "/settings"];

const WIDTHS = (process.env.WIDTHS || "1440,1024,768,390,375").split(",").map(Number);

const browser = await launch();
const issues = [];
for (const route of ROUTES) {
  for (const width of WIDTHS) {
    const page = await browser.newPage();
    watchPage(page, issues);
    await page.setViewport({ width, height: width < 768 ? 844 : 900 });
    await goto(page, BASE, route);
    await new Promise((r) => setTimeout(r, 1200));
    const overflow = await page.evaluate(() => {
      const docW = document.documentElement.clientWidth;
      return {
        scrollW: document.documentElement.scrollWidth,
        docW,
        wide: Array.from(document.querySelectorAll("body *"))
          .filter((el) => {
            const r = el.getBoundingClientRect();
            return r.right > docW + 2 && r.width > 0 && getComputedStyle(el).position !== "fixed";
          })
          .slice(0, 5)
          .map((el) => `${el.tagName.toLowerCase()}.${String(el.className).slice(0, 60)}`),
      };
    });
    if (overflow.scrollW > overflow.docW + 2) {
      console.log(`OVERFLOW ${route} @${width}: ${overflow.scrollW}>${overflow.docW}`, overflow.wide);
    }
    const name = route === "/" ? "workspace" : route.slice(1).replace(/\//g, "-");
    await page.screenshot({ path: path.join(outDir, `${tag}-${name}-${width}.png`), fullPage: width >= 1024 });
    await page.close();
  }
}
console.log("issues:", issues.length, issues.slice(0, 10));
await browser.close();
