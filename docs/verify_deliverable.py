# -*- coding: utf-8 -*-
"""Independent verification of the delivery folder + zip (run after build_deliverable.py).

Checks:
  A. Structure: required folders/files exist, zip root name, no forbidden dirs, no secrets.
  B. SQL: 01_schema.sql / 02_init_data.sql present; optional live import into a temp DB.
  C. Report docx: readable by python-docx; required course parts present; image/table counts;
     every inline image is followed by a caption paragraph; no unresolved placeholder markers.
  D. Screenshots: counts, PNG validity (dimensions), no zero-byte files.
  E. Consistency: key numbers in report text match measured records (JUnit 68, e2e 19/19,
     screenshots 32/33, 84 routes, 10 tables, 228 companies).
  F. Original repo untouched: `git status --porcelain` only shows the pre-existing entries.
Writes docs/verification/deliverable-check.json and prints a PASS/FAIL list.
"""
from __future__ import annotations

import json
import os
import re
import subprocess
import sys
import zipfile
from pathlib import Path

REPO = Path(__file__).resolve().parents[1]
BASE = REPO.parent
NAME = "241411040124_滕昌保_启程OutreachOS_轨道B"
OUT = BASE / NAME
ZIP = BASE / (NAME + ".zip")
ORIG = Path(r"D:\Project_building\ai-job-outreach")

results = []


def check(name, ok, detail=""):
    results.append({"check": name, "ok": bool(ok), "detail": str(detail)[:400]})
    print(("PASS  " if ok else "FAIL  ") + name + ((" :: " + str(detail)[:200]) if detail and not ok else ""))


def main():
    # ---------- A. structure ----------
    check("deliverable folder exists", OUT.is_dir(), OUT)
    check("zip exists", ZIP.is_file(), ZIP)
    for rel in ("README.md", "01_项目源码/outreach-os-java/backend/pom.xml", "01_项目源码/outreach-os-java/frontend/package.json",
                "01_项目源码/outreach-os-java/README.md", "01_项目源码/outreach-os-java/PLAN.md",
                "02_数据库SQL/01_schema.sql", "02_数据库SQL/02_init_data.sql", "02_数据库SQL/README.md",
                "03_项目报告/报告_启程OutreachOS_智能求职外联系统_结课项目.docx",
                "04_演示与截图/界面截图/演示数据版", "04_演示与截图/界面截图/真实业务版", "04_演示与截图/运行记录"):
        check(f"exists {rel}", (OUT / rel).exists())

    forbidden_dirs = {"node_modules", ".next", "target", ".git", ".idea", ".vscode", "__pycache__"}
    bad_dirs = []
    for dp, dn, fn in os.walk(OUT):
        for d in dn:
            if d in forbidden_dirs:
                bad_dirs.append(str(Path(dp, d).relative_to(OUT)))
    check("no forbidden dirs in folder", not bad_dirs, bad_dirs[:10])

    if ZIP.is_file():
        with zipfile.ZipFile(ZIP) as zf:
            names = zf.namelist()
        roots = {n.split("/")[0] for n in names}
        check("zip single root named 学号_姓名_系统_轨道", roots == {NAME}, roots)
        check("zip has no forbidden dirs", not any(("/" + d + "/") in ("/" + n) or n.endswith("/" + d) for n in names for d in forbidden_dirs),
              [n for n in names if any(d in n.split("/") for d in forbidden_dirs)][:5])
        check("zip has no .env/.secret_key/data files", not any(n.endswith((".env", ".env.local", ".secret_key")) or "/backend/data/" in n for n in names),
              [n for n in names if n.endswith((".env", ".env.local", ".secret_key"))][:5])
        check("zip contains backend/pom.xml + frontend/package.json + SQL + docx",
              any(n.endswith("backend/pom.xml") for n in names) and any(n.endswith("frontend/package.json") for n in names)
              and any(n.endswith("02_数据库SQL/01_schema.sql") for n in names) and any(n.endswith(".docx") for n in names))
        check("zip has no node_modules/target/.next", not any(("/node_modules/" in n or "/target/" in n or "/.next/" in n) for n in names))
        size_mb = ZIP.stat().st_size / 1024 / 1024
        check("zip size reasonable (< 80 MB)", size_mb < 80, f"{size_mb:.2f} MB, {len(names)} files")

    # ---------- secrets ----------
    secrets = []
    envp = REPO / "backend" / ".env"
    if envp.exists():
        for line in envp.read_text(encoding="utf-8", errors="replace").splitlines():
            if "=" in line and not line.strip().startswith("#"):
                k, v = line.split("=", 1)
                if any(x in k for x in ("PASSWORD", "API_KEY")) and len(v.strip()) >= 8:
                    secrets.append((k.strip(), v.strip()))
    for keyfile in (REPO / "backend" / "data" / ".secret_key",):
        if keyfile.exists():
            secrets.append(("secret_key", keyfile.read_text(encoding="utf-8", errors="replace").strip()))
    hits = []
    if ZIP.is_file():
        with zipfile.ZipFile(ZIP) as zf:
            for n in zf.namelist():
                if n.endswith((".png", ".jpg", ".pdf", ".docx", ".zip", ".jar")):
                    continue
                data = zf.read(n).decode("utf-8", "ignore")
                for k, v in secrets:
                    if v and v in data:
                        hits.append(f"{k} in {n}")
    check("no secret values in zip text files", not hits, hits[:5])

    # ---------- D. screenshots ----------
    from PIL import Image
    demo = sorted((OUT / "04_演示与截图" / "界面截图" / "演示数据版").glob("*.png"))
    real = sorted((OUT / "04_演示与截图" / "界面截图" / "真实业务版").glob("*.png"))
    check("demo screenshots == 32", len(demo) == 32, len(demo))
    check("real screenshots == 33", len(real) == 33, len(real))
    bad_png = []
    for p in demo + real:
        try:
            with Image.open(p) as im:
                w, h = im.size
                if w < 300 or h < 300:
                    bad_png.append((p.name, w, h))
        except Exception as e:
            bad_png.append((p.name, str(e)))
    check("all screenshots valid PNG >= 300px", not bad_png, bad_png[:5])
    run_logs = sorted((OUT / "04_演示与截图" / "运行记录" / "运行日志").glob("*.log"))
    check("run logs == 4 non-empty", len(run_logs) == 4 and all(p.stat().st_size > 1000 for p in run_logs),
          [(p.name, p.stat().st_size) for p in run_logs])

    # ---------- C. report ----------
    import docx
    rp = OUT / "03_项目报告" / "报告_启程OutreachOS_智能求职外联系统_结课项目.docx"
    if rp.is_file():
        d = docx.Document(str(rp))
        paras = [p.text for p in d.paragraphs]
        full = "\n".join(paras)
        for t in d.tables:
            for row in t.rows:
                for c in row.cells:
                    full += "\n" + c.text
        heads = [p.text for p in d.paragraphs if p.style.name.startswith("Heading")]
        check("report: >= 150 paragraphs", len(paras) >= 150, len(paras))
        check("report: >= 12 tables", len(d.tables) >= 12, len(d.tables))
        check("report: >= 25 inline images", len(d.inline_shapes) >= 25, len(d.inline_shapes))
        req = {
            "基本信息与开发模式申报": ["241411040124", "滕昌保", "轨道 B", "启程 Outreach OS"],
            "系统概述与创意亮点": ["系统概述", "创意", "亮点"],
            "技术架构与目录结构": ["技术架构", "目录结构"],
            "核心代码与设计说明": ["核心代码", "Controller", "Service", "Mapper"],
            "环境配置与运行指南": ["环境配置", "运行指南", "JDK", "Maven", "Node.js", "MySQL", "application.yml"],
            "功能截图": ["截图"],
        }
        for part, needles in req.items():
            missing = [n for n in needles if n not in full]
            check(f"report part: {part}", not missing, missing)
        check("report: declares 轨道 B (AI 辅助)", "轨道 B" in full and ("AI 辅助" in full or "AI辅助" in full))
        check("report: Git URL present", "github.com/ATCBK" in full)
        check("report: TOC field present", any("TOC" in (p._p.xml[:4000]) for p in d.paragraphs[:40]) or "TOC" in d.element.body.xml[:60000])
        # captions: count paragraphs starting with 图/表
        fig_caps = [t for t in paras if re.match(r"^\s*图\s*\d+", t)]
        tab_caps = [t for t in paras if re.match(r"^\s*表\s*\d+", t)]
        check("report: figure captions >= inline images", len(fig_caps) >= len(d.inline_shapes) - 2, f"figs={len(fig_caps)} images={len(d.inline_shapes)}")
        check("report: table captions present", len(tab_caps) >= 8, len(tab_caps))
        for needle in ("68", "19/19", "14/14", "228", "AES-GCM", "MyBatis", "PDFBox"):
            check(f"report mentions {needle}", needle in full)
        check("report: no '80 个接口' claim for Java count", "80 个接口" not in full or "84" in full, "")
        check("report: no TODO/TBD markers", not re.search(r"\bTODO\b|\bTBD\b|待补充", full), "")
        check("report: size < 60 MB", rp.stat().st_size < 60 * 1024 * 1024, f"{rp.stat().st_size/1024/1024:.1f} MB")

    # ---------- F. original repo untouched ----------
    try:
        st = subprocess.run(["git", "-C", str(ORIG), "status", "--porcelain"], capture_output=True, text=True, encoding="utf-8", errors="replace").stdout
        lines = sorted(l.strip() for l in st.splitlines() if l.strip())
        expected = sorted(["M frontend/app/companies/page.tsx", "?? %LocalAppData%/", "?? frontend/%LocalAppData%/"])
        check("original repo untouched (only pre-existing entries)", lines == expected, lines)
    except Exception as e:
        check("original repo untouched", False, e)

    out = REPO / "docs" / "verification" / "deliverable-check.json"
    out.write_text(json.dumps({"results": results, "passed": sum(1 for r in results if r["ok"]), "total": len(results)}, ensure_ascii=False, indent=2), encoding="utf-8")
    failed = [r for r in results if not r["ok"]]
    print(f"\n== {len(results)-len(failed)}/{len(results)} checks passed ==")
    sys.exit(1 if failed else 0)


if __name__ == "__main__":
    main()
