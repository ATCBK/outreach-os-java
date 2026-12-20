# -*- coding: utf-8 -*-
"""Assemble the course report docx for 启程 Outreach OS (Java / 轨道 B).

Usage (from the repository root or anywhere):
    python docs/build_report.py

Steps:
  1. collect data from the repo / verification records / screenshots (report_data)
  2. generate diagrams, charts and mobile crops into docs/_preview/report_img (report_figures)
  3. write the docx: cover -> TOC field -> 摘要 -> chapters 1-12 -> 截图 -> 附录 A-E -> 参考文献
  4. write docs/report_stats.json (docx paragraph / table / image counts + all key numbers)

Idempotent: re-running regenerates the docx from the current repository state.
"""
from __future__ import annotations

import json
import sys
import zipfile
from pathlib import Path

DOCS = Path(__file__).resolve().parent
sys.path.insert(0, str(DOCS))

import report_data  # noqa: E402
import report_figures  # noqa: E402
import report_part1  # noqa: E402
import report_part2  # noqa: E402
import report_part3  # noqa: E402
import report_part4  # noqa: E402
import report_part5  # noqa: E402
from report_style import Report  # noqa: E402

OUT_DOCX = DOCS / "报告_启程OutreachOS_智能求职外联系统_结课项目.docx"
OUT_STATS = DOCS / "report_stats.json"

COVER_TITLE = "启程 Outreach OS（智能求职外联系统）结课项目报告"
COVER_SUBTITLE = "——基于 Spring Boot + Spring MVC + MyBatis + Next.js 的智能求职外联系统"
COVER_LINES = [
    "编制单位：信阳学院 · 人工智能专业",
    "作者：滕昌保（学号 241411040124）",
    "申报轨道：轨道 B（AI 辅助开发）",
    "Git 仓库：https://github.com/ATCBK/outreach-os-java",
    "编制日期：2026 年 12 月",
    "文档版本：V1.0　　密级：内部",
]

REAL_INTRO = (
    "本套截图在「真实业务数据」下拍摄：数据库 outreach_os_real 中的数据全部通过后端公开接口写入——1 份真实上传并由 PDFBox 解析的简历 PDF（滕昌保-简历.pdf）、"
    "4 位真实联系人（张敏 / 商汤科技、李航 / 智谱AI、王雪 / 月之暗面、陈立 / 阶跃星辰）与发信活动自动生成的 2 位招聘团队联系人、"
    "6 封由模板生成并经真实大模型润色的邮件记录（草稿 1、已生成 2、已发送 1、已回复 1、面试邀约 1）、4 家经真实 AI 评估的公司、1 个 dry-run 发信活动与 228 家种子公司。"
    "拍摄脚本 frontend/scripts/shoot-real.mjs 为只读操作，14/14 步通过。"
)
DEMO_INTRO = (
    "本套截图由端到端验收脚本 frontend/scripts/e2e.mjs 在演示数据模式下同步拍摄（数据库 outreach_os_demo，先调用 /api/dev/seed-demo 载入 6 位演示联系人、2 份演示简历、5 封演示邮件）。"
    "脚本在真实 Chrome 中逐页点击、断言并截图，19/19 步通过，覆盖工作台编辑、写邮件、模板库、跟进、公司库、发信活动 dry-run、设置中心、深色模式与移动端。"
)


def screenshot_section(r, d, version, heading, intro, captions, prefix):
    from pathlib import Path
    shots_dir = DOCS / "shots" / version
    files = sorted(shots_dir.glob("*.png"))
    r.h2(heading)
    r.p(intro)
    desktop = [f for f in files if f.name.startswith("desktop-")]
    mobile = [f for f in files if f.name.startswith("mobile-")]
    r.p(f"本套共 {len(files)} 张：桌面端（1440×900，长页面为整页截图）{len(desktop)} 张，移动端（390×844，2 倍像素密度）{len(mobile)} 张。"
        "所有截图均由脚本在真实浏览器中实时截取，未做任何拼接或修图；移动端长图在报告中只展示首屏（宽 390 CSS 像素）以便阅读，完整长图见提交包。每张截图下方配有简短说明。")
    for f in desktop:
        cap = captions.get(f.name, f.stem)
        r.figure(f, f"{prefix} {cap}", width_cm=15.2)
    for f in mobile:
        cap = captions.get(f.name, f.stem)
        crop = d["_fig"]["mobile"].get(f"{version}/{f.name}")
        img = crop if crop is not None else f
        r.figure(img, f"{prefix} {cap}（移动端首屏）", width_cm=7.2)


def build():
    d = report_data.collect()
    d["_fig"] = report_figures.build_all(d)

    r = Report()
    r.cover(COVER_TITLE, COVER_SUBTITLE, COVER_LINES)
    r.toc_page()
    r.start_body()

    report_part1.build(r, d)   # 摘要, 1 项目概述, 2 业务需求与场景, 3 技术架构与目录结构
    report_part2.build(r, d)   # 4 数据库设计, 5 后端设计与实现
    report_part3.build(r, d)   # 6 前端设计与交互, 7 智能特性, 8 发信调度与自动化规则, 9 环境配置与运行指南
    report_part4.build(r, d)   # 10 测试与验收, 11 风险与遗留问题, 12 结论与下一步

    # 13 系统运行截图: real-business version first, then demo version
    r.h1("13　系统运行截图")
    r.p(
        "本章给出两套功能截图：13.1 为真实业务数据下的界面（推荐先看），13.2 为演示数据模式下端到端验收脚本同步截取的界面，两套合并覆盖了首页（工作台）与全部核心业务操作界面。"
        "截图对应课程要求的「相关功能截图」部分，也回答了「系统实际长什么样、数据从哪来」：所有数字与列表都来自后端真实接口。"
    )
    screenshot_section(r, d, "real-version", "13.1　真实业务版界面截图", REAL_INTRO, report_part4.REAL_CAPTIONS, "真实业务版")
    screenshot_section(r, d, "demo-version", "13.2　演示数据版界面截图", DEMO_INTRO, report_part4.DEMO_CAPTIONS, "演示数据版")

    report_part5.build(r, d)   # 附录 A-E, 参考文献

    r.save(OUT_DOCX)

    # ---- stats for independent cross-check
    from docx import Document
    doc = Document(str(OUT_DOCX))
    paras = [p.text for p in doc.paragraphs]
    heads = [(p.style.name, p.text) for p in doc.paragraphs if p.style.name.startswith("Heading")]
    rels = [rel for rel in doc.part.rels.values() if "image" in rel.reltype]
    stats = {
        "docx": OUT_DOCX.name,
        "docx_bytes": OUT_DOCX.stat().st_size,
        "docx_mb": round(OUT_DOCX.stat().st_size / 1024 / 1024, 2),
        "paragraphs": len(paras),
        "non_empty_paragraphs": sum(1 for t in paras if t.strip()),
        "tables": len(doc.tables),
        "inline_images": len(doc.inline_shapes),
        "image_parts": len(rels),
        "figure_captions": len(r.fig_caps),
        "table_captions": len(r.tab_caps),
        "headings": {"h1": sum(1 for s, _ in heads if s == "Heading 1"), "h2": sum(1 for s, _ in heads if s == "Heading 2"),
                     "h3": sum(1 for s, _ in heads if s == "Heading 3")},
        "heading_list": [t for _, t in heads],
        "sections": len(doc.sections),
        "has_toc_field": any("TOC" in p._p.xml for p in doc.paragraphs[:40]),
        "has_footer_page_field": "PAGE" in doc.sections[-1].footer._element.xml,
        "abstract_chars": next((len(t) for t in paras if t.startswith("本报告介绍")), 0),
    }
    stats["checks"] = {
        "table_captions_eq_tables": stats["table_captions"] == stats["tables"],
        "figure_captions_eq_images": stats["figure_captions"] == stats["inline_images"],
        "tables_ge_12": stats["tables"] >= 12,
        "images_ge_25": stats["inline_images"] >= 25,
        "paragraphs_ge_150": stats["paragraphs"] >= 150,
    }
    d.pop("_fig", None)
    d["report_json"] = stats
    OUT_STATS.write_text(json.dumps(d, ensure_ascii=False, indent=2), encoding="utf-8")
    print(json.dumps(stats, ensure_ascii=False, indent=1))
    return stats


if __name__ == "__main__":
    build()
