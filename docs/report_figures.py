# -*- coding: utf-8 -*-
"""Diagram + derived-image generation for the report.

All outputs go to docs/_preview/report_img/ (not part of the delivered folder;
docs/build_deliverable.py skips docs/_preview). Diagrams are drawn with
matplotlib; charts use numbers from report_data.collect(); mobile screenshots
are cropped to the first viewport so they stay legible in print.
"""
from __future__ import annotations

from pathlib import Path

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt  # noqa: E402
from matplotlib.patches import FancyArrowPatch, FancyBboxPatch  # noqa: E402
from PIL import Image  # noqa: E402

DOCS = Path(__file__).resolve().parent
REPO = DOCS.parent
OUT = DOCS / "_preview" / "report_img"
SHOTS = DOCS / "shots"

# neutral, restrained palette (same blue family as the product accent #2b7fff)
INK = "#1f2937"
MUTED = "#6b7280"
ACCENT = "#2b7fff"
ACCENT_SOFT = "#e8f1ff"
GREY_SOFT = "#f3f4f6"
BORDER = "#c7cdd6"
GREEN = "#1f9d6b"
GREEN_SOFT = "#e6f6ef"
AMBER = "#b45309"
AMBER_SOFT = "#fdf3e1"
RED = "#c2410c"
RED_SOFT = "#fdeee7"
WHITE = "#ffffff"

plt.rcParams["font.sans-serif"] = ["Microsoft YaHei", "SimHei", "DejaVu Sans"]
plt.rcParams["axes.unicode_minus"] = False


def _box(ax, x, y, w, h, text, fc=GREY_SOFT, ec=BORDER, fs=8.5, color=INK, bold=False, lw=1.0, align="center"):
    patch = FancyBboxPatch((x, y), w, h, boxstyle="round,pad=0,rounding_size=0.8",
                           linewidth=lw, edgecolor=ec, facecolor=fc, zorder=2)
    ax.add_patch(patch)
    ax.text(x + w / 2, y + h / 2, text, ha="center", va="center", fontsize=fs, color=color,
            fontweight="bold" if bold else "normal", zorder=3, linespacing=1.35)
    return patch


def _arrow(ax, x1, y1, x2, y2, color=MUTED, lw=1.1, style="-|>", dashed=False, rad=0.0, label=None,
           label_xy=None, fs=7.5, label_color=None):
    ls = (0, (3, 2)) if dashed else "-"
    a = FancyArrowPatch((x1, y1), (x2, y2), arrowstyle=style, mutation_scale=10, color=color,
                        linewidth=lw, linestyle=ls, connectionstyle=f"arc3,rad={rad}", zorder=1,
                        shrinkA=0, shrinkB=0)
    ax.add_patch(a)
    if label:
        lx, ly = label_xy if label_xy else ((x1 + x2) / 2, (y1 + y2) / 2)
        ax.text(lx, ly, label, ha="center", va="center", fontsize=fs, color=label_color or color,
                bbox=dict(boxstyle="round,pad=0.18", fc="white", ec="none", alpha=0.92), zorder=4)
    return a


def _canvas(w, h, xlim=(0, 100), ylim=(0, 100)):
    fig, ax = plt.subplots(figsize=(w, h), dpi=220)
    ax.set_xlim(*xlim)
    ax.set_ylim(*ylim)
    ax.axis("off")
    fig.subplots_adjust(left=0.005, right=0.995, top=0.995, bottom=0.005)
    return fig, ax


def _save(fig, name):
    OUT.mkdir(parents=True, exist_ok=True)
    path = OUT / name
    fig.savefig(path, dpi=220, facecolor="white", bbox_inches="tight", pad_inches=0.06)
    plt.close(fig)
    return path


# --------------------------------------------------------------------------- 1 architecture


def fig_architecture():
    fig, ax = _canvas(10.4, 6.6)
    # frontend layer
    _box(ax, 3, 86, 66, 12,
         "浏览器端 · Next.js 16.3.3（App Router）+ React 19.2.4 + Tailwind CSS v4\n"
         "9 个路由页面 · 85 个组件 · lib/api.ts 统一请求出口（X-Api-Token / 401 自动重试 / 错误解析）",
         fc=ACCENT_SOFT, ec=ACCENT, fs=8.8, bold=False)
    # guard bar
    _box(ax, 3, 73.5, 66, 7.2,
         "GuardFilter（OncePerRequestFilter，最高优先级 +10）\nOrigin 白名单校验 · 写请求 /api/* 校验 X-Api-Token（常量时间比对）",
         fc=AMBER_SOFT, ec=AMBER, fs=8.0)
    # controller
    _box(ax, 3, 59.5, 66, 9.5,
         "web 层 · 15 个 @RestController（84 个路由：82 个 /api/*，另有 / 与 /health）\n"
         "参数校验 · 统一响应 JSON · 异常交给 GlobalExceptionHandler → {\"detail\": …}",
         fc=WHITE, ec=ACCENT, fs=8.4)
    # service
    _box(ax, 3, 44.5, 41, 11.5,
         "service 层 · 24 个 Service\n邮件生成 / 模板 / 状态机 / 活动编排\n规则 / 跟进 / 显著性 / AI / 导入导出 / 解析",
         fc=ACCENT_SOFT, ec=ACCENT, fs=8.2)
    _box(ax, 48, 44.5, 21, 11.5,
         "后台 worker 线程\ncampaign-sender\n每 3 秒 tick\n每 60 秒扫描跟进",
         fc=GREEN_SOFT, ec=GREEN, fs=8.0)
    # mapper
    _box(ax, 3, 31, 66, 9.0,
         "mapper 层 · 10 个 Mapper 接口 + 10 个 MyBatis XML（动态 SQL、useGeneratedKeys、批量 IN 查询）",
         fc=WHITE, ec=BORDER, fs=8.4)
    # db
    _box(ax, 3, 15, 66, 11.0,
         "MySQL 9.0.1（InnoDB · utf8mb4_unicode_ci · DATETIME 本地时间 · 枚举存小写值）\n"
         "outreach_os 库 · 10 张表 · 7 个外键 · 28 个二级/唯一索引 · 138 个字段",
         fc=GREY_SOFT, ec=INK, fs=8.4)
    # vertical arrows
    _arrow(ax, 36, 86, 36, 80.8, color=ACCENT, lw=1.4, label="HTTP / JSON · http://127.0.0.1:8001", label_xy=(36, 83.4))
    _arrow(ax, 36, 73.5, 36, 69.1, color=AMBER, lw=1.4)
    _arrow(ax, 36, 59.5, 36, 56.1, color=ACCENT, lw=1.4)
    _arrow(ax, 23, 44.5, 23, 40.1, color=ACCENT, lw=1.4)
    _arrow(ax, 36, 31, 36, 26.1, color=INK, lw=1.4)
    # external systems (right column)
    _box(ax, 76, 47, 21, 9.5, "SMTP 服务器\n（QQ 邮箱 smtp.qq.com:465 · SSL）\nJakarta Mail", fc=GREEN_SOFT, ec=GREEN, fs=7.8)
    _box(ax, 76, 30, 21, 9.5, "大模型服务\n（OpenAI 兼容接口 /chat/completions\n如 minimax-m3）", fc=AMBER_SOFT, ec=AMBER, fs=7.8)
    _box(ax, 76, 15, 21, 9.5, "本地文件系统\n./data/uploads 简历 PDF\ndata/.secret_key", fc=GREY_SOFT, ec=BORDER, fs=7.8)
    _arrow(ax, 69, 51, 76, 51, color=GREEN, dashed=True, lw=1.2)
    _arrow(ax, 69, 35, 76, 35, color=AMBER, dashed=True, lw=1.2)
    _arrow(ax, 69, 20, 76, 20, color=MUTED, dashed=True, lw=1.2)
    ax.text(72.5, 58.5, "外部依赖", ha="center", fontsize=8.2, color=MUTED)
    ax.text(3, 5.2, "说明：前端只通过 lib/api.ts 访问后端；写请求经 GuardFilter 校验 Origin 与 X-Api-Token 后进入 Controller；"
                    "Service 通过 Mapper 访问 MySQL；只有 CampaignSenderService 的独立守护线程会主动发信。",
            fontsize=7.6, color=MUTED, ha="left")
    return _save(fig, "fig01_architecture.png")


# --------------------------------------------------------------------------- 2 request sequence


def fig_sequence():
    fig, ax = _canvas(10.4, 6.6, ylim=(0, 106))
    actors = [
        ("浏览器\n(写邮件页)", 10),
        ("GuardFilter", 26),
        ("EmailsController\n/api/emails/generate", 44),
        ("EmailService\nEmailGeneratorService", 63),
        ("AiEnhanceHelper", 80),
        ("AI 服务\n(OpenAI 兼容)", 93),
    ]
    top = 94
    bottom = 8
    for name, x in actors:
        fc = ACCENT_SOFT if x < 50 else (AMBER_SOFT if x > 70 else GREY_SOFT)
        ec = ACCENT if x < 50 else (AMBER if x > 70 else BORDER)
        _box(ax, x - 7.2, top, 14.4, 8.5, name, fc=fc, ec=ec, fs=7.4)
        ax.plot([x, x], [bottom, top], color=BORDER, lw=0.9, linestyle=(0, (2, 2)), zorder=0)
    steps = [
        (88, 10, 26, "POST /api/emails/generate（附 X-Api-Token）", ACCENT),
        (83, 26, 44, "Origin + Token 校验通过", MUTED),
        (76, 44, 63, "generate(contact_id, template_id | strategy, custom_variables, …)", ACCENT),
        (64, 63, 80, "enhanceEmail(subject, body, context)（use_ai_enhancement=true）", AMBER),
        (56, 80, 93, "POST {base_url}/chat/completions\nmodel · response_format=json_object · timeout 20s", AMBER),
        (50, 93, 80, "超时 / 报错 / 未配置 → 返回 null（保留模板原文）", AMBER),
        (44, 80, 63, "ai_enhanced=true，ai_provider 记录来源", AMBER),
        (38, 63, 44, "{subject, body, template_used, ai_enhanced, ai_provider}；usage_count + 1", ACCENT),
        (30, 44, 10, "200 OK · JSON（校验失败为 422，detail 给出缺失变量）", ACCENT),
    ]
    for y, x1, x2, label, color in steps:
        _arrow(ax, x1, y, x2, y, color=color, lw=1.2, style="-|>")
        mid = (x1 + x2) / 2
        ax.text(mid, y + 1.3, label, ha="center", va="bottom", fontsize=6.9, color=color, zorder=4,
                bbox=dict(boxstyle="round,pad=0.18", fc="white", ec="none", alpha=0.96))
    ax.text(61.5, 72.4, "① 查联系人、简历、模板；模板停用 → 400；C/D/E 缺个性化变量 → 422", ha="right", va="center",
            fontsize=6.9, color=INK, zorder=4, bbox=dict(boxstyle="round,pad=0.25", fc=GREY_SOFT, ec=BORDER, lw=0.6))
    ax.text(61.5, 69.2, "② render：profile → 自定义变量 → 联系人 → 简历 合并渲染 {{var}}", ha="right", va="center",
            fontsize=6.9, color=INK, zorder=4, bbox=dict(boxstyle="round,pad=0.25", fc=GREY_SOFT, ec=BORDER, lw=0.6))
    ax.plot([61.6, 63], [69.2, 69.2], color=INK, lw=0.8, zorder=3)
    ax.text(3, 3.2, "说明：同一套渲染流程在发信活动 prepare 阶段被 CampaignService 复用（逐公司选模板、渲染、写 queued / generated 记录）。",
            fontsize=7.4, color=MUTED, ha="left")
    return _save(fig, "fig02_sequence.png")


# --------------------------------------------------------------------------- 3 state machine


def fig_state_machine():
    fig, ax = _canvas(10.4, 5.7, xlim=(0, 104), ylim=(0, 105))
    w, h = 12.5, 8.0
    pos = {
        "draft": (1, 86), "generated": (15.5, 86), "queued": (30, 86), "sending": (44.5, 86), "sent": (59, 86),
        "failed": (44.5, 64), "delivered": (59, 64), "undelivered": (75, 64), "bounced": (91, 64),
        "replied": (30, 34), "interview": (46.5, 34), "rejected": (63, 34),
    }
    labels = {
        "draft": ("draft\n草稿", GREY_SOFT, BORDER), "generated": ("generated\n已生成", GREY_SOFT, BORDER),
        "queued": ("queued\n排队中", ACCENT_SOFT, ACCENT), "sending": ("sending\n发送中", ACCENT_SOFT, ACCENT),
        "sent": ("sent\n已发送", GREEN_SOFT, GREEN), "failed": ("failed\n发送失败", RED_SOFT, RED),
        "delivered": ("delivered\n已投递", GREEN_SOFT, GREEN), "undelivered": ("undelivered\n未投递", AMBER_SOFT, AMBER),
        "bounced": ("bounced\n退信", RED_SOFT, RED), "replied": ("replied\n已回复", GREEN_SOFT, GREEN),
        "interview": ("interview\n面试邀约", GREEN_SOFT, GREEN), "rejected": ("rejected\n拒绝", AMBER_SOFT, AMBER),
    }
    for key, (x, y) in pos.items():
        text, fc, ec = labels[key]
        _box(ax, x, y, w, h, text, fc=fc, ec=ec, fs=7.8, bold=True)

    def line(x1, y1, x2, y2, color=MUTED, dashed=False, arrow=True):
        if arrow:
            _arrow(ax, x1, y1, x2, y2, color=color, lw=1.15, dashed=dashed)
        else:
            ax.plot([x1, x2], [y1, y2], color=color, lw=1.15, linestyle=(0, (3, 2)) if dashed else "-", zorder=1)

    def label(x, y, text, color=MUTED, ha="center", fs=7.0):
        ax.text(x, y, text, ha=ha, va="center", fontsize=fs, color=color, zorder=5,
                bbox=dict(boxstyle="round,pad=0.18", fc="white", ec="none", alpha=0.95))

    # main chain (labels above the arrows)
    for a, b, text in (("draft", "generated", "保存草稿"), ("generated", "queued", "进入活动"),
                       ("queued", "sending", "worker 认领"), ("sending", "sent", "SMTP 成功")):
        ax_ = pos[a][0] + w
        bx_ = pos[b][0]
        line(ax_, 90, bx_, 90, color=ACCENT if a in ("queued", "sending") else MUTED)
        label((ax_ + bx_) / 2, 92.6, text, color=ACCENT if a in ("queued", "sending") else MUTED, fs=6.6)
    # generated -> sent: manual mark-sent (dashed arc with clearance above the row)
    _arrow(ax, pos["generated"][0] + w / 2, 94, pos["sent"][0] + w / 2, 94, color=MUTED, dashed=True, lw=1.1, rad=-0.22)
    label((pos["generated"][0] + pos["sent"][0] + w) / 2, 101.6, "人工「标记已发送」（幂等）", color=MUTED)
    # sending -> failed (vertical)
    line(pos["sending"][0] + w / 2, 86, pos["sending"][0] + w / 2, 72, color=RED)
    label(pos["sending"][0] + w / 2 + 1.2, 79, "SMTP 异常", color=RED, ha="left")
    # failed -> queued (orthogonal: left, then up)
    line(pos["failed"][0], 68, 38.25, 68, color=AMBER, arrow=False)
    line(38.25, 68, 38.25, 86, color=AMBER)
    label((pos["failed"][0] + 38.25) / 2, 70.4, "重试失败记录", color=AMBER)
    # sent -> delivered (vertical)
    line(pos["sent"][0] + w / 2, 86, pos["sent"][0] + w / 2, 72, color=GREEN)
    label(pos["sent"][0] + w / 2 + 1.2, 79, "已投递", color=GREEN, ha="left")
    # sent -> undelivered (elbow: down to y=82, right, down into top)
    line(pos["sent"][0] + w / 2 + 4.2, 86, pos["sent"][0] + w / 2 + 4.2, 82.5, color=AMBER, arrow=False)
    line(pos["sent"][0] + w / 2 + 4.2, 82.5, pos["undelivered"][0] + w / 2, 82.5, color=AMBER, arrow=False)
    line(pos["undelivered"][0] + w / 2, 82.5, pos["undelivered"][0] + w / 2, 72, color=AMBER)
    label(76.0, 84.6, "未投递", color=AMBER)
    # sent -> bounced (elbow above the 未投递 line, out to the right column)
    line(pos["sent"][0] + w, 90, pos["bounced"][0] + w / 2, 90, color=RED, arrow=False)
    line(pos["bounced"][0] + w / 2, 90, pos["bounced"][0] + w / 2, 72, color=RED)
    label(89.0, 92.4, "退信", color=RED)
    # delivered -> replied / interview / rejected (fan; stays above the reply row)
    dcx, dby = pos["delivered"][0] + w / 2, pos["delivered"][1]
    for key, color in (("replied", GREEN), ("interview", GREEN), ("rejected", AMBER)):
        tx, ty = pos[key][0] + w / 2, pos[key][1] + h
        _arrow(ax, dcx, dby, tx, ty, color=color, lw=1.15)
    # reply group frame + caption below the boxes
    fw = FancyBboxPatch((26.5, 27.0), 53.5, 25.5, boxstyle="round,pad=0,rounding_size=1.0",
                        linewidth=1.0, edgecolor=GREEN, facecolor="none", linestyle=(0, (4, 2)), zorder=1)
    ax.add_patch(fw)
    ax.text(53.25, 29.4, "回复视图：仅已投递记录可标记（PATCH /api/emails/records/{id}/reply）",
            ha="center", va="center", fontsize=7.0, color=GREEN, zorder=4,
            bbox=dict(boxstyle="round,pad=0.2", fc="white", ec="none"))
    ax.text(2, 19.5,
            "说明：数据库始终保存小写状态值；「投递」与「回复」是两组正交的人工勾选视图（delivery_view / reply_view）。"
            "记录被标记为 replied / interview / rejected 时会写入 reply_checked_at 与 reply_received_at；",
            fontsize=7.3, color=MUTED, ha="left")
    ax.text(2, 15.5,
            "标记已发送幂等：首次写入的 sent_at 不会被覆盖；投递勾选可清除（PATCH delivery 传 clear），回复勾选可重置为 none。",
            fontsize=7.3, color=MUTED, ha="left")
    ax.text(2, 11.5,
            "queued / sending 为活动发送中的在途状态；failed 可在活动详情页「重试失败记录」后重新排队。",
            fontsize=7.3, color=MUTED, ha="left")
    return _save(fig, "fig03_state_machine.png")


# --------------------------------------------------------------------------- 4 ER diagram


def fig_er():
    fig, ax = _canvas(10.6, 8.4, ylim=(0, 106))
    c0, c1, c2 = 1.0, 36.5, 72.0
    w = 26.5
    hh, fh, pad = 4.4, 2.9, 0.8

    def height(n):
        return hh + fh * n + pad

    rows = [  # (column, title, fields) per row; heights are the max of the row
        [(c0, "resumes 简历", ["id PK", "filename / file_path", "parsed_data JSON", "full_name / email", "skills JSON"]),
         (c1, "email_templates 模板", ["id PK", "name UNIQUE", "strategy_type A–F", "template_type", "subject / body_template"]),
         (c2, "profile 个人档案", ["id PK", "full_name / headline", "email / phone", "school / major", "signature"])],
        [(c0, "campaigns 发信活动", ["id PK", "name / status", "template_ids / company_ids", "ab_mode / daily_limit", "resume_id FK", "scheduled_start_at"]),
         (c1, "email_records 邮件记录", ["id PK", "contact_id FK NOT NULL", "template_id FK", "resume_id FK", "campaign_id FK", "parent_record_id FK（自引用）", "status / ai_enhanced / subject / body", "sent_at / followed_up_at"]),
         (c2, "widgets 工作台模块", ["id PK", "widget_type / title", "config JSON", "position / span", "visible"])],
        [(c0, "contacts 联系人", ["id PK", "name / title / email", "company / company_id FK", "category / tags", "merged_from / is_demo"]),
         (c1, "companies 公司", ["id PK", "name UNIQUE", "email / city", "priority / category", "analysis JSON"]),
         (c2, "app_settings 设置", ["id PK", "key UNIQUE", "value TEXT（密钥加密）"])],
        [(c0, "automation_rules 规则", ["id PK", "rule_type / scope", "config JSON", "enabled"])],
    ]
    gap = 2.6
    tops = []
    y = 105.0
    for row in rows:
        tops.append(y)
        y -= max(height(len(r[2])) for r in row) + gap

    def draw(x, top, title, fields):
        h = height(len(fields))
        _box(ax, x, top - h, w, h, "", fc=WHITE, ec=BORDER, lw=1.0)
        ax.add_patch(FancyBboxPatch((x, top - hh), w, hh, boxstyle="round,pad=0,rounding_size=0.8",
                                    fc=ACCENT_SOFT, ec=BORDER, lw=1.0, zorder=2))
        ax.text(x + w / 2, top - hh / 2, title, ha="center", va="center", fontsize=8.2, color=INK, fontweight="bold", zorder=3)
        for i, f in enumerate(fields):
            ax.text(x + 1.0, top - hh - 0.5 - fh * (i + 0.5), f, ha="left", va="center", fontsize=7.0,
                    color=ACCENT if "FK" in f else INK, zorder=3)

    for row, top in zip(rows, tops):
        for x, title, fields in row:
            draw(x, top, title, fields)

    def label(x, y, text, color=ACCENT):
        ax.text(x, y, text, ha="center", va="center", fontsize=6.9, color=color, zorder=5,
                bbox=dict(boxstyle="round,pad=0.22", fc="white", ec="none", alpha=0.95))

    # 1. campaigns.resume_id -> resumes (same column, vertical)
    _arrow(ax, c0 + 6, tops[1], c0 + 6, tops[0] - height(5), color=ACCENT, lw=1.1)
    ax.text(c0 + 7.4, (tops[1] + tops[0] - height(5)) / 2, "resume_id → resumes", ha="left", va="center", fontsize=6.9, color=ACCENT)

    # 2. email_records.template_id -> email_templates (same column, vertical)
    _arrow(ax, c1 + 13, tops[1], c1 + 13, tops[0] - height(5), color=ACCENT, lw=1.1)
    ax.text(c1 + 14.4, (tops[1] + tops[0] - height(5)) / 2, "template_id → email_templates", ha="left", va="center", fontsize=6.9, color=ACCENT)

    # 3. email_records.campaign_id -> campaigns
    _arrow(ax, c1, tops[1] - 9.0, c0 + w, tops[1] - 14.0, color=ACCENT, lw=1.1)
    label((c0 + w + c1) / 2, tops[1] - 8.4, "campaign_id → campaigns")

    # 4. email_records.contact_id -> contacts
    _arrow(ax, c1, tops[1] - 17.5, c0 + w, tops[2] - 1.0, color=ACCENT, lw=1.1)
    label((c0 + w + c1) / 2, tops[1] - 16.9, "contact_id → contacts")

    # 5. contacts.company_id -> companies
    _arrow(ax, c0 + w, tops[2] - 7.0, c1, tops[2] - 7.0, color=ACCENT, lw=1.1)
    label((c0 + w + c1) / 2, tops[2] - 4.6, "company_id → companies")

    # legend (row 4, columns 1-2)
    lx, ly, lh = c1, tops[3], height(4)
    _box(ax, lx, ly - lh, 98.5 - lx, lh, "", fc=GREY_SOFT, ec=BORDER, lw=0.9)
    lines = [
        "外键关系（7 个）",
        "email_records.contact_id → contacts.id（RESTRICT）",
        "email_records.template_id → email_templates.id（SET NULL）",
        "email_records.resume_id → resumes.id（SET NULL）",
        "email_records.campaign_id → campaigns.id（SET NULL）",
        "email_records.parent_record_id → email_records.id（自引用，SET NULL）",
        "contacts.company_id → companies.id（SET NULL）；campaigns.resume_id → resumes.id（SET NULL）",
    ]
    for i, ln in enumerate(lines):
        ax.text(lx + 1.4, ly - 2.3 - i * 2.05, ln, ha="left", va="center", fontsize=7.0,
                color=INK if i == 0 else MUTED, fontweight="bold" if i == 0 else "normal", zorder=3)

    ax.text(1.0, 2.4,
            "说明：10 张表、138 个字段、28 个二级 / 唯一索引（含 3 个唯一索引）；JSON 字段（config / parsed_data / analysis 等）以文本存储，由 Service 层解析。"
            "is_demo 用于演示数据与真实业务数据隔离，可一键清除演示数据而不影响真实记录。",
            fontsize=7.4, color=MUTED, ha="left")
    return _save(fig, "fig04_er.png")


# --------------------------------------------------------------------------- 5 worker flow


def fig_worker():
    fig, ax = _canvas(10.2, 7.0)
    cx = 36
    w = 40
    def node(y, text, fc=GREY_SOFT, ec=BORDER, h=6.4, x=cx - w / 2, ww=w, fs=8.0, bold=False):
        _box(ax, x, y, ww, h, text, fc=fc, ec=ec, fs=fs, bold=bold)
    node(92, "campaign-sender 守护线程启动（scheduleWithFixedDelay，每 3 秒）", fc=ACCENT_SOFT, ec=ACCENT)
    node(82, "遍历 status = running 的活动（按 id 升序）")
    node(72, "dry-run？", fc=AMBER_SOFT, ec=AMBER)
    node(62, "SMTP 已配置？发送时段内？未到定时开始时间？", fc=AMBER_SOFT, ec=AMBER)
    node(52, "活动 / 全局每日上限未达？", fc=AMBER_SOFT, ec=AMBER)
    node(42, "取队首 queued 记录 → 先置为 sending（认领）", fc=ACCENT_SOFT, ec=ACCENT)
    node(32, "跨活动去重：该联系人是否已有其他在途/已发记录？", fc=AMBER_SOFT, ec=AMBER)
    node(22, "SmtpClientService.sendMail（正文 + 简历 PDF 附件，超时 20 秒）", fc=ACCENT_SOFT, ec=ACCENT)
    node(12, "成功 → sent + sent_at；异常 → failed + 脱敏错误信息", fc=GREEN_SOFT, ec=GREEN, h=6.0)
    node(3.2, "活动无 queued/sending → completed；否则等待下一轮（间隔 = max(活动间隔, 配置间隔)）", h=6.0)
    for y1, y2 in ((92, 88.4), (82, 78.4), (72, 68.4), (62, 58.4), (52, 48.4), (42, 38.4), (32, 28.4), (22, 18.0), (12, 9.2)):
        _arrow(ax, cx, y1, cx, y2, color=MUTED, lw=1.2)
    side = [
        (72, "是 → completed", GREEN, 6),
        (62, "否 → 暂停 / 记录 last_error\n不在窗口 → 本轮跳过", AMBER, 6),
        (52, "是 → 暂停并写明原因\n「每日发送上限已达，明日再启动」", AMBER, 6),
        (32, "是 → failed\n「该联系人已有其他触达记录」", RED, 6),
    ]
    for y, text, color, fs in side:
        _arrow(ax, cx + w / 2, y + 3.2, 62, y + 3.2, color=color, lw=1.0, dashed=True)
        ax.text(62.8, y + 3.2, text, ha="left", va="center", fontsize=7.2, color=color)
    ax.text(3, 0.2, "说明：一轮 tick 全局只发一封邮件（发送成功后 sleep 活动间隔并结束本轮）；每次 tick 后每满 60 秒调用一次 FollowUpService.runFollowUpPass 生成自动跟进。",
            fontsize=7.2, color=MUTED, ha="left")
    return _save(fig, "fig05_worker.png")


# --------------------------------------------------------------------------- 6 rules resolution


def fig_rules():
    fig, ax = _canvas(10.2, 3.6)
    _box(ax, 2, 38, 24, 44, "代码内置默认值\ndefaults()\n\nfollow_up: 30 天 / 自然日 / 1 次\nsend_window: 09:00–18:00 / 仅工作日\ndaily_limit: 20\nsignificance: α = 0.05",
         fc=GREY_SOFT, ec=BORDER, fs=7.8)
    _box(ax, 34, 38, 24, 44, "全局规则\nscope = global\n（automation_rules 表）\n\n设置页「自动化规则」写入\nPUT /api/automation-rules",
         fc=ACCENT_SOFT, ec=ACCENT, fs=7.8)
    _box(ax, 66, 38, 24, 44, "活动级覆盖\nscope = campaign:<id>\n\n同一 rule_type 仅覆盖\n指定的字段，其余继承",
         fc=AMBER_SOFT, ec=AMBER, fs=7.8)
    _arrow(ax, 26, 60, 34, 60, color=ACCENT, lw=1.4)
    _arrow(ax, 58, 60, 66, 60, color=ACCENT, lw=1.4)
    ax.text(30, 64.5, "覆盖", ha="center", fontsize=7.4, color=ACCENT)
    ax.text(62, 64.5, "覆盖", ha="center", fontsize=7.4, color=ACCENT)
    _box(ax, 34, 3, 56, 22, "生效配置 effective(rule_type, campaignId)\n→ CampaignSenderService · FollowUpService · CampaignsController.significance",
         fc=GREEN_SOFT, ec=GREEN, fs=7.8)
    _arrow(ax, 78, 38, 78, 25, color=GREEN, lw=1.4)
    return _save(fig, "fig06_rules.png")


# --------------------------------------------------------------------------- 7 frontend IA


def fig_frontend_ia():
    fig, ax = _canvas(10.4, 6.0)
    _box(ax, 2, 52, 17, 38, "AppShell\n侧边导航 + 顶栏\n深色模式切换\n移动端抽屉导航\n\nThemeProvider\nlocalStorage\noutreach-theme",
         fc=ACCENT_SOFT, ec=ACCENT, fs=7.8, bold=False)
    _box(ax, 23, 86, 74, 7.6, "工作区", fc=GREY_SOFT, ec=BORDER, fs=8.6, bold=True)
    _box(ax, 23, 76.5, 74, 7.0, "/ 工作台（9 个默认 Widget，可增删、排序、编辑；12 种模块类型）", fc=WHITE, ec=BORDER, fs=7.6)
    _box(ax, 23, 64.5, 74, 7.6, "求职", fc=GREY_SOFT, ec=BORDER, fs=8.6, bold=True)
    left_items = ["/resumes 简历库", "/contacts 联系人", "/companies 公司库", "/emails 写邮件 · 邮件记录"]
    right_items = ["/templates 模板库", "/campaigns 发信活动", "/campaigns/[id] 活动详情", "/tracking 跟进"]
    for i, it in enumerate(left_items):
        _box(ax, 23, 56.5 - i * 8.2, 36, 6.8, it, fc=WHITE, ec=BORDER, fs=7.5)
    for i, it in enumerate(right_items):
        _box(ax, 61, 56.5 - i * 8.2, 36, 6.8, it, fc=WHITE, ec=BORDER, fs=7.5)
    _box(ax, 23, 21.5, 74, 7.6, "系统", fc=GREY_SOFT, ec=BORDER, fs=8.6, bold=True)
    _box(ax, 23, 12.0, 74, 7.6, "/settings 设置：个人档案 · 发信配置 · 自动化规则 · 模块管理 · AI 与数据", fc=WHITE, ec=BORDER, fs=7.5)
    _arrow(ax, 19, 71, 23, 89, color=ACCENT, lw=1.0)
    _arrow(ax, 19, 71, 23, 68, color=ACCENT, lw=1.0)
    _arrow(ax, 19, 71, 23, 25, color=ACCENT, lw=1.0)
    ax.text(3.0, 45.0,
            "共享数据层：\n\nlib/api.ts\n统一请求出口\n· ensureApiToken\n  /api/bootstrap\n  缓存 api_token\n· 写请求附\n  X-Api-Token\n· 401 自动重试一次\n· detail → ApiError\n\nlib/use-async.ts\nuseAsync(loader)\n  → data / loading /\n    error / reload\nuseDebouncedValue\n  (300 ms)\n\nlib/types.ts\n与后端契约一致的\nTS 类型（状态、\n策略、规则、活动）\n\n页面内局部状态为主，\n不使用全局状态库。",
            fontsize=7.0, color=INK, ha="left", va="top", linespacing=1.42)
    return _save(fig, "fig07_frontend_ia.png")


# --------------------------------------------------------------------------- charts


def chart_backend_lines(java):
    pk = [(k, v["lines"], v["files"]) for k, v in java["packages"].items() if v["files"] > 0]
    pk.sort(key=lambda t: t[1])
    names = [f"{k}（{n} 个）" for k, _, n in pk]
    vals = [v for _, v, _ in pk]
    fig, ax = plt.subplots(figsize=(8.6, 4.2), dpi=220)
    bars = ax.barh(names, vals, color=ACCENT, height=0.58)
    for b, v in zip(bars, vals):
        ax.text(v + 60, b.get_y() + b.get_height() / 2, str(v), va="center", fontsize=8.5, color=INK)
    ax.set_xlabel("Java 源文件行数", fontsize=8.5, color=MUTED)
    ax.tick_params(labelsize=8.5, colors=INK)
    ax.set_xlim(0, max(vals) * 1.16)
    for s in ("top", "right"):
        ax.spines[s].set_visible(False)
    ax.spines["left"].set_color(BORDER)
    ax.spines["bottom"].set_color(BORDER)
    ax.grid(axis="x", color="#e5e7eb", lw=0.6)
    ax.set_axisbelow(True)
    fig.tight_layout()
    return _save(fig, "fig08_backend_lines.png")


def chart_real_status(real):
    recs = real.get("records", [])
    order = ["draft", "generated", "queued", "sending", "sent", "delivered", "undelivered", "bounced", "replied", "interview", "rejected", "failed"]
    label = {"draft": "草稿", "generated": "已生成", "queued": "排队中", "sending": "发送中", "sent": "已发送", "delivered": "已投递",
             "undelivered": "未投递", "bounced": "退信", "replied": "已回复", "interview": "面试邀约", "rejected": "拒绝", "failed": "发送失败"}
    counts = {}
    for r in recs:
        counts[r["status"]] = counts.get(r["status"], 0) + 1
    items = [(label[k], counts[k]) for k in order if counts.get(k)]
    fig, ax = plt.subplots(figsize=(8.6, 3.4), dpi=220)
    bars = ax.bar([i[0] for i in items], [i[1] for i in items], color=ACCENT, width=0.5)
    for b, (_, v) in zip(bars, items):
        ax.text(b.get_x() + b.get_width() / 2, v + 0.06, str(v), ha="center", fontsize=9, color=INK)
    ax.set_ylabel("记录数", fontsize=8.5, color=MUTED)
    ax.set_ylim(0, max(v for _, v in items) + 1)
    ax.tick_params(labelsize=8.5, colors=INK)
    for s in ("top", "right"):
        ax.spines[s].set_visible(False)
    ax.spines["left"].set_color(BORDER)
    ax.spines["bottom"].set_color(BORDER)
    ax.grid(axis="y", color="#e5e7eb", lw=0.6)
    ax.set_axisbelow(True)
    fig.tight_layout()
    return _save(fig, "fig09_real_status.png")


def chart_junit(junit):
    suites = junit.get("suites", [])
    fig, ax = plt.subplots(figsize=(8.6, 3.4), dpi=220)
    short = {"Campaigns": "活动", "ContactsCompanies": "联系人公司", "ExportAndDemo": "导出演示",
             "RulesAndFollowUp": "规则跟进", "SecurityAndBootstrap": "安全启动",
             "TemplatesAndEmails": "模板邮件", "WidgetsDashboardProfile": "工作台档案"}
    names = [short.get(s["class"].split(".")[-1].replace("Test", ""), s["class"].split(".")[-1]) for s in suites]
    tests = [s["tests"] for s in suites]
    fig_width = 8.6
    bars = ax.bar(names, tests, color=ACCENT, width=0.55)
    for b, t in zip(bars, tests):
        ax.text(b.get_x() + b.get_width() / 2, t + 0.15, str(t), ha="center", fontsize=9, color=INK)
    ax.set_ylabel("测试方法数", fontsize=8.5, color=MUTED)
    ax.set_ylim(0, max(tests) + 2)
    ax.tick_params(labelsize=8.8, colors=INK)
    for s in ("top", "right"):
        ax.spines[s].set_visible(False)
    ax.spines["left"].set_color(BORDER)
    ax.spines["bottom"].set_color(BORDER)
    ax.grid(axis="y", color="#e5e7eb", lw=0.6)
    ax.set_axisbelow(True)
    fig.tight_layout()
    return _save(fig, "fig10_junit.png")


# --------------------------------------------------------------------------- mobile crops


def mobile_crops():
    """Crop each 780-wide mobile screenshot to its first viewport (top 1688 px,
    i.e. 390×844 CSS px at 2x) so it stays legible at 7 cm width."""
    out = {}
    for version in ("real-version", "demo-version"):
        d = SHOTS / version
        for f in sorted(d.glob("mobile-*.png")):
            im = Image.open(f).convert("RGB")
            w, h = im.size
            crop_h = min(h, 1688)
            im2 = im.crop((0, 0, w, crop_h))
            OUT.mkdir(parents=True, exist_ok=True)
            name = f"crop_{version}_{f.stem}.png"
            path = OUT / name
            im2.save(path, optimize=True)
            out[f"{version}/{f.name}"] = path
    return out


def build_all(data):
    paths = {}
    paths["architecture"] = fig_architecture()
    paths["sequence"] = fig_sequence()
    paths["state_machine"] = fig_state_machine()
    paths["er"] = fig_er()
    paths["worker"] = fig_worker()
    paths["rules"] = fig_rules()
    paths["frontend_ia"] = fig_frontend_ia()
    paths["backend_lines"] = chart_backend_lines(data["java"])
    paths["real_status"] = chart_real_status(data["real_dataset"])
    paths["junit"] = chart_junit(data["junit"])
    paths["mobile"] = mobile_crops()
    return paths


if __name__ == "__main__":
    import report_data
    d = report_data.collect()
    p = build_all(d)
    print({k: (str(v) if not isinstance(v, dict) else len(v)) for k, v in p.items()})
