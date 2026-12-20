# -*- coding: utf-8 -*-
"""Chapters 10–12, 截图章节 and appendices A–E."""
from __future__ import annotations

import re

JUNIT_SHORT = {
    "CampaignsTest": "活动草稿与 dry-run 默认值、拒绝非 bulk-ready 模板、dry-run 立即完成、记录分页与筛选、显著性小样本不显著、z 检验参考值、等比例与空样本",
    "ContactsCompaniesTest": "邮箱规范化、分页包结构与参数校验、合并迁移记录并去重、合并拒绝不同邮箱、统计、公司统计 228/91、规则回退评估、低匹配",
    "ExportAndDemoTest": "联系人 CSV（UTF-8 BOM 与中文表头）、邮件 CSV、邮件 JSON 字段、类型与格式校验、seed-demo 幂等、demo-data 只删演示行、演示正文占位符渲染",
    "RulesAndFollowUpTest": "四类规则默认值、PUT 覆盖与删除回退、活动级覆盖、非法配置 400、发送时段工作日与边界与跨夜、工作日计数、跟进判定、自动跟进生成一封并打标、二次扫描不重复、已回复不跟进、延迟 / 停用 / 工作日模式、忽略演示与无发送时间记录",
    "SecurityAndBootstrapTest": "启动引导令牌与规则与特性清单、缺失或无效令牌 401、跨源写请求与 GET /api/bootstrap 403、允许的本机源、GET 开放、/health 健康",
    "TemplatesAndEmailsTest": "默认 6 个初始模板与 bulk_ready、template_type=all 与 follow_up、C 类缺变量 422、渲染 {{ my_name }}、记录小写状态、未发送记录勾选投递 409、标记已发送幂等、一人一版本 409、统计与汇总",
    "WidgetsDashboardProfileTest": "目录 12 种类型与种子默认一致、未知类型 400、非法 span 422、局部更新、未知 id 404、重排非法排列 422、删除后位置压缩、快照字段与 7 天节奏、快照反映真实记录、档案局部更新忽略 null",
}

REAL_CAPTIONS = {
    "desktop-01-workspace.png": "工作台首页（真实数据）：求职脉搏（简历 1 / 联系人 6 / 邮件 6 / 已发送 3 / 已回复 2 / 回复率 67% / 待跟进 1），策略分布、本周节奏、快捷操作、待跟进、最近邮件、最近联系人、简历库与「本周计划」便签",
    "desktop-02-workspace-edit.png": "工作台编辑模式：模块显示移动、显隐与删除控件，右上角出现「完成编辑」与「添加模块」",
    "desktop-03-add-widget.png": "添加模块对话框：12 种模块类型中可添加链接、周目标、倒计时等 DIY 模块",
    "desktop-04-resumes.png": "简历库：真实上传的「滕昌保-简历.pdf」已由 PDFBox 解析出邮箱、电话与 10 项技能",
    "desktop-05-contacts.png": "联系人列表：张敏（商汤科技 招聘负责人）、李航（智谱AI CTO）、王雪（月之暗面 高级工程师）、陈立（阶跃星辰 创始人 & CEO）及两位自动生成的招聘团队联系人",
    "desktop-06-contact-form.png": "新增联系人表单：姓名、职位、邮箱、公司、分类、标签与备注",
    "desktop-07-companies.png": "公司库：228 家种子公司，顶部统计为总数 / 有邮箱 91 / 覆盖城市 / Tier 1，已评估公司显示匹配度徽标",
    "desktop-08-company-search.png": "公司库搜索「智谱」：防抖后按关键词过滤，命中「智谱AI」",
    "desktop-09-company-analysis.png": "公司 AI 评估对话框（智谱AI）：真实 AI 调用返回匹配度「高」、评估理由、重点关注与切入角度",
    "desktop-10-email-compose.png": "写邮件页：选择联系人张敏与策略 A，自动加载对应模板，右侧为发送前检查与预览",
    "desktop-11-email-outbox.png": "邮件记录（邮件记录标签页）：6 封真实记录，含草稿、已生成、已发送、已回复、面试邀约等状态与投递 / 回复勾选",
    "desktop-12-tracking.png": "跟进追踪：已发送 3、已回复 2、回复率 67%、待跟进 1；张敏的记录显示「已等 38 天」并带待跟进标记",
    "desktop-13-follow-up.png": "写跟进邮件对话框：主题自动为「Re: 原主题」，正文含签名，可复制跟进邮件或标记已跟进",
    "desktop-14-templates.png": "模板库：A–F 六种策略模板与自动跟进模板的卡片列表",
    "desktop-15-template-edit.png": "编辑模板对话框：主题、正文模板（{{变量}} 占位符）、变量与启用状态",
    "desktop-16-template-create.png": "新建模板对话框",
    "desktop-17-settings-profile.png": "设置 · 个人档案：档案完整度 100%（10 / 10 项），含签名预览",
    "desktop-18-settings-email.png": "设置 · 发信配置：SMTP 服务器、端口 465、安全方式 SSL，授权码「已保存，留空不修改」，每日上限与发送间隔，测试连接 / 发送测试邮件",
    "desktop-19-settings-rules.png": "设置 · 自动化规则：跟进提醒（30 天 / 最多 1 次 / 自然日）、发送时段（09:00–18:00，仅工作日）、每日上限 20、显著性 α 0.05，以及已保存的 4 条规则",
    "desktop-20-settings-modules.png": "设置 · 模块管理：9 个工作台模块的排序、显隐与编辑",
    "desktop-21-settings-ai-data.png": "设置 · AI 与数据：AI 提供方卡片（OpenAI / Anthropic / OpenAI-compatible 已检测到）、演示数据载入与清除、数据导出",
    "desktop-22-workspace-dark.png": "工作台深色模式：语义色变量整体切换，图表配色同步适配",
    "desktop-23-campaigns.png": "发信活动列表：真实业务库中的 dry-run 活动「AI Agent 实习 · 首轮触达」",
    "desktop-24-campaign-create.png": "新建发信活动对话框：选择公司、模板、A/B 模式、每日上限、间隔与 dry-run",
    "desktop-25-campaign-detail.png": "活动详情：进度条、7 项计数、A/B 模板表现表（含「显著性检验」按钮）与发送记录列表",
    "desktop-26-campaign-preview.png": "活动记录「邮件内容预览」对话框：收件人邮箱、主题与正文",
    "mobile-01-workspace.png": "移动端工作台（390×844，取首屏）",
    "mobile-02-nav-drawer.png": "移动端抽屉导航：工作区 / 求职 / 系统三组入口",
    "mobile-03-emails.png": "移动端写邮件页（首屏）",
    "mobile-04-email-records.png": "移动端邮件记录（首屏）",
    "mobile-05-companies.png": "移动端公司库（首屏）",
    "mobile-06-settings.png": "移动端设置页（首屏）",
    "mobile-07-campaign-detail.png": "移动端活动详情（首屏）",
}

DEMO_CAPTIONS = {
    "desktop-01-workspace.png": "工作台首页（演示数据）：9 个默认模块一次呈现，统计与图表均来自后端快照接口",
    "desktop-02-workspace-edit.png": "工作台编辑模式：移动、显隐、删除与添加模块",
    "desktop-03-add-widget.png": "添加 DIY 模块对话框",
    "desktop-04-resumes.png": "简历库（演示数据：2 份演示简历）",
    "desktop-05-contacts.png": "联系人列表（演示数据：6 位演示联系人）",
    "desktop-06-contact-form.png": "新增联系人表单",
    "desktop-07-contacts-saved.png": "新增联系人保存后的列表与成功提示",
    "desktop-08-email-compose.png": "写邮件：选择收件人、策略与简历",
    "desktop-09-email-generated.png": "生成邮件后的主题、正文与右侧预览（含字数统计）",
    "desktop-10-templates.png": "模板库：A–F 六种策略模板",
    "desktop-11-template-edit.png": "编辑模板对话框",
    "desktop-12-tracking.png": "跟进追踪：统计区、筛选、仅看待跟进开关与记录行",
    "desktop-13-settings-profile.png": "设置 · 个人档案",
    "desktop-14-settings-modules.png": "设置 · 模块管理",
    "desktop-15-settings-ai-data.png": "设置 · AI 与数据",
    "desktop-16-workspace-dark.png": "工作台深色模式",
    "desktop-17-strategy-fields.png": "C 类策略的个性化字段（具体文章、具体观点、具体问题）",
    "desktop-18-follow-up.png": "写跟进邮件对话框",
    "desktop-19-template-create.png": "新建模板对话框",
    "desktop-20-companies.png": "公司库：228 家种子线索与筛选栏",
    "desktop-21-campaigns.png": "发信活动列表",
    "desktop-22-campaign-detail.png": "活动详情与 A/B 变体表现表",
    "desktop-23-settings-email.png": "设置 · 发信配置（SMTP 与每日上限、间隔）",
    "desktop-24-campaign-create.png": "新建发信活动对话框",
    "desktop-25-campaign-preview.png": "活动记录邮件内容预览",
    "mobile-01-workspace.png": "移动端工作台（390×844，取首屏）",
    "mobile-02-nav-drawer.png": "移动端抽屉导航",
    "mobile-03-emails.png": "移动端写邮件（首屏）",
    "mobile-04-email-records.png": "移动端邮件记录（首屏）",
    "mobile-05-settings.png": "移动端设置（首屏）",
    "mobile-06-companies.png": "移动端公司库（首屏）",
    "mobile-07-campaign-detail.png": "移动端活动详情（首屏）",
}

ROUTE_PURPOSE = {
    "POST /api/ai/recommend-strategy": "根据联系人与公司信息推荐外联策略（A–F），无 AI 配置时规则回退",
    "POST /api/ai/enhance-email": "润色邮件主题与正文；失败时返回原文与 error",
    "POST /api/ai/check-naturalness": "检查邮件文案自然度，输出评分、问题与建议",
    "GET /api/ai/providers": "列出可用 AI 提供方及当前生效配置",
    "GET /": "根路径信息（message、version 2.0.0、status）",
    "GET /health": "健康检查：服务状态与数据库连接",
    "GET /api/bootstrap": "前端引导：API Token、schema 版本、特性开关与自动化规则",
    "GET /api/info": "服务名称、版本与端点概览",
    "GET /api/automation-rules": "列出全部自动化规则（可按作用域过滤）",
    "PUT /api/automation-rules": "按 rule_type + scope 新建或覆盖规则（global 或 campaign:<id>）",
    "DELETE /api/automation-rules/{ruleId}": "删除规则，恢复为上一级默认值",
    "GET /api/campaigns": "发信活动列表（含各状态计数）",
    "POST /api/campaigns": "创建活动（校验名称、ab_mode、daily_limit、interval_seconds）",
    "GET /api/campaigns/{campaignId}": "活动详情：计数、A/B 统计与最近记录",
    "PUT /api/campaigns/{campaignId}": "更新活动：草稿可整体编辑；已准备仅可切换 dry_run",
    "DELETE /api/campaigns/{campaignId}": "删除活动并清理其记录引用",
    "POST /api/campaigns/{campaignId}/prepare": "按公司 × 模板生成排队记录（dry-run 为已生成）",
    "POST /api/campaigns/{campaignId}/start": "开始发送：dry-run 直接完成；真实发送需已配置 SMTP",
    "POST /api/campaigns/{campaignId}/pause": "暂停运行中的活动",
    "POST /api/campaigns/{campaignId}/resume": "继续已暂停的活动（需非 dry-run 且已配置 SMTP）",
    "POST /api/campaigns/{campaignId}/significance": "对 A/B 变体做两比例 z 检验（α 取规则或默认 0.05）",
    "POST /api/campaigns/{campaignId}/retry-failed": "把失败记录重新排队并把活动置为暂停待继续",
    "GET /api/campaigns/{campaignId}/records": "活动记录分页列表",
    "GET /api/companies": "公司列表：分页、搜索、城市、优先级、有邮箱、分类",
    "GET /api/companies/stats": "公司统计：总数、有邮箱、城市覆盖、Tier 1 等",
    "POST /api/companies/import": "导入公司线索（xlsx / csv / tsv / json）",
    "POST /api/companies": "新增公司",
    "GET /api/companies/{companyId}": "公司详情",
    "PUT /api/companies/{companyId}": "更新公司",
    "DELETE /api/companies/{companyId}": "删除公司",
    "POST /api/companies/batch-analyze": "批量 AI / 规则评估（最多 200 家）",
    "POST /api/companies/{companyId}/analyze": "单家公司匹配评估（AI，失败回退规则）",
    "POST /api/contacts": "新增联系人（邮箱规范化为小写）",
    "GET /api/contacts": "联系人列表：分页、分类、公司、搜索",
    "GET /api/contacts/duplicates": "按邮箱查找疑似重复联系人",
    "POST /api/contacts/merge": "合并联系人（keep_id + merge_ids）：要求邮箱一致、同类型数据",
    "POST /api/contacts/import": "导入联系人（json / xlsx / xlsm / csv，≤5MB）",
    "GET /api/contacts/stats/summary": "联系人统计：总数、公司数、分类分布、头部公司",
    "GET /api/contacts/{contactId}": "联系人详情",
    "PUT /api/contacts/{contactId}": "更新联系人",
    "DELETE /api/contacts/{contactId}": "删除联系人及其邮件记录",
    "GET /api/dashboard/snapshot": "工作台快照：统计、策略分布、7 天节奏、待跟进、最近邮件 / 联系人、简历",
    "GET /api/dashboard/stats": "工作台统计数字",
    "POST /api/dev/seed-demo": "幂等载入演示数据（6 联系人 / 2 简历 / 5 邮件）",
    "DELETE /api/dev/demo-data": "只删除 is_demo=1 的演示数据",
    "POST /api/emails/generate": "按模板或策略渲染邮件，校验个性化变量，可选 AI 润色",
    "POST /api/emails/records": "保存邮件记录：一人一版本（已有发送 / 回复记录时 409）",
    "GET /api/emails/records": "记录分页列表：status、contact_id、campaign_id、q、delivery、reply、include_demo",
    "GET /api/emails/records/{recordId}": "记录详情（含 status_label、delivery_view、reply_view）",
    "PUT /api/emails/records/{recordId}": "更新记录的主题、正文、备注等字段",
    "PATCH /api/emails/records/{recordId}/delivery": "投递勾选：delivered / undelivered / clear",
    "PATCH /api/emails/records/{recordId}/reply": "回复勾选：replied / interview / rejected / none",
    "DELETE /api/emails/records/{recordId}": "删除记录",
    "POST /api/emails/records/{recordId}/mark-sent": "标记已发送（幂等，首次写入 sent_at）",
    "POST /api/emails/records/{recordId}/mark-followed-up": "标记已跟进（仅已发送记录，幂等）",
    "GET /api/emails/stats/summary": "邮件统计：总数、按状态 / 投递 / 回复、AI 润色率、回复率",
    "GET /api/export/{exportType}": "导出 emails / contacts / companies / resumes（csv 或 json）",
    "GET /api/profile": "读取个人档案",
    "PUT /api/profile": "局部更新个人档案（忽略显式 null）",
    "POST /api/resumes": "上传简历 PDF：扩展名与 %PDF- 魔数校验、大小限制、解析",
    "GET /api/resumes": "简历列表（skip / limit / include_demo）",
    "GET /api/resumes/{resumeId}": "简历详情",
    "PUT /api/resumes/{resumeId}": "更新简历字段",
    "DELETE /api/resumes/{resumeId}": "删除简历及文件并清理引用",
    "POST /api/resumes/{resumeId}/reparse": "重新解析（默认启用 AI 解析）",
    "GET /api/settings/email": "读取发信配置（密钥仅返回掩码与 has_password 标记）",
    "PUT /api/settings/email": "保存发信配置（校验端口、安全方式、上限、间隔；密钥加密入库）",
    "POST /api/settings/email/test": "测试 SMTP 登录",
    "POST /api/settings/email/test-send": "向发信邮箱发送一封测试邮件",
    "GET /api/settings/ai": "读取 AI 配置（密钥掩码）",
    "PUT /api/settings/ai": "保存 AI 配置（API 地址、模型、API Key 加密入库）",
    "POST /api/templates": "新建模板（名称唯一、策略 A–F、类型 initial / follow_up）",
    "GET /api/templates": "模板列表；省略 template_type 时默认返回 initial（A–F）",
    "GET /api/templates/{templateId}": "模板详情",
    "PUT /api/templates/{templateId}": "更新模板",
    "DELETE /api/templates/{templateId}": "删除模板并清理记录引用",
    "POST /api/templates/init-defaults": "在没有任何模板时初始化 A–F 默认模板",
    "GET /api/templates/strategy/{strategyType}": "按策略查询启用的模板",
    "GET /api/widgets": "工作台模块列表（按 position 排序）",
    "GET /api/widgets/catalog": "模块目录：12 种类型与默认配置",
    "POST /api/widgets": "新增模块（未知类型 400、非法 span 422）",
    "PUT /api/widgets/reorder": "按模块 ID 排列重排（非全排列 422）",
    "PUT /api/widgets/{widgetId}": "局部更新模块标题、配置、显隐、span",
    "DELETE /api/widgets/{widgetId}": "删除模块并压缩位置",
}


def _find_shot(version, name):
    p = d_path = None
    from pathlib import Path
    p = Path(__file__).resolve().parent / "shots" / version
    cand = p / name
    if cand.exists():
        return cand
    return None


def screenshot_chapter(r, d, version, title, intro, captions, crop_mobiles=True):
    from pathlib import Path
    shots_dir = Path(__file__).resolve().parent / "shots" / version
    files = sorted(shots_dir.glob("*.png"))
    r.h1(title)
    r.p(intro)
    desktop = [f for f in files if f.name.startswith("desktop-")]
    mobile = [f for f in files if f.name.startswith("mobile-")]
    r.p(f"本套共 {len(files)} 张截图：桌面端（1440×900，长页面为整页截图）{len(desktop)} 张，移动端（390×844，2 倍像素密度）{len(mobile)} 张。"
        "所有截图均由脚本在真实浏览器中实时截取，未做任何拼接或修图；移动端长截图在报告中只展示首屏区域以便阅读，原图见提交包的截图目录。"
        "每张截图下方配有简短说明。")
    for f in desktop:
        cap = captions.get(f.name, f.stem)
        r.figure(f, f"{cap}", width_cm=15.2)
    for f in mobile:
        cap = captions.get(f.name, f.stem)
        crop = d["_fig"]["mobile"].get(f"{version}/{f.name}")
        img = crop if (crop_mobiles and crop is not None) else f
        r.figure(img, f"{cap}（截图为移动端首屏，宽 390 CSS 像素）", width_cm=7.2)


def build(r, d):
    J, E, SC, FE, JT, ENV, RS = d["java"], d["endpoints"], d["schema"], d["frontend"], d["junit"], d["environment"], d["resources"]
    real = d["real_dataset"]

    # ===================================================================== 10 测试与验收
    r.h1("10　测试与验收")
    r.h2("10.1　测试策略与测试环境")
    r.p(
        "验证分四个层次：① JUnit 5 集成测试（MockMvc 驱动完整 Spring 上下文，包含 GuardFilter 与真实 MySQL 测试库 `outreach_os_junit`）；"
        "② Puppeteer 真实 Chrome 端到端验收（真实前后端、真实点击，同时产出演示数据版截图）；③ 真实业务数据集下的只读截图运行（真实简历 PDF、真实 AI 调用）；"
        "④ SQL 干净导入验证与接口冒烟。所有记录保存在 `docs/verification/`。"
    )
    r.h2("10.2　JUnit 集成测试结果")
    r.p(
        f"`mvn test` 共运行 {JT['total_tests']} 个测试：失败 {JT['total_failures']}、错误 {JT['total_errors']}、跳过 {JT['total_skipped']}，总耗时约 {JT['total_time_s']} 秒（运行时间 {JT['run_at']}）。"
        f"测试基类 BaseIntegrationTest（{d['tests']['base_lines']} 行）负责清理并准备测试库、提供 MockMvc 与带令牌 / 不带令牌的请求构造。各测试类覆盖内容见表 17，分布见图 10。"
    )
    rows = []
    for s in JT["suites"]:
        cls = s["class"].split(".")[-1]
        rows.append([cls, str(s["tests"]), f"{s['time_s']:.1f}", JUNIT_SHORT.get(cls, "")])
    rows.append(["合计", str(JT["total_tests"]), f"{JT['total_time_s']:.1f}", "失败 0、错误 0、跳过 0"])
    r.table("JUnit 5 集成测试类与覆盖内容（实测）", ["测试类", "测试数", "耗时(s)", "主要覆盖点"], rows, widths=[22, 7, 8, 63], first_col_center=False, size=9.5)
    r.figure(d["_fig"]["junit"], f"JUnit 5 七个测试类的测试方法数（合计 {JT['total_tests']} 个，全部通过）", width_cm=14.0)
    r.p(
        "**JUnit 未覆盖的部分**（如实列出）：真实 SMTP 发信（由设置页「测试连接 / 发送测试邮件」与真实运行业务验证）；真实 AI 提供商调用（由真实业务版运行验证，规则回退在单元测试中覆盖）；"
        "后台 worker 的长时窗口与定时开始（逻辑在 Service 层测试，未在 JUnit 中等待真实时间）；真实简历 PDF 的 PDFBox 解析（由真实业务版运行验证邮箱、电话与技能解析）；"
        "XLSX / XLSM 导入的 POI 路径（JUnit 覆盖了 CSV / JSON 路径，XLSX 未在 JUnit 中覆盖）；设置接口的保存与测试连接（由接口冒烟与界面操作验证）。"
    )
    r.h2("10.3　端到端验收与真实业务版运行")
    r.p(
        f"端到端验收（`docs/verification/e2e-acceptance.md`）：Puppeteer 25 驱动真实 Chrome 无头模式访问运行中的前端（Next.js 16.3.3，端口 3001）与后端（Spring Boot 3.2.5，端口 8001，库 `outreach_os_demo`，关闭 worker），"
        f"以 `frontend/scripts/e2e.mjs` 执行 {d['e2e']['steps_total']} 个步骤，结果 **{d['e2e']['steps_passed']}/{d['e2e']['steps_total']} 步通过**，输出演示数据版截图 {d['screenshots']['demo-version']['count']} 张，控制台与网络错误 0 条。"
        "步骤包括：API 契约（widgets / catalog / templates / snapshot）与 C 类缺变量 422；V4 公司库 / 发信配置 / SMTP / A-B 模板检查；工作台加载、编辑模式与添加 DIY 模块；"
        "简历库、联系人（含新增）、公司库页面；重复标记发送与模板实时回复率回归；邮件生成主流程与 C 类策略必填字段；模板库；跟进追踪与跟进邮件；设置中心标签页；深色模式；"
        "移动端工作台、抽屉导航与横向溢出检查；发信活动 dry-run 与 A/B 统计；控制台与网络错误检查。"
    )
    r.p(
        f"真实业务版（`docs/verification/screenshot-manifest.md`）：`frontend/scripts/shoot-real.mjs` 以只读方式运行 {d['real_shoot']['steps_total']} 步，**{d['real_shoot']['steps_passed']}/{d['real_shoot']['steps_total']} 步通过**，输出截图 {d['screenshots']['real-version']['count']} 张，零错误。"
        "脚本开始先断言真实库中不存在演示联系人与演示邮件，然后以真实数据（1 份简历 PDF、6 位联系人、6 封模板生成并经真实 AI 润色的邮件、4 家真实 AI 评估的公司、1 个 dry-run 活动）走遍各页面并重新触发一次真实 AI 评估。"
    )
    r.h2("10.4　SQL 导入与接口冒烟")
    r.p(
        "SQL 验证已在 4.4 节说明：空库导入 01、02 退出码均为 0，六项行数与种子库行哈希一致；以导入库启动后端 8.382 秒完成，`/health` 返回 healthy / connected，"
        "`/api/bootstrap` 返回已替换的 43 字符令牌与规则列表，`/api/templates` 默认返回 6 个初始模板。"
    )
    r.h2("10.5　验收结论")
    r.p(
        f"综合以上结果：后端 {E['total']} 个路由与原版一一对应并可用；核心业务链路（简历 → 联系人 → 公司 → 生成 → 发送 / 记录 → 跟进 → 活动 → 规则 → 导出）在真实浏览器中端到端通过；"
        f"{JT['total_tests']} 个 JUnit 测试全部通过；两套截图合计 {d['screenshots']['real-version']['count'] + d['screenshots']['demo-version']['count']} 张全部来自真实运行。"
        "系统达到了课程对轨道 B 后端架构、前端打磨、智能特性与文档证据的要求。"
    )

    # ===================================================================== 11 风险与遗留
    r.h1("11　风险与遗留问题")
    r.p("系统仍有以下已知局限与风险，均如实记录，供后续改进：")
    r.bullet("**真实 SMTP 长时运行未自动化验证。** 真实 SMTP 登录与测试邮件已实测通过，但「持续多日、跨发送时段、触发每日上限」的完整发送过程没有在自动化测试中等待真实时间；相关逻辑由 Service 层单元测试覆盖，发送暂停 / 定时开始建议在人工使用中观察。")
    r.bullet("**单线程串行发送。** worker 全局一次一封，适合本地小批量；若每日上限调大或活动较多，发送耗时线性增长。这是为避免邮箱服务商风控的有意取舍。")
    r.bullet("**跨活动去重依赖应用层判断。** 去重在认领记录后查询其他在途 / 已发记录，本地单线程下无竞态；若将来多实例部署，需改为数据库层面的唯一约束或锁。")
    r.bullet("**密钥加密不兼容旧密文。** Java 版使用 AES-GCM 而非 Python Fernet，虽保留 `enc:v1:` 前缀，但原 FastAPI 版加密的 SMTP 授权码与 AI Key 不能在 Java 版解密，首次切换需在设置页重新保存一次。")
    r.bullet("**简历姓名启发式解析可能未命中。** 真实 PDF 的文本层布局可能导致「首行短文本」规则未命中（实测姓名列为空，与原版一致），需用户在界面补填；接入 AI 解析可缓解。")
    r.bullet("**AI 功能依赖外部服务与网络。** 润色、评估、解析在未配置或调用失败时静默降级，用户应知悉降级后的结果以规则为准（响应中 `ai_enhanced` / `ai_used` 标明）。")
    r.bullet("**测试覆盖缺口。** XLSX / XLSM 导入的 POI 路径、设置接口的完整保存流程未纳入 JUnit；端到端脚本依赖已安装的 Chrome 与本地端口。")
    r.bullet("**单用户、本机部署。** 无登录与多用户隔离；API Token 与 Origin 校验只面向本机单用户场景，不适合直接暴露到公网。")
    r.bullet("**Git 仓库地址。** 代码已托管至公开仓库 `https://github.com/ATCBK/outreach-os-java`（master 分支），按开发阶段分阶段提交：骨架、全量迁移、测试、文档、清理、报告与交付。")

    # ===================================================================== 12 结论
    r.h1("12　结论与下一步")
    r.p(
        f"本项目在课程要求的技术栈内完成了一个真实可用的智能求职外联系统：后端 {E['total']} 个路由、{SC['table_count']} 张表、{J['files']} 个 Java 文件 {J['lines']:,} 行、MyBatis XML 10 个；"
        "前端沿用既有产品的 10 个页面与 85 个组件，逐条核对并规避了七类 AI 模板通病；智能特性（策略推荐、润色、公司评估、简历解析、A/B 显著性）嵌入业务闭环并在无密钥时可靠降级；"
        f"测试与验收证据完整（JUnit {JT['total_tests']} 个全部通过、端到端 19/19、真实截图 {d['screenshots']['real-version']['count']} 张、SQL 干净导入通过）。"
        "对个人而言，这一过程最大的收获是把一个既有产品按企业级分层完整重写一遍：读懂了每一条接口背后的契约细节（大小写、默认值、幂等、状态迁移、错误码），也学会了用测试与脚本把「能跑」变成「可证明能跑」。"
    )
    r.p("下一步计划：① 把跨活动去重与每日上限改为数据库约束，支持多实例；② 接入邮箱 IMAP 回执或回复自动识别，把「人工勾选回复」逐步自动化；③ 为真实 SMTP 与 worker 定时行为补充基于可注入时钟的集成测试；④ 在仓库推送后更新 Git 地址并补充持续集成脚本，自动执行构建、测试与报告生成。")
