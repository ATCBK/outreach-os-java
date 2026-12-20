# -*- coding: utf-8 -*-
"""Assemble the course delivery folder and zip.

Layout (inside D:\\Project_building\\JavaClass\\241411040124_滕昌保_启程OutreachOS_轨道B\\):

  README.md                         提交包说明
  01_项目源码/outreach-os-java/     源码（无 node_modules/.next/target/.git/.env/data/mysql 数据）
      backend/, frontend/, scripts/, docs/ (报告生成脚本、SQL 源、验证记录、截图), README.md, PLAN.md
  02_数据库SQL/                     01_schema.sql, 02_init_data.sql, README.md
  03_项目报告/                      报告_启程OutreachOS_智能求职外联系统_结课项目.docx
  04_演示与截图/界面截图/演示数据版/  32 张
  04_演示与截图/界面截图/真实业务版/  33 张
  04_演示与截图/运行记录/            JUnit / 环境 / SQL 导入 / 真实数据集 / 运行日志

Excluded everywhere: node_modules, .next, target, .git, .idea, .vscode, backend/.env, backend/data,
__pycache__, *.log (except docs/verification/logs), *.tsbuildinfo, .DS_Store, Thumbs.db.
"""
from __future__ import annotations

import json
import os
import shutil
import sys
import zipfile
from pathlib import Path

REPO = Path(__file__).resolve().parents[1]
BASE = REPO.parent
NAME = "241411040124_滕昌保_启程OutreachOS_轨道B"
OUT = BASE / NAME
ZIP = BASE / (NAME + ".zip")

EXCLUDE_DIRS = {"node_modules", ".next", "target", ".git", ".idea", ".vscode", "__pycache__", "data", ".pytest_cache", "mysql_data", "%LocalAppData%"}
EXCLUDE_FILES = {".env", ".env.local", ".secret_key", "tsconfig.tsbuildinfo", ".DS_Store", "Thumbs.db", "next-env.d.ts.bak"}
EXCLUDE_SUFFIX = (".log", ".pyc", ".tmp")


def ignore(dirpath, names):
    out = set()
    for n in names:
        p = Path(dirpath) / n
        if p.is_dir() and n in EXCLUDE_DIRS:
            out.add(n)
        elif p.is_file() and (n in EXCLUDE_FILES or n.endswith(EXCLUDE_SUFFIX)):
            out.add(n)
    return out


def copytree(src: Path, dst: Path, extra_ignore=None):
    def _ignore(dirpath, names):
        res = ignore(dirpath, names)
        if extra_ignore:
            res |= extra_ignore(Path(dirpath), names)
        return res
    shutil.copytree(src, dst, ignore=_ignore, dirs_exist_ok=True)


README_TEMPLATE = """# 提交包说明 — 启程 Outreach OS（智能求职外联系统）

- 课程：《智能系统开发》期末大作业
- 姓名：滕昌保　学号：241411040124　班级/专业：人工智能 2028 届
- 作品名称：启程 Outreach OS（智能求职外联系统）
- 开发模式申报：**轨道 B（AI 辅助开发）**
- Git 仓库地址：`https://github.com/ATCBK/outreach-os-java`（本地分阶段提交；公开仓库以实际推送后的地址为准）
- 技术栈：后端 Spring Boot 3.2.5 + Spring MVC + MyBatis + MySQL；前端 Next.js 16 + React 19 + TypeScript + Tailwind CSS v4

## 包内目录

| 目录 / 文件 | 内容 |
|---|---|
| `01_项目源码/outreach-os-java/` | 完整前后端源码（`backend/` Spring Boot 后端、`frontend/` Next.js 前端、`scripts/` 启动脚本、`docs/` 报告生成脚本与验证记录）、`README.md`、`PLAN.md` |
| `02_数据库SQL/` | `01_schema.sql`（10 张表建表语句）、`02_init_data.sql`（基础初始化数据：档案、A–F 模板、跟进模板、9 个默认模块、4 条默认规则、228 家公司种子、设置占位）、`README.md` |
| `03_项目报告/` | `报告_启程OutreachOS_智能求职外联系统_结课项目.docx`（含基本信息与开发模式申报、系统概述与创意亮点、技术架构与目录结构、核心代码与设计说明、环境配置与运行指南、两套真实运行截图及全部附录） |
| `04_演示与截图/界面截图/演示数据版/` | 演示数据模式下自动截取的界面截图（{n_demo} 张） |
| `04_演示与截图/界面截图/真实业务版/` | 真实业务数据（真实简历 PDF、真实公司/联系人、AI 润色邮件、AI 公司评估）下自动截取的界面截图（{n_real} 张） |
| `04_演示与截图/运行记录/` | JUnit 测试结果、e2e 验收说明、环境版本、SQL 导入验证、真实库数据快照、后端/前端运行日志 |

## 快速启动（详见 01_项目源码/outreach-os-java/README.md 与报告第 9 章）

```bash
# 1) 导入数据库（MySQL 8.0+）
mysql -u root -p -e "CREATE DATABASE outreach_os DEFAULT CHARSET utf8mb4 COLLATE utf8mb4_unicode_ci;"
mysql -u root -p outreach_os < 02_数据库SQL/01_schema.sql
mysql -u root -p outreach_os < 02_数据库SQL/02_init_data.sql

# 2) 启动后端（JDK 17+，Maven 3.9+）
cd 01_项目源码/outreach-os-java/backend
# 按需设置 DB_URL / DB_USER / DB_PASSWORD（默认 jdbc:mysql://127.0.0.1:3307/outreach_os，账号 outreach / outreach_dev_2026）
mvn -DskipTests package
java -jar target/outreach-os-backend-1.0.0.jar --server.port=8001

# 3) 启动前端（Node.js 20+）
cd ../frontend
npm install
NEXT_PUBLIC_API_URL=http://127.0.0.1:8001 npx next dev -p 3000
```

浏览器打开 <http://127.0.0.1:3000>。本工具为本地单用户应用，无登录页；写请求由首次启动自动生成的 API Token 与 Origin 校验保护。

## 测试与验收（实测）

- JUnit 5 集成测试：7 个测试类，68 个测试，0 失败 0 错误（`mvn test`，独立测试库 `outreach_os_junit`）
- 端到端验收（Puppeteer 真实浏览器 + 真实后端）：19/19 步骤通过，零控制台/网络错误
- 真实业务版截图脚本：14/14 步骤通过
- SQL 干净导入验证：空库导入 01 + 02 后启动后端，行数与哈希与种子库一致，接口正常
- 真实 SMTP 登录与真实 AI 调用（生成/润色/公司评估）已实测通过；无 Key 时自动规则降级

## 说明

1. 压缩包内不含 `node_modules`、`target`、`.next`、`.idea`、`.git` 等依赖/构建产物，也不含任何真实密钥（`backend/.env`、SMTP 授权码、AI Key、API Token）。
2. 原对照产品 `ai-job-outreach`（FastAPI + SQLite）未做任何修改；本项目为独立仓库。
3. 报告中的目录域（TOC）为 Word 域，首次打开时按提示更新域（或右键目录 → 更新域）即可显示页码。
"""


def main():
    if OUT.exists():
        shutil.rmtree(OUT)
    OUT.mkdir(parents=True)

    src = OUT / "01_项目源码" / "outreach-os-java"
    # backend (no target/data/.env)
    copytree(REPO / "backend", src / "backend")
    # frontend (no node_modules/.next/.env.local)
    copytree(REPO / "frontend", src / "frontend")
    # scripts, top-level docs
    copytree(REPO / "scripts", src / "scripts")
    for name in ("README.md", "PLAN.md", "CONVENTIONS.md", ".gitignore"):
        shutil.copy2(REPO / name, src / name)
    # docs: report scripts + sql source + verification + screenshots (docs/verification/logs allowed)
    docs_dst = src / "docs"
    docs_dst.mkdir(parents=True)
    for item in (REPO / "docs").iterdir():
        if item.name in ("_preview",) or item.name in EXCLUDE_DIRS:
            continue
        if item.is_dir():
            if item.name == "verification":
                # logs are delivered under 04_演示与截图/运行记录/运行日志 (copied explicitly below)
                copytree(item, docs_dst / item.name, extra_ignore=lambda d, n: {x for x in n if (x == "logs" and str(d).endswith("verification")) or (x.endswith(".log") and "logs" not in str(d))})
            else:
                copytree(item, docs_dst / item.name)
        else:
            if item.suffix in (".py", ".docx", ".json", ".md"):
                shutil.copy2(item, docs_dst / item.name)

    # 02 SQL
    sql_dst = OUT / "02_数据库SQL"
    sql_dst.mkdir()
    shutil.copy2(REPO / "docs" / "sql" / "01_schema.sql", sql_dst / "01_schema.sql")
    shutil.copy2(REPO / "docs" / "sql" / "02_init_data.sql", sql_dst / "02_init_data.sql")
    (sql_dst / "README.md").write_text(
        "# 数据库 SQL 说明\n\n"
        "| 文件 | 内容 |\n|---|---|\n"
        "| `01_schema.sql` | 建表脚本：10 张表（profile / widgets / app_settings / resumes / companies / contacts / email_templates / campaigns / email_records / automation_rules），utf8mb4，InnoDB，含索引与外键。与 `backend/src/main/resources/db/schema.sql` 一致。 |\n"
        "| `02_init_data.sql` | 基础初始化数据：个人档案 1 条、A–F 六种策略模板 + 自动跟进模板（7 条）、默认工作台模块 9 个、自动化规则默认值 4 条、应用设置占位 3 条（不含任何密钥；`api_token` 为占位符，首次启动自动替换为随机值）、公司种子线索 228 家。 |\n\n"
        "## 导入方式\n\n"
        "```bash\n"
        "mysql -u root -p -e \"CREATE DATABASE outreach_os DEFAULT CHARSET utf8mb4 COLLATE utf8mb4_unicode_ci;\"\n"
        "mysql -u root -p outreach_os < 01_schema.sql\n"
        "mysql -u root -p outreach_os < 02_init_data.sql\n"
        "```\n\n"
        "导入后直接启动后端即可（首次启动会补齐缺失的种子并生成 API Token）。\n"
        "也可以只创建空库：后端 `SchemaInitializer` 会自动执行建表脚本，`StartupSeeder` 自动补齐全部种子数据。\n",
        encoding="utf-8",
    )

    # 03 report
    rep_dst = OUT / "03_项目报告"
    rep_dst.mkdir()
    report = REPO / "docs" / "报告_启程OutreachOS_智能求职外联系统_结课项目.docx"
    if not report.exists():
        print("ERROR: report docx missing:", report)
        sys.exit(1)
    shutil.copy2(report, rep_dst / report.name)

    # 04 screenshots
    demo = OUT / "04_演示与截图" / "界面截图" / "演示数据版"
    real = OUT / "04_演示与截图" / "界面截图" / "真实业务版"
    copytree(REPO / "docs" / "shots" / "demo-version", demo)
    copytree(REPO / "docs" / "shots" / "real-version", real)
    logs = OUT / "04_演示与截图" / "运行记录"
    logs.mkdir(parents=True)
    for name in ("junit-results.json", "environment.json", "sql-import-check.json", "real-dataset.json"):
        shutil.copy2(REPO / "docs" / "verification" / name, logs / name)
    # run logs: copy explicitly (the generic EXCLUDE_SUFFIX strips *.log, so copytree alone yields an empty folder)
    logs_dst = logs / "运行日志"
    logs_dst.mkdir(parents=True, exist_ok=True)
    for lf in sorted((REPO / "docs" / "verification" / "logs").glob("*.log")):
        shutil.copy2(lf, logs_dst / lf.name)
    # e2e & screenshot run summary (written by lead)
    for extra in ("e2e-acceptance.md", "screenshot-manifest.md"):
        p = REPO / "docs" / "verification" / extra
        if p.exists():
            shutil.copy2(p, logs / extra)
    # copy screenshots index into 04 root
    n_demo = len(list(demo.glob("*.png")))
    n_real = len(list(real.glob("*.png")))

    # top README
    (OUT / "README.md").write_text(README_TEMPLATE.format(n_demo=n_demo, n_real=n_real), encoding="utf-8")

    # zip
    if ZIP.exists():
        ZIP.unlink()
    count = 0
    with zipfile.ZipFile(ZIP, "w", zipfile.ZIP_DEFLATED, compresslevel=6) as zf:
        for root, dirs, files in os.walk(OUT):
            for f in files:
                full = Path(root) / f
                arc = Path(NAME) / full.relative_to(OUT)
                zf.write(full, arc.as_posix())
                count += 1
    size_mb = ZIP.stat().st_size / 1024 / 1024
    total_mb = sum(p.stat().st_size for p in OUT.rglob("*") if p.is_file()) / 1024 / 1024
    print(json.dumps({"out": str(OUT), "zip": str(ZIP), "zip_files": count, "zip_mb": round(size_mb, 2),
                      "folder_mb": round(total_mb, 2), "demo_shots": n_demo, "real_shots": n_real}, ensure_ascii=False))


if __name__ == "__main__":
    main()
