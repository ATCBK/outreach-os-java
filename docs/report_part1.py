# -*- coding: utf-8 -*-
"""Chapters 1–3: 项目概述、业务需求与场景、技术架构与目录结构。"""
from __future__ import annotations


def build(r, d):
    J, E, SC, FE, JT, ENV = d["java"], d["endpoints"], d["schema"], d["frontend"], d["junit"], d["environment"]
    RS = d["resources"]
    real = d["real_dataset"]

    # ===================================================================== 摘要
    r.h1("摘要")
    r.p(
        "本报告介绍智能求职外联系统「启程 Outreach OS」的设计与实现。系统面向大学生求职场景，把简历解析、联系人、公司线索、策略化邮件生成、"
        "跟进追踪、A/B 发信活动与自动化规则串成完整流程。后端采用 Spring Boot 3.2.5 + Spring MVC + MyBatis + MySQL，前端为 Next.js 16 + React 19。"
        "系统有 A–F 六种策略模板，接入大模型做策略推荐、润色与公司评估，无密钥时降级到规则；A/B 效果用两比例 z 检验，写请求由 API Token 与 Origin 校验保护。"
        "实测后端 84 个路由，JUnit 68 个测试全部通过，端到端验收 19/19 步通过。"
    )
    r.p("**关键词：**智能求职外联；Spring Boot；MyBatis；MySQL；大模型应用；A/B 显著性检验；自动化规则", indent=False)

    # ===================================================================== 1 项目概述
    r.h1("1　项目概述")
    r.h2("1.1　项目基本信息与开发模式申报")
    r.p(
        "本文档是《智能系统开发》期末大作业的代码说明文档。按课程要求，首先如实申报项目基本信息与开发模式。"
    )
    r.table(
        "项目基本信息与开发模式申报",
        ["项目", "内容"],
        [
            ["姓名", "滕昌保"],
            ["学号", "241411040124"],
            ["专业 / 年级", "人工智能 · 2028 届 · 信阳学院"],
            ["作品名称", "启程 Outreach OS（智能求职外联系统）"],
            ["申报轨道", "**轨道 B（AI 辅助开发）**"],
            ["Git 仓库地址", "https://github.com/ATCBK/outreach-os-java（公开仓库，master 分支，分阶段提交）"],
            ["技术栈", "后端 Spring Boot 3.2.5 + Spring MVC + MyBatis + MySQL；前端 Next.js 16.3.3 + React 19 + TypeScript + Tailwind CSS v4"],
            ["文档版本 / 日期", "V1.0 · 2026 年 12 月"],
        ],
        widths=[24, 76],
        first_col_center=False,
    )
    r.p(
        "**开发模式申报说明：**本项目申报**轨道 B（AI 辅助开发）**。前端页面与交互沿用本人既有产品「启程 Outreach OS」"
        "（基于 Next.js 的既有界面）的设计与交互；后端由 AI 辅助，使用 Java 按 Spring Boot + Spring MVC + MyBatis + MySQL 技术栈重写，"
        "并补齐了规则引擎、A/B 显著性检验、自动跟进、活动发送 worker 等工程能力。前端并非 AI 生成的通用模板页面：项目逐条对照课程「去 AI 味」规范核对"
        "（见 6.5 节），所有统计数字来自后端真实接口。Git 仓库（公开：https://github.com/ATCBK/outreach-os-java ）按开发阶段分阶段提交：骨架、全量迁移、测试与真实数据、文档与验证、清理、报告与交付，各阶段均有独立提交记录。"
    )

    r.h2("1.2　项目背景")
    r.p(
        "找实习和求职时，大部分同学的做法是到招聘网站批量投递，结果是投递量大、回复率低、无法复盘。"
        "而更有效的方式——找到目标公司的招聘负责人、用人经理或内推人，写一封有针对性、像人写的邮件并持续跟进——门槛却不低："
        "不知道对谁用什么策略、不知道模板怎么写、发了之后容易忘跟进、也无法判断哪种写法回复率更高。"
        "「启程 Outreach OS」就是为这个场景做的本地单用户 Web 应用：它把求职者的个人档案、简历、联系人、目标公司、邮件模板、"
        "发信活动与跟进记录放在同一个工作台里，用 AI 和规则降低写邮件的门槛，用状态机与后台调度把发送和跟进变成可控的流程。"
    )

    r.h2("1.3　建设目标")
    r.p("本项目在一次完整的后端重写中达成以下目标：")
    r.bullet("**架构合规：**严格采用 Spring Boot + Spring MVC + MyBatis 分层（Controller / Service / Mapper / Entity），XML Mapper 承载动态 SQL，"
             "MySQL 9.0 持久化，随源码交付建表与初始化 SQL。")
    r.bullet("**功能等价并修复契约问题：**与原有 FastAPI 版保持接口一一对应，同时修正了若干前后端契约问题（状态值统一小写、模板列表默认只返回 A–F 初始模板等，见 1.5 与 5.7 节）。")
    r.bullet("**智能特性真实落地：**策略推荐、邮件润色、公司匹配评估、简历解析均接入真实大模型接口，并在无密钥或调用失败时自动降级到规则，不阻断主流程。")
    r.bullet("**工程与体验细节：**写保护与密钥加密、统一错误响应、状态机与幂等、分页与筛选、空状态 / 加载态 / 确认对话框、深色模式与移动端适配。")
    r.bullet("**可验证：**用 68 个 JUnit 集成测试、19 步端到端验收、真实业务数据集截图与 SQL 干净导入验证给出可复现的证据。")

    r.h2("1.4　报告依据与范围")
    r.p(
        "本报告依据以下材料撰写：① 课程《智能系统开发》期末大作业要求（任务书、评分标准与「去 AI 味」规范）；"
        "② 仓库 `outreach-os-java` 的源码、`docs/verification/` 下的验证记录（环境版本、JUnit 结果、SQL 导入验证、真实库数据快照、运行日志）"
        "与 `docs/shots/` 下的两套截图；③ 原对照产品 `ai-job-outreach`（FastAPI + SQLite）的只读参考。"
        "报告中出现的代码行数、接口数、测试数、数据量均由 `docs/report_data.py` 重新统计并写入 `docs/report_stats.json`，与仓库当前状态一致。"
        "报告不涉及其他项目，也未引用任何虚构的准确率或用户量数据。"
    )

    r.h2("1.5　主要结论")
    r.p(
        f"后端已完成全部功能的 Java 迁移：{len(E['controllers'])} 个 Controller 共 {E['total']} 个路由（其中 `/api/*` {E['api']} 个，另有 `/` 与 `/health`），"
        f"与原 FastAPI 版的 84 个路由一一对应；{SC['table_count']} 张表、{SC['columns_total']} 个字段、{SC['foreign_keys']} 个外键；"
        f"Java 源文件 {J['files']} 个、{J['lines']:,} 行，MyBatis XML 10 个。"
        f"JUnit 5 集成测试覆盖安全与引导、模板与邮件、发信活动与显著性、联系人与公司、规则与跟进、导出与演示数据、工作台与档案 7 个领域，"
        f"{JT['total_tests']} 个测试全部通过（失败 0、错误 0、跳过 0，耗时约 {JT['total_time_s']} 秒）。"
        "前端在无改动或仅改环境配置的前提下与 Java 后端完成真实联调，Puppeteer 真实 Chrome 端到端 19/19 步通过、零控制台与网络错误；"
        "真实业务版截图 14/14 步通过。也存在一些尚未覆盖的项（真实 SMTP 长时运行、worker 定时边界等待、XLSX 导入等），已在第 10 章、第 11 章如实列出。"
    )

    # ===================================================================== 2 业务需求与场景
    r.h1("2　业务需求与场景")
    r.h2("2.1　用户角色与核心场景")
    r.p(
        "系统是本地单用户应用，使用者是求职者本人（本文档作者），不设多租户与登录页。围绕「拿到面试邀约」这一目标，日常使用时主要有以下场景："
    )
    r.table(
        "用户角色与典型使用场景",
        ["场景", "用户要做什么", "系统如何支持"],
        [
            ["整理弹药", "上传简历、完善个人档案与邮件签名", "简历库 PDF 解析（PDFBox + AI 可选），设置页档案完整度提示与签名预览"],
            ["找目标", "从公司库筛选 AI 公司，判断哪些值得投", "228 家种子公司；城市 / 优先级 / 有邮箱筛选；AI 匹配评估与切入角度"],
            ["找人", "管理招聘负责人、用人经理、内推人脉", "联系人分类、标签、去重与合并、CSV/TSV/JSON/XLSX 导入与导出"],
            ["写邮件", "针对不同对象选策略与模板，生成个性化邮件", "A–F 六策略模板；C/D/E 类个性化变量强校验；AI 策略推荐与润色"],
            ["发送与记录", "真实发出邮件并记录投递、回复结果", "写邮件页保存草稿 / 标记已发送；邮件记录页勾选「已投递」「已回复」"],
            ["跟进", "对发出多日未回复的邮件写跟进", "跟进页待跟进提示、跟进邮件对话框、自动跟进模板与 60 秒扫描"],
            ["批量触达", "对多家公司用 A/B 模板批量发信并比较效果", "发信活动：dry-run 模拟、轮询 / 随机 / 加权 / 探索四种分配，z 检验显著性"],
            ["复盘与迁移", "看工作台统计，导出数据备份", "工作台 9 个可配置模块；CSV / JSON 导出联系人与邮件等数据"],
        ],
        widths=[14, 36, 50],
        first_col_center=True,
    )
    r.p(
        "从用户视角看，一次完整的外联闭环是：**上传简历 → 维护档案 → 选公司并评估 → 找到联系人 → 按策略生成邮件 → 发送并记录 → 到期跟进 → 复盘 A/B 效果**。"
        "系统里的每个页面都对应这条链路中的某个环节，没有任何一个页面是孤立的功能陈列。"
    )

    r.h2("2.2　核心业务流程")
    r.p(
        "业务主流程可以概括为「人、司、信、跟、复盘」五个对象之间的流转。公司与联系人是一对多关系；联系人与邮件记录是一对多关系，"
        "但系统强制「一人只发一个版本」：同一联系人已有发送或回复记录时，再次保存新版本会被拒绝（409），必须先处理原记录。"
        "邮件记录从草稿或已生成开始，经草稿 / 已生成 / 排队中 / 发送中 / 已发送 / 已投递 / 未投递 / 退信 / 已回复 / 面试邀约 / 拒绝 / 发送失败 12 个状态流转；"
        "已发送且超过跟进间隔仍未回复的记录会出现在跟进页，可手动写跟进邮件或由后台按规则自动生成跟进记录。"
        "发信活动把「公司 × 模板」批量编排为排队记录，由后台 worker 在发送时段和每日上限内按间隔逐封发出，并用两比例 z 检验比较不同模板的回复率。"
    )

    r.h2("2.3　功能需求清单")
    r.p("按模块列出系统已实现的功能点，以及对应的后端入口（路由均可在附录 B 中查到）：")
    r.table(
        "功能需求与实现对照",
        ["模块", "功能需求", "后端入口（示例）"],
        [
            ["工作台", "9 个默认 Widget + 12 种模块类型，编辑模式增删改、上下移动、显隐", "GET /api/dashboard/snapshot；/api/widgets/*"],
            ["简历库", "上传 PDF（扩展名与 %PDF- 魔数校验、大小限制）、解析、重新解析、编辑、删除", "POST /api/resumes；POST /api/resumes/{id}/reparse"],
            ["联系人", "分类 / 标签 / 分页 / 搜索 / 去重 / 合并 / 导入 / 导出 / 统计", "GET /api/contacts；POST /api/contacts/merge；POST /api/contacts/import"],
            ["公司库", "种子线索、筛选、导入、单家与批量 AI 评估（≤200）", "POST /api/companies/{id}/analyze；POST /api/companies/batch-analyze"],
            ["写邮件", "按模板或策略生成，支持 AI 润色与 AI 策略推荐、自然度检查", "POST /api/emails/generate；POST /api/ai/*"],
            ["邮件记录", "列表筛选分页、详情、编辑、删除、标记已发送 / 已跟进、投递与回复勾选", "GET /api/emails/records；PATCH .../delivery、.../reply"],
            ["跟进", "待跟进判定、跟进邮件生成、自动跟进扫描", "GET /api/dashboard/snapshot；FollowUpService 每 60 秒扫描"],
            ["模板库", "A–F 六种策略模板与自动跟进模板的增删改查、按策略查询、初始化默认模板", "GET/POST/PUT/DELETE /api/templates*"],
            ["发信活动", "草稿 → 准备 → 运行 / 暂停 / 继续 / 完成；A/B 变体、显著性、重试失败", "POST /api/campaigns/{id}/prepare、start、pause、resume、significance、retry-failed"],
            ["自动化规则", "follow_up / send_window / daily_limit / significance 四类规则，global 或 campaign 作用域", "GET/PUT/DELETE /api/automation-rules"],
            ["设置", "个人档案、SMTP 配置与测试、AI 配置、演示数据载入 / 清除、数据导出", "GET/PUT /api/settings/email、/api/settings/ai"],
            ["安全与引导", "API Token 自动生成、写入 `/api/bootstrap`、Origin 校验、健康检查", "GET /api/bootstrap；GET /health"],
        ],
        widths=[11, 50, 39],
        first_col_center=True,
    )

    r.h2("2.4　非功能需求与设计约束")
    r.bullet("**本地单用户、零登录摩擦：**不设登录页；写请求由每台机器首次启动随机生成的 `api_token` 保护，前端通过同源约束下的 `GET /api/bootstrap` 取得令牌并附带 `X-Api-Token`。")
    r.bullet("**密钥不落明文：**SMTP 授权码与 AI API Key 使用 AES-GCM 加密后存入 `app_settings`，接口返回掩码值，日志与错误信息对密码脱敏。")
    r.bullet("**不伪造数据：**工作台与各页统计全部实时查询数据库；未接入 AI 时降级到规则并在响应中标明 `ai_used=false`。")
    r.bullet("**可复现：**SQL 脚本可干净导入；测试固定使用独立库 `outreach_os_junit`；报告与截图均由脚本生成。")
    r.bullet("**数据隔离：**演示数据以 `is_demo=1` 标记，可一键载入与清除，不影响真实业务记录；真实业务版的截图脚本在采集前先断言库中没有演示数据。")

    # ===================================================================== 3 技术架构
    r.h1("3　技术架构与目录结构")
    r.h2("3.1　总体架构与分层设计")
    r.p(
        "系统采用前后端分离的单体架构：浏览器运行 Next.js 前端，所有数据通过 `http://127.0.0.1:8001` 的 JSON 接口访问 Spring Boot 后端；后端只监听本机回环地址，"
        "写请求先经过 GuardFilter 的安全校验，再进入 Controller，由 Service 编排业务并通过 MyBatis Mapper 访问 MySQL。"
        "唯一会主动向外发信的是运行在独立守护线程里的 CampaignSenderService。总体架构见图 1。"
    )
    r.figure(d["_fig"]["architecture"], "启程 Outreach OS 总体架构与分层（前端 / 安全过滤 / Controller / Service / Mapper / MySQL 与外部依赖）")
    r.p(
        "各层职责如下：**web 层**（15 个 @RestController）只做参数绑定、校验与响应组装，出错时抛出 ApiException 交给 GlobalExceptionHandler；"
        "**service 层**（24 个 Service）承载全部业务规则：模板渲染、个性化校验、邮件状态机、活动编排、规则解析、自动跟进、显著性检验、AI 调用与降级、导入导出、PDF 解析、种子数据；"
        "**mapper 层**（10 个接口 + 10 个 XML）只负责 SQL，动态条件用 `<if>`、`<foreach>`、`<where>` 组合；**entity 层**（10 个实体）与表一一对应；"
        "**common / config / security** 提供异常、时间工具、JSON 工具、AES-GCM 加密、CORS、启动建表、启动种子与安全过滤器。"
    )

    r.h2("3.2　一次请求的处理路径")
    r.p(
        "以「写邮件」页点击「生成邮件」为例，一次写请求的完整路径是：浏览器 `lib/api.ts` 先从缓存的 `api_token` 附带 `X-Api-Token` 发出 `POST /api/emails/generate`；"
        "GuardFilter 校验 Origin 白名单与令牌（常量时间比对）；EmailsController 转交 EmailService.generate；EmailService 查联系人、简历与模板，"
        "校验模板是否启用以及 C/D/E 策略的个性化变量是否齐全，再由 EmailGeneratorService 按「个人档案 → 自定义变量 → 联系人 → 简历」的顺序合并变量、替换 `{{var}}` 占位符；"
        "若请求开启 AI 润色，则经 AiEnhanceHelper 调用 OpenAI 兼容接口，失败或超时（20 秒）时返回 null 并保留模板原文；最后返回主题、正文与模板信息，模板的 `usage_count` 加 1。"
        "处理时序见图 2。"
    )
    r.figure(d["_fig"]["sequence"], "邮件生成接口（POST /api/emails/generate）的调用时序：安全校验 → 校验与渲染 → 可选 AI 润色 → 返回")
    r.p(
        "前端 `lib/api.ts` 的 request 函数统一处理错误：后端返回的 `detail` 字段被解析为 `ApiError`，页面直接展示在 toast 或表单提示里；"
        "遇到 401 时会重新拉取 `/api/bootstrap` 刷新令牌并自动重试一次，覆盖「后端重启后令牌变化」的常见情形。"
    )

    r.h2("3.3　技术选型与主要依赖")
    r.p("后端以 Maven 管理依赖，父工程为 `spring-boot-starter-parent` 3.2.5，编译目标 Java 17（本机 JDK 24 构建与运行）；前端由 npm 管理。主要依赖与版本如下：")
    r.table(
        "后端主要依赖（backend/pom.xml 实测版本）",
        ["依赖", "版本", "用途"],
        [
            ["spring-boot-starter-parent", "3.2.5", "依赖与插件版本管理；内嵌 Tomcat 10.1.20、Spring Framework 6.1.6、Jackson 2.15.4"],
            ["spring-boot-starter-web", "随父工程", "Spring MVC、内嵌 Tomcat、JSON 序列化"],
            ["spring-boot-starter-validation", "随父工程", "Bean Validation 注解校验"],
            ["spring-boot-starter-jdbc", "随父工程", "JDBC、HikariCP 连接池（连接池 5.0.1，最大 10、最小空闲 2）"],
            ["spring-boot-starter-mail", "随父工程", "Jakarta Mail 2.0.3，SMTP 发信（SSL / STARTTLS）"],
            ["mybatis-spring-boot-starter", "3.0.3", "MyBatis 3.5.14 + mybatis-spring 3.0.3，XML Mapper"],
            ["mysql-connector-j", "随父工程", "MySQL 驱动（runtime）"],
            ["pdfbox", "3.0.3", "解析上传简历 PDF 文本"],
            ["poi-ooxml", "5.2.5", "导入 XLSX / XLSM 联系人、公司"],
            ["commons-csv", "1.11.0", "CSV / TSV 解析（联系人、公司导入）"],
            ["lombok", "1.18.38", "实体与构造注入的样板代码简化（optional）"],
            ["spring-boot-starter-test", "随父工程", "JUnit Jupiter 5.10.2、MockMvc、AssertJ"],
        ],
        widths=[30, 14, 56],
        first_col_center=False,
    )
    deps = FE["deps"]
    dev = FE["dev_deps"]
    r.table(
        "前端主要依赖（frontend/package.json 实测版本）",
        ["依赖", "版本", "用途"],
        [
            ["next", deps.get("next", ""), "App Router、服务端组件与开发服务器"],
            ["react / react-dom", f"{deps.get('react', '')} / {deps.get('react-dom', '')}", "界面渲染与交互"],
            ["typescript", dev.get("typescript", ""), "类型检查（npm run typecheck）"],
            ["tailwindcss / @tailwindcss/postcss", f"{dev.get('tailwindcss', '')} / {dev.get('@tailwindcss/postcss', '')}", "Tailwind CSS v4 原子样式与主题变量"],
            ["recharts", deps.get("recharts", ""), "工作台策略分布环图、本周节奏柱状图等图表"],
            ["@remixicon/react", deps.get("@remixicon/react", ""), "统一风格的矢量图标（不使用 Emoji）"],
            ["@fontsource-variable/inter", deps.get("@fontsource-variable/inter", ""), "界面西文字体 Inter Variable"],
            ["tailwind-merge", deps.get("tailwind-merge", ""), "合并条件类名（lib/cn.ts）"],
            ["puppeteer", dev.get("puppeteer", ""), "端到端验收与截图脚本（仅开发依赖）"],
        ],
        widths=[28, 14, 58],
        first_col_center=False,
    )

    r.h2("3.4　目录结构")
    r.p("仓库 `outreach-os-java` 的顶层目录与后端包结构如下（行数为实测统计）：")
    pk = J["packages"]
    rows = []
    desc = {
        "common": "ApiException、GlobalExceptionHandler、Helpers、JsonUtil、PyTime、Resp、SecretCrypto",
        "config": "JacksonConfig、OutreachProperties、SchemaInitializer、StartupSeeder、WebConfig(CORS)",
        "entity": "10 个实体，与 10 张表一一对应",
        "mapper": "10 个 MyBatis Mapper 接口",
        "security": "GuardFilter：Origin 白名单 + X-Api-Token 校验",
        "service": "24 个业务 Service（生成、状态机、活动、worker、规则、跟进、显著性、AI、导入导出、解析、种子）",
        "web": "15 个 @RestController",
        "(root)": "OutreachApplication 启动类",
    }
    for key in ("web", "service", "common", "mapper", "entity", "config", "security", "(root)"):
        if key in pk and pk[key]["files"] > 0:
            rows.append([f"com.outreach.{key}" if key != "(root)" else "com.outreach", str(pk[key]["files"]), f"{pk[key]['lines']:,}", desc.get(key, "")])
    rows.append(["resources/mapper", "10", "—", "10 个 MyBatis XML（共 10 个文件，语句数见 5.3 节表）"])
    rows.append(["resources/db", "1", "—", "schema.sql：10 张表 DDL，与交付的 01_schema.sql 内容一致"])
    rows.append(["src/test/java", str(d["tests"]["files"]), f"{d['tests']['lines']:,}", "BaseIntegrationTest + 7 个测试类，68 个 @Test"])
    r.table(
        "后端目录 / 包职责与规模（Java 源文件行数为实测）",
        ["包 / 目录", "文件数", "行数", "职责与主要类"],
        rows,
        widths=[22, 9, 10, 59],
        first_col_center=False,
    )
    r.p(
        "前端 `frontend/` 下：`app/` 为 App Router 路由（10 个 page.tsx，/、/resumes、/contacts、/companies、/emails、/templates、/campaigns、/campaigns/[id]、/tracking、/settings，其中 /emails 与 /settings 用标签页切换子视图）；"
        f"`components/` 为按功能组织的界面组件（{FE['by_root']['components']['files']} 个文件、{FE['by_root']['components']['lines']:,} 行，含 ui、layout、workspace、widgets、emails、contacts、companies、campaigns、templates、tracking、settings、resumes、charts、providers 等子目录）；"
        f"`lib/` 为请求出口 api.ts（{FE['lib_files'].get('api.ts', 0)} 行）、类型 types.ts、格式化 format.ts、类名合并 cn.ts 与异步 Hook use-async.ts；"
        "`scripts/` 为 e2e.mjs（验收 + 演示版截图）、shoot-real.mjs（真实业务版截图，只读）与 browser.mjs。仓库根目录 `scripts/` 提供 start-backend / start-frontend 的 .bat 与 .sh 启动脚本。"
        f"前端 app + components + lib 共 {FE['files']} 个 ts / tsx / css 文件、{FE['lines']:,} 行，包含 {FE['data_testids']} 处 data-testid 测试锚点。"
    )

    r.h2("3.5　与原始 FastAPI 版的对应关系")
    r.p(
        "Java 版是对原 FastAPI + SQLite 后端的一次等价重写：路由、请求与响应字段、中文提示文案尽量保持一致，使既有前端无需改动即可联调。"
        "表 7 列出了两版之间有意为之的行为差异及原因。"
    )
    r.table(
        "Java 版与原始 FastAPI 版的契约差异",
        ["项目", "原 FastAPI 版", "Java 版（本仓库）", "原因"],
        [
            ["邮件状态值", "部分列表接口返回枚举大写名", "所有接口统一返回小写值（draft、generated、sent…）", "前端按小写比较状态，大写会导致徽标与筛选失效"],
            ["include_demo 默认值", "列表 / 导出默认 false", "UI 列表与导出默认 true", "演示数据与真实数据同屏展示，演示数据可一键清除"],
            ["GET /api/templates 默认过滤", "返回全部模板（含跟进模板）", "默认 template_type=initial，仅返回 A–F；传 all 查看全部", "C 类缺个性化变量时前端按 strategy_type 查策略元数据，跟进模板 strategy_type 为空会崩溃"],
            ["统计口径", "部分统计排除演示数据", "统计查询包含演示行（与列表一致）", "工作台数字与列表条数一致，避免「列出 6 条、统计 4 条」"],
            ["密钥加密", "Fernet（Python）", "AES-GCM，密文前缀同为 enc:v1:", "Java 侧独立实现；旧密文不迁移，需在设置页重新保存一次密钥"],
            ["跟进延迟默认值", "30 天", "30 天（前后端一致）", "跟进页「待跟进」标记与后端规则保持一致；前端对话框提示语保留产品文案"],
        ],
        widths=[16, 22, 30, 32],
        first_col_center=False,
        size=9.5,
    )
