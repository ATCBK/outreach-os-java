# -*- coding: utf-8 -*-
"""Chapters 4–5: 数据库设计、后端设计与核心代码。"""
from __future__ import annotations

import re
from pathlib import Path

REPO = Path(__file__).resolve().parents[1]


def _src(rel, start_pat, n_lines, drop_package=True):
    """Extract an excerpt of a real source file (first n lines after the match)."""
    text = (REPO / rel).read_text(encoding="utf-8")
    lines = text.splitlines()
    out = []
    started = False
    for ln in lines:
        if not started:
            if re.search(start_pat, ln):
                started = True
                out.append(ln)
            continue
        out.append(ln)
        if len(out) >= n_lines:
            break
    if drop_package:
        out = [x for x in out if not x.startswith("package ")]
    # trim leading blank lines
    while out and not out[0].strip():
        out.pop(0)
    return "\n".join(out)


def build(r, d):
    J, E, SC, FE, JT, ENV, RS = d["java"], d["endpoints"], d["schema"], d["frontend"], d["junit"], d["environment"], d["resources"]
    real = d["real_dataset"]
    mappers = d["mappers"]

    # ===================================================================== 4 数据库设计
    r.h1("4　数据库设计")
    r.h2("4.1　总体设计")
    r.p(
        f"数据库为 MySQL（实测 9.0.1），库名 `outreach_os`，字符集 utf8mb4、排序规则 utf8mb4_unicode_ci、存储引擎 InnoDB。"
        f"共 {SC['table_count']} 张表、{SC['columns_total']} 个字段、{SC['foreign_keys']} 个外键约束、{SC['index_keys']} 个二级 / 唯一索引（其中唯一索引 {SC['unique_keys']} 个，另有 {SC['primary_keys']} 个主键）。"
        "设计遵循几条约定：① 所有时间字段为本地时间的 `DATETIME`（应用层用 `LocalDateTime.now()` 写入，前后端以 `yyyy-MM-dd HH:mm:ss` 的 ISO 本地时间交换）；"
        "② 枚举类字段直接存小写字符串（如 `draft`、`queued`、`hired` 等状态，`A`–`F` 策略），不用 MySQL ENUM，便于和 JSON 契约一致；"
        "③ 结构不固定的数据（工作台模块配置、简历解析结果、公司评估、规则配置、活动的模板 / 公司列表）用 `JSON` 类型列存放，由 Service 层解析为 Map / List；"
        "④ 演示数据用 `is_demo` 标记，与真实业务数据同表隔离。表 8 给出各表的用途与规模。"
    )
    col = SC["columns"]
    r.table(
        "数据表清单（10 张表，字段数为 schema.sql 实测）",
        ["表名", "字段数", "用途", "关键约束与索引"],
        [
            ["profile", str(col["profile"]), "个人档案（单行）：姓名、一句话介绍、联系方式、学校专业、GitHub / 作品集、邮件签名", "主键 id；启动时若为空则写入默认档案"],
            ["widgets", str(col["widgets"]), "工作台模块实例：类型、标题、配置 JSON、位置、占宽、是否可见", "KEY(position)、KEY(widget_type)；删除后重排位置"],
            ["app_settings", str(col["app_settings"]), "键值设置：SMTP 与 AI 配置、API Token（敏感值加密或随机生成）", "UNIQUE KEY(key)"],
            ["resumes", str(col["resumes"]), "简历：文件名、存储路径、大小、解析数据 JSON、邮箱电话技能等字段", "KEY(is_demo)；删除时清理引用"],
            ["companies", str(col["companies"]), "公司线索：名称、官网、招聘邮箱、城市、融资阶段、规模、优先级、评估 JSON、分类", "UNIQUE(name)；KEY(email/city/priority/category/is_demo)"],
            ["contacts", str(col["contacts"]), "联系人：姓名、职位、邮箱、电话、公司、分类、标签、合并来源", "email NOT NULL；company_id 外键；KEY(name/email/company/category/is_demo)"],
            ["email_templates", str(col["email_templates"]), "邮件模板：名称、策略类型、模板类型（initial / follow_up）、主题与正文模板、变量、使用次数", "UNIQUE(name)；KEY(strategy_type/template_type)"],
            ["campaigns", str(col["campaigns"]), "发信活动：名称、状态、模板与公司 ID 列表、A/B 模式、每日上限、间隔、dry-run、发送时段、定时开始、简历", "KEY(status)；resume_id 外键"],
            ["email_records", str(col["email_records"]), "邮件记录：联系人、模板、简历、活动、跟进自引用、主题正文、状态、AI 标记、发送与回复时间、投递检查", "contact_id NOT NULL；5 个外键；KEY(contact/template/campaign/status/is_demo/is_follow_up)"],
            ["automation_rules", str(col["automation_rules"]), "自动化规则：规则类型、作用域（global / campaign:id）、配置 JSON、是否启用", "按 rule_type + scope 唯一匹配"],
        ],
        widths=[16, 6, 46, 32],
        first_col_center=False,
        size=9.5,
    )

    r.h2("4.2　实体关系")
    r.p(
        "联系人归属公司（可为空，公司删除时置空）；邮件记录必属一个联系人，可选关联模板、简历、活动以及作为跟进的原记录（自引用）；"
        "活动可选关联一份简历、引用若干模板与公司（模板 / 公司列表以 JSON 数组存放，不建中间表）；简历与模板被删除时，引用它们的记录字段置空。"
        "实体关系见图 3。"
    )
    r.figure(d["_fig"]["er"], "数据库实体关系图（10 张表与 7 个外键约束）")

    r.h2("4.3　关键表结构说明")
    r.p(
        "**email_records（邮件记录表）**是业务的核心表，字段最多、状态最复杂。它的状态字段 `status` 取 12 个值："
        "draft（草稿）、generated（已生成）、queued（排队中）、sending（发送中）、failed（发送失败）、sent（已发送）、delivered（已投递）、"
        "undelivered（未投递）、bounced（退信）、replied（已回复）、interview（面试邀约）、rejected（拒绝）。"
        "其中「已投递 / 未投递」与「已回复 / 面试邀约 / 拒绝」在页面上是两组独立的勾选视图，由 `EmailStatusService` 从 status 派生 `delivery_view` 与 `reply_view` 后返回，"
        "不额外存列，保证单一事实来源。`ai_enhanced`、`ai_provider`、`ai_model` 记录邮件是否经 AI 润色及来源模型；"
        "`sent_at`、`reply_received_at`、`followed_up_at`、`delivery_checked_at`、`reply_checked_at` 记录各节点的检查时间；"
        "`is_follow_up` 与 `parent_record_id` 标识自动或手动生成的跟进记录。"
    )
    r.p(
        "**campaigns（发信活动表）**的状态为 draft → prepared → running ↔ paused → completed。"
        "`template_ids`、`company_ids` 存 JSON 数组；`ab_mode` 取 random / round_robin / weighted / explore；`daily_limit` 默认 20、`interval_seconds` 默认 45、`dry_run` 默认 1；"
        "`send_window_start` / `send_window_end`（HH:mm）、`weekdays_only`、`scheduled_start_at` 是活动级发送约束，未填写时继承自动化规则；`last_error` 记录暂停或失败原因，直接展示在活动详情页。"
    )
    r.p(
        "**contacts 与 companies**：联系人 `category` 取 recruiter（招聘方）、hiring_manager（用人经理）、referral（内推人脉）、general（其他）；"
        "`merged_from` 记录合并来源（以 `\\n---\\n` 分隔）。公司表的 `analysis` 保存 AI 或规则生成的评估结果（match_level、category、reason、highlights、angle、ai_used）。"
        "**app_settings** 中 `smtp_password` 与 `ai_api_key` 以 `enc:v1:` 前缀的 AES-GCM 密文保存，`api_token` 为随机 32 字节（base64url 无填充，约 43 字符）。"
    )
    r.p("以下为 `schema.sql` 中邮件记录表的建表语句原文（与交付的 `docs/sql/01_schema.sql` 一致）：")
    schema_text = (REPO / "backend/src/main/resources/db/schema.sql").read_text(encoding="utf-8")
    m = re.search(r"CREATE TABLE email_records \(.*?\) ENGINE=[^;]+;", schema_text, re.S)
    if m:
        r.code(m.group(0))

    r.h2("4.4　初始化数据与 SQL 交付脚本")
    r.p(
        f"交付的数据库脚本为 `01_schema.sql`（建表，约 {len(schema_text.encode('utf-8')) / 1024:.1f} KB）与 `02_init_data.sql`（基础初始化数据，由 `docs/gen_sql.py` 从应用首次启动后真实写入的种子库回读生成）。"
        f"初始化数据包含：个人档案 1 条、A–F 六种策略模板 + 自动跟进模板共 {RS['seed_templates']} 条、默认工作台模块 {RS['widget_defaults']} 个、"
        f"自动化规则默认值 4 条、应用设置占位 3 条（SMTP / AI 配置为空占位，`api_token` 为字面占位符 `__GENERATE_ON_FIRST_START__`，首次启动被替换为随机令牌）、"
        f"公司种子线索 {RS['companies_seed']} 家（其中 {RS['companies_with_email']} 家有招聘邮箱）。脚本不含任何真实密钥。"
    )
    r.p(
        "SQL 干净导入验证（`docs/verification/sql-import-check.json`）：在空库 `outreach_os_sqltest` 上依次执行 01、02 两个脚本均以退出码 0 结束；"
        "导入后行数为 profile 1、widgets 9、email_templates 7、automation_rules 4、app_settings 3、companies 228，"
        "与种子库的行哈希逐表一致（email_templates、widgets、automation_rules、profile、companies 全部为 true）；"
        f"随后以该库启动后端，{d['sql_import_check']['backend_boot']['started_seconds']} 秒启动完成，`/health` 返回健康、数据库已连接，"
        "省略 template_type 的 `GET /api/templates` 返回 6 个初始模板，占位令牌已替换为 43 字符随机值。验证后临时库已删除。"
    )

    # ===================================================================== 5 后端设计与实现
    r.h1("5　后端设计与实现")
    r.h2("5.1　分层结构与请求生命周期")
    r.p(
        f"后端位于 `backend/`，包根为 `com.outreach`，{J['files']} 个 Java 源文件共 {J['lines']:,} 行。各包行数分布见图 4，可见 web 与 service 两层占绝大部分代码量，"
        "与「Controller 薄、Service 厚」的分层意图一致。"
    )
    r.figure(d["_fig"]["backend_lines"], f"后端各包 Java 源文件行数（共 {J['files']} 个文件、{J['lines']:,} 行；web 15 个、service 24 个）", width_cm=14.0)
    r.p(
        "启动时：`SchemaInitializer`（@PostConstruct）检查 `profile` 表是否存在，不存在则执行 `db/schema.sql`；"
        "`StartupSeeder`（ApplicationRunner，@Order(1)）依次把明文密钥加密迁移（migratePlaintextSecrets）、补齐 4 条默认自动化规则、补齐档案 / 模板 / 跟进模板 / 工作台模块 / 设置 / 228 家公司种子，并确保 `api_token` 已生成；"
        "`CampaignSenderService` 监听 ApplicationReadyEvent，先恢复重启时遗留的 sending 记录，再启动 worker（`outreach.enable-worker=false` 时不启动）。"
        "各类 Bean 通过构造器注入（Lombok @RequiredArgsConstructor），没有字段注入。"
    )

    r.h2("5.2　Controller 层：路由与统一契约")
    r.p(
        f"web 包共有 {len(E['controllers'])} 个 Controller、{E['total']} 个路由（`/api/*` {E['api']} 个，另有 `/` 与 `/health`）。各 Controller 的路由数见表 9，完整清单见附录 B。"
        "Controller 的写法高度一致：用 `@RequestParam` 接收查询参数并做边界校验（如 page ≥ 1、page_size 1..100），用 `@RequestBody Map<String, Object>` 接收 JSON 并逐项校验，"
        "校验失败抛 `ApiException.unprocessable(...)`（422）或 `badRequest(...)`（400），找不到资源抛 `notFound(...)`（404）。"
    )
    rows = []
    purpose = {
        "AppController": "根路径信息、健康检查、/api/bootstrap 引导、/api/info",
        "ProfileController": "个人档案查询与局部更新（忽略显式 null）",
        "WidgetsController": "工作台模块列表、目录、新增、排序、更新、删除",
        "TemplatesController": "模板增删改查、初始化默认模板、按策略查询",
        "AutomationRulesController": "规则列表、按 rule_type+scope 新建或覆盖、删除恢复默认",
        "EmailsController": "生成邮件、记录增删改查、投递 / 回复勾选、标记已发送 / 已跟进、统计",
        "ContactsController": "联系人增删改查、查重、合并、导入、统计",
        "CompaniesController": "公司查询、统计、导入、增删改、单家与批量 AI 评估",
        "ResumesController": "简历上传解析、列表详情、局部更新、删除、重新解析",
        "CampaignsController": "活动增删改查、prepare、start、pause、resume、significance、retry-failed、records",
        "DashboardController": "工作台快照与统计",
        "SettingsController": "发信配置与 AI 配置的读取 / 保存 / 测试连接 / 测试发信",
        "AiController": "策略推荐、邮件润色、自然度检查、可用 AI 提供方",
        "ExportController": "联系人与邮件等数据的 CSV / JSON 导出",
        "DevController": "演示数据载入（seed-demo）与清除（demo-data）",
    }
    for name, info in E["controllers"].items():
        rows.append([name, str(info["count"]), purpose.get(name, "")])
    rows.append(["合计", str(E["total"]), f"其中 /api/* 共 {E['api']} 个，另有 GET / 与 GET /health"])
    r.table("Controller 路由分布（由注解解析统计）", ["Controller", "路由数", "职责"], rows, widths=[26, 9, 65], first_col_center=False, size=9.5)

    r.h2("5.3　Service 层与 MyBatis Mapper")
    r.p(
        f"service 包有 24 个 Service。按职责可分为：邮件域（EmailService、EmailGeneratorService、EmailRecordService、EmailStatusService、RecordSerializerService、TemplateService）、"
        "活动与自动化域（CampaignService、CampaignSenderService、AutomationRulesService、FollowUpService、SignificanceService）、"
        "AI 域（AiService、AiEnhanceHelper、CompanyAnalyzerService）、数据域（ContactsService、CompanyImportService、ResumeParserService、ExportService、DashboardService、WidgetCatalogService、SeedingService、AppSettingsService、ApiTokenService）、"
        "外部通道（SmtpClientService）。Mapper 接口由 MyBatis 代理实现，SQL 全部写在 `resources/mapper/*.xml` 中，共 10 个文件、合计 "
        f"{sum(v['statements'] for v in mappers.values())} 条 select / insert / update / delete 语句。"
    )
    rows = [[k, f"{v['statements']}", f"{v['bytes'] / 1024:.1f} KB"] for k, v in mappers.items()]
    rows.append(["合计", str(sum(v["statements"] for v in mappers.values())), f"{sum(v['bytes'] for v in mappers.values()) / 1024:.1f} KB"])
    r.table("MyBatis XML 映射文件与语句数", ["Mapper XML", "语句数", "大小"], rows, widths=[40, 20, 20])
    r.p(
        "Mapper 中较有代表性的写法有三种：① 条件分页列表用 `<where>` + 多个 `<if>` 组合筛选条件，并另写一条 `count` 语句返回总数；"
        "② 插入用 `useGeneratedKeys=\"true\" keyProperty=\"id\"` 回填主键；"
        "③ 状态迁移与计数用单条 `UPDATE ... WHERE id=? AND status IN (...)` 返回受影响行数，作为乐观的「状态守卫」；按 ID 列表批量查询用 `<foreach>` 生成 `IN (...)`。"
        "以 EmailRecordMapper 的队首查询与跨活动去重计数为例："
    )
    r.code(_src("backend/src/main/resources/mapper/EmailRecordMapper.xml", r'id="selectFirstQueuedByCampaign"', 6, drop_package=False))

    r.h2("5.4　核心模块一：邮件生成与模板渲染")
    r.p(
        "邮件生成由 EmailService.generate 与 EmailGeneratorService 协作完成。请求可传 `template_id` 或 `strategy`（A–F 或按联系人类别映射的默认策略），"
        "联系人必填，简历可选。校验规则包括：模板不存在 → 404；模板停用 → 400「模板已停用」；"
        "个性化策略（C 技术交流、D 先创造价值、E 个性化建立联系）必须提供各自的个性化变量（C：specific_article、specific_view、specific_question；"
        "D：product、specific_scenario、specific_problem、demo_link；E：article、specific_view、my_project），缺失时返回 422 并列出缺失变量名。"
        "渲染占位符的正则为 `\\{\\{\\s*([A-Za-z_][A-Za-z0-9_]*)`，变量按「个人档案 → 自定义变量 → 联系人 → 简历」的顺序合并，后者覆盖前者。"
        "生成后模板 `usage_count` 加 1；若请求开启 `use_ai_enhancement`（默认 true）且有可用 AI 配置，则调用润色并把 `ai_enhanced` 置为 true。"
    )
    r.p(
        "系统内置 A–F 六种策略模板与 1 个自动跟进模板（名称分别为「A 标准版」…「F 标准版」与「自动跟进模板」）。"
        "A 类可直接批量发送（只依赖个人档案与联系人字段，`bulk_ready=true`），B、F 类同样 bulk-ready；C、D、E 类依赖逐封填写的个性化变量，不能用于批量活动。"
        "表 11 列出六种策略的适用对象与主题示例。"
    )
    r.table(
        "A–F 六种外联策略模板",
        ["策略", "名称", "适用对象", "默认主题", "批量可用"],
        [
            ["A", "直接展示实力", "HR、招聘负责人", "AI Agent 研发实习咨询｜2028届", "是"],
            ["B", "请教引路", "CTO、创始人、研发总监", "关于 AI Agent 研发方向，想向您请教", "是"],
            ["C", "技术交流", "资深工程师、Agent 架构师", "关于 Agent 工程实践，想向您请教", "否（需个性化变量）"],
            ["D", "先创造价值", "AI 创业公司创始人、产品技术负责人", "关于贵团队 Agent 产品的一点技术实践", "否（需个性化变量）"],
            ["E", "个性化建立联系", "有公开文章 / 演讲的技术负责人", "关于您分享的 Agent 技术实践，想交流一下", "否（需个性化变量）"],
            ["F", "经历与职业建议", "资深前辈、行业专家", "一名 AI Agent 开发者的请教与交流", "是"],
        ],
        widths=[6, 14, 30, 38, 12],
        first_col_center=True,
        size=9.5,
    )

    r.h2("5.5　核心模块二：邮件状态机与人工勾选")
    r.p(
        "邮件记录的状态流转由 EmailStatusService 与 EmailRecordService 共同维护（图 5）。EmailStatusService 提供 12 个状态的中文标签、"
        "四个状态集合（DELIVERED = sent / delivered；NOT_DELIVERED = undelivered / bounced / failed；REPLIED = replied / interview / rejected；IN_FLIGHT = queued / sending），"
        "并把每条记录序列化为「基础字段 + status_label + delivery_view + reply_view」。"
        "EmailRecordService.persistDelivery 处理 delivered / undelivered / clear 三种投递勾选，persistReply 处理 replied / interview / rejected / none 四种回复勾选；"
        "非法迁移（例如对未发送的记录勾选投递，或对未投递的记录标记回复）抛出 StatusTransitionException，由全局异常处理器映射为 409 冲突。"
        "标记已发送（mark-sent）是幂等的：第一次写入 sent_at，重复调用不报错也不覆盖；标记已跟进（mark-followed-up）只对已发送记录生效且同样幂等。"
    )
    r.figure(d["_fig"]["state_machine"], "邮件记录状态机与人工勾选视图（投递与回复两组正交视图）", width_cm=15.6)

    r.h2("5.6　核心模块三：发信活动与后台 worker")
    r.p(
        "发信活动把「公司 × 模板」批量编排为排队记录。CampaignService.prepare 会拒绝运行中或暂停中的活动，拒绝已存在已发送 / 已回复记录的活动，清除旧记录后逐家公司处理："
        "公司有合法邮箱时，按邮箱查找联系人，找不到则自动创建「<公司名> 招聘团队」（职位「招聘团队」、分类 recruiter、标签 company-lead）；"
        "跳过重复联系人与已有其他在途 / 已发记录的联系人；然后按 A/B 模式选模板——random 随机、round_robin 选已发送次数最少的、"
        "weighted 对已发满 10 封的模板按「回复率 + 1」加权、explore 以 70% 概率选当前最优模板、30% 随机探索——"
        "渲染时将公司描述前 40 字作为一句关注语注入正文问候语之后，并在主题末尾追加「｜<公司名>」；dry-run 活动的记录状态为 generated，否则为 queued。"
        "prepare 返回 {prepared, skipped, failed, total} 四项计数。"
    )
    r.p(
        "发送由 `CampaignSenderService` 的单个守护线程 `campaign-sender` 完成（图 6）：线程以 `scheduleWithFixedDelay` 每 3 秒执行一次 tick，"
        "每轮只发送一封邮件（成功发送后按活动间隔 sleep 并结束本轮，实现全局限速）；每满 60 秒调用一次 `FollowUpService.runFollowUpPass`。"
        "tick 内依次检查：dry-run 活动直接完成；SMTP 未配置则暂停并写明原因；未到定时开始时间则记 last_error 并跳过；"
        "不在发送时段（规则或活动覆盖，支持跨午夜时段与仅工作日）则跳过；活动级与全局每日上限（取代码默认值、规则与配置中的最小值）达到则暂停并提示「每日发送上限已达，明日再启动」；"
        "之后认领队首 queued 记录（先置 sending），做跨活动去重（该联系人若已有其他在途或已发记录则置 failed），最后调用 SmtpClientService 发信（正文 + 简历 PDF 附件，超时 20 秒）。"
        "发送成功写入 sent_at、清空 send_error、更新联系人的 last_contacted_at；异常时置 failed 并写入脱敏后的中文错误。活动内不再有 queued / sending 记录时置为 completed。"
    )
    r.figure(d["_fig"]["worker"], "后台发送 worker 的单轮处理流程（每 3 秒 tick，全局一次一封）", width_cm=14.6)

    r.h2("5.7　核心模块四：自动化规则与自动跟进")
    r.p(
        "自动化规则有四种类型：follow_up（跟进间隔、计算方式、最多跟进次数）、send_window（起止时间、仅工作日）、daily_limit（每日上限）、significance（显著性水平 α）。"
        "规则可以写在 `global` 作用域，也可以写在 `campaign:<id>` 作用域覆盖全局。AutomationRulesService.resolve 按「代码内置默认值 → 全局规则 → 活动级覆盖」三级合并（图 7），"
        "PUT 规则时按 rule_type + scope 做 upsert 并校验参数（如 delay_days ≥ 1、时间格式 HH:MM 且 start < end、alpha 在 (0,1) 内），DELETE 后自动回退到上一级。"
    )
    r.figure(d["_fig"]["rules"], "自动化规则的三级合并：内置默认值 → 全局规则 → 活动级覆盖", width_cm=14.6)
    r.p(
        "FollowUpService.runFollowUpPass 对全局与每个活动分别解析 follow_up 规则，查找「已发送 / 已投递 / 退信且未回复、未跟进、不是跟进记录」的候选（每次最多 200 条），"
        "按自然日或工作日（周一至周五）计算已等待天数，达到 delay_days 即满足跟进条件；若该联系人已有其他已回复记录、或跟进链已达到 max_follow_ups 次则只给原记录打上已跟进时间戳，不再生成新邮件。"
        "生成的跟进记录是一个子记录：状态 queued、is_follow_up=1、parent_record_id 指向原记录、source 为 auto_follow_up，沿用原记录的简历与活动；"
        "主题以「Re: {{contact_company}} 的 AI Agent 研发机会」渲染，变量中可引用原主题 {{subject}}。每个联系人每轮最多生成一封，原记录随即被打上 followed_up_at 避免重复。"
    )

    r.h2("5.8　核心模块五：安全设计")
    r.p(
        "系统是本地单用户应用，不设登录页，但写操作必须防两件事：本机其他网页借浏览器发起跨站写请求，以及任意本机进程直接调用写接口。为此设计了 GuardFilter（@Order 最高优先级 + 10，OncePerRequestFilter）："
        "① 对所有 POST / PUT / PATCH / DELETE 请求以及 `GET /api/bootstrap`，若请求带 Origin 头且不在配置白名单（本机 3000 / 3001 / 8001 端口的 localhost 与 127.0.0.1）内，返回 403 `{\"detail\":\"Origin not allowed\"}`；"
        "② 对所有以 `/api/` 开头的写请求，校验请求头 `X-Api-Token`，与库中令牌做常量时间比对，不匹配返回 401 `{\"detail\":\"缺少或无效的 API Token\"}`；"
        "③ OPTIONS 预检请求直接放行。令牌由 ApiTokenService 在首次启动时用 SecureRandom 生成 32 字节、base64url 无填充编码（约 43 字符）写入 `app_settings.api_token`，并在内存缓存。"
        "这就是「每台机器一个令牌」的模型：前端第一次调用 `GET /api/bootstrap` 拿到令牌后缓存，写请求自动附带。"
    )
    r.code(_src("backend/src/main/java/com/outreach/security/GuardFilter.java", r"public class GuardFilter", 44))
    r.p(
        "密钥保护方面，SecretCrypto 使用 AES/GCM/NoPadding、12 字节随机 IV、128 位认证标签，密文格式为前缀 `enc:v1:` 加 base64(iv‖密文)；"
        "密钥取配置项 `outreach.secret-key`，未配置时自动生成 32 字节随机值保存到 `data/.secret_key`（已加入 .gitignore）。"
        "SMTP 授权码与 AI API Key 仅以密文入库，设置接口只返回掩码（如「已保存，留空不修改」），SMTP 异常信息在写入 send_error 前会把密码替换为掩码。"
        "对外暴露的 `GET /api/settings/email` 返回 `has_password` 等布尔标记，不回显密文。以下为 SecretCrypto 的加密核心："
    )
    r.code(_src("backend/src/main/java/com/outreach/common/SecretCrypto.java", r"public String encrypt\(String plaintext\)", 16))

    r.h2("5.9　核心模块六：AI 接入与规则降级")
    r.p(
        "AI 能力集中在 AiService、AiEnhanceHelper、CompanyAnalyzerService 三处，调用方式为 OpenAI 兼容的 `POST {base_url}/chat/completions`（`java.net.http.HttpClient`，连接与请求超时 20 秒，"
        "`response_format: json_object`，temperature 0.7，剥离 Markdown 代码围栏后解析 JSON）。可用配置来源有三：环境变量中的 OpenAI / Anthropic 提供商、"
        "设置页保存的 OpenAI 兼容配置（如学校提供的 `minimax-m3` 网关）、以及没有配置。"
    )
    r.bullet("**策略推荐**（POST /api/ai/recommend-strategy）：有可用 AI 配置时由模型给出策略与置信度；无配置或失败时回退到规则：招聘方 → A（置信度 0.8）；用人经理且头衔含 CTO / CEO / 创始人 / 总监 / VP / 合伙人 → B（0.75），否则 A（0.7）；内推人脉 → B（0.75）；头衔含架构师 / 工程师 / Agent / 技术专家 / 研究员 → C（0.65）；其余 → E（0.6）。")
    r.bullet("**邮件润色**（POST /api/ai/enhance-email 及生成接口的可选步骤）：只润色主题与正文，系统提示词要求「务实、真实，不得编造经历」；增强流程在失败时返回 null 并保留模板原文，`ai_enhanced=false`。")
    r.bullet("**公司匹配评估**（POST /api/companies/{id}/analyze）：有 AI 时由模型输出匹配度（高 / 中 / 低）、公司分类、评估理由、重点关注与切入角度，`ai_used=true`；"
             "无 AI 时按关键词与城市规则计算：命中 AI / 大模型 / Agent / 智能体 / LLM 等关键词且（优先级为 1 或位于一线城市）→ 高，满足其一 → 中，否则 → 低，并给出规则化的理由与切入角度。")
    r.bullet("**自然度检查**与**简历 AI 解析**同样在失败时降级：前者返回中性评分 50 与通用建议，后者回退到 PDFBox 文本启发式解析。")
    r.p(
        "在真实业务版数据的生成中，系统配置了学校提供的 OpenAI 兼容网关（模型 minimax-m3）：6 封邮件均以模板生成后经 AI 润色（ai_enhanced=true），"
        "对商汤科技、智谱AI、月之暗面、阶跃星辰 4 家公司的评估均为真实 AI 调用（ai_used=true，匹配度均为「高」）。")
    r.p(
        "其余 Service 的实现要点简述如下：**ContactsService** 导入支持 JSON / XLSX / XLSM / CSV（JSON 可为数组或含 contacts / items 的对象；CSV 去 UTF-8 BOM），"
        "邮箱统一小写去空格；合并（merge）要求两条记录规范化邮箱相同且同为演示或同为真实数据，保留姓名较长者、迁移邮件记录、删除被合并者并记录 merged_from；"
        "**CompanyImportService** 支持 xlsx / csv / tsv / json 与表头别名映射，按名称（小写）upsert；"
        "**ResumeParserService** 用 PDFBox 3 的 `Loader.loadPDF` + `PDFTextStripper` 提取文本，再用启发式规则抽取姓名、邮箱、电话、技能关键词与摘要；"
        "**ExportService** 输出 UTF-8 BOM 的 CSV（中文表头）或缩进 2 的 JSON，支持 emails / contacts / companies / resumes 四类且可用 include_demo 过滤；"
        "**SignificanceService** 的两比例 z 检验在 8.4 节详述；**DevController** 的 seed-demo 幂等写入 6 位演示联系人、2 份演示简历与 5 封演示邮件，demo-data 只删除 is_demo=1 的行。"
    )
