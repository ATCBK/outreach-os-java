# -*- coding: utf-8 -*-
"""Appendices A–E and references."""
from __future__ import annotations

from report_part4 import ROUTE_PURPOSE

# (key, default/env, note) — extracted from backend/src/main/resources/application.yml
APPENDIX_A = [
    ("server.port", "${PORT:8001}", "后端 HTTP 端口"),
    ("server.address", "127.0.0.1", "只监听本机回环地址"),
    ("spring.config.import", "optional:file:./.env[.properties]", "可选读取工作目录 .env 作为环境变量"),
    ("spring.datasource.url", "${DB_URL:jdbc:mysql://127.0.0.1:3307/outreach_os?useUnicode=true&characterEncoding=utf8&serverTimezone=Asia/Shanghai&useSSL=false&allowPublicKeyRetrieval=true&createDatabaseIfNotExist=true}", "数据库连接串；默认库 outreach_os，允许自动建库"),
    ("spring.datasource.username", "${DB_USER:outreach}", "数据库账号"),
    ("spring.datasource.password", "${DB_PASSWORD:…}", "数据库密码；本地开发默认值，部署时用环境变量覆盖（报告中不列出）"),
    ("spring.datasource.hikari.maximum-pool-size / minimum-idle", "10 / 2", "HikariCP 连接池"),
    ("spring.servlet.multipart.max-file-size / max-request-size", "20MB / 25MB", "上传体积上限"),
    ("spring.jackson.date-format / time-zone", "yyyy-MM-dd HH:mm:ss / Asia/Shanghai", "JSON 时间格式"),
    ("spring.task.scheduling.pool.size", "1", "Spring 调度线程池大小，与单线程 worker 呼应"),
    ("spring.web.resources.add-mappings", "false", "后端不托管静态资源（仅 API）"),
    ("mybatis.mapper-locations", "classpath:mapper/*.xml", "MyBatis XML 位置"),
    ("mybatis.configuration.map-underscore-to-camel-case", "true", "下划线列名转驼峰属性"),
    ("mybatis.type-aliases-package", "com.outreach.entity", "实体别名包"),
    ("outreach.cors-origins", "http://localhost:3000、http://127.0.0.1:3000、http://localhost:3001、http://127.0.0.1:3001、http://127.0.0.1:8001、http://localhost:8001", "CORS 与 Origin 校验共用的白名单"),
    ("outreach.max-upload-size", "${MAX_UPLOAD_SIZE:10485760}", "业务层上传大小上限（10MB）"),
    ("outreach.upload-dir", "./data/uploads", "简历文件保存目录"),
    ("outreach.secret-key", "${APP_SECRET_KEY:}（空）", "密钥加密主密钥；留空时自动生成保存到 data/.secret_key"),
    ("outreach.enable-worker", "${OUTREACH_START_WORKER:true}", "是否启动后台发送线程"),
    ("outreach.smtp.host / port / security", "${SMTP_HOST:smtp.qq.com} / ${SMTP_PORT:465} / ${SMTP_SECURITY:ssl}", "SMTP 服务器、端口与加密方式（ssl 或 starttls）"),
    ("outreach.smtp.sender / password / from-name", "${SMTP_SENDER:} / ${SMTP_PASSWORD:} / ${SMTP_FROM_NAME:}（均空）", "发信邮箱、授权码与发件人名称；也可在设置页保存（密文入库，优先使用）"),
    ("outreach.ai.api-key / base-url / model", "${AI_API_KEY:} / ${AI_BASE_URL:} / ${AI_MODEL:}（均空）", "OpenAI 兼容大模型配置（设置页保存的配置同样生效）"),
    ("outreach.ai.openai-api-key / anthropic-api-key", "${OPENAI_API_KEY:} / ${ANTHROPIC_API_KEY:}（均空）", "环境变量提供商密钥"),
    ("outreach.ai.default-provider / openai-model / anthropic-model", "openai / gpt-4-turbo-preview / claude-3-sonnet-20240229", "默认提供方与模型名（未配置密钥时不会调用）"),
    ("outreach.ai.timeout", "30", "AI 调用超时（秒）"),
    ("outreach.candidate-email / candidate-phone", "${CANDIDATE_EMAIL:} / ${CANDIDATE_PHONE:}（均空）", "种子档案中联系方式的覆盖项"),
    ("logging.level.root", "INFO", "日志级别"),
]


def build(r, d):
    J, E, SC, FE, JT, ENV, RS = d["java"], d["endpoints"], d["schema"], d["frontend"], d["junit"], d["environment"], d["resources"]
    real = d["real_dataset"]

    # ===================================================================== 附录 A
    r.h1("附录A　关键配置清单")
    r.p("以下为 `backend/src/main/resources/application.yml` 的配置项清单（环境变量写法与默认值均取自源文件；不含任何真实密钥）。部署时通过同名环境变量或 `backend/.env` 覆盖。")
    r.table("application.yml 关键配置项", ["配置项", "默认值 / 环境变量", "说明"], [[a, b, c] for a, b, c in APPENDIX_A], widths=[36, 30, 34], first_col_center=False, size=8.5)
    r.p("前端仅需一个环境变量：`NEXT_PUBLIC_API_URL`（默认 `http://127.0.0.1:8001`），写入 `frontend/.env.local`；另有 `NEXT_PUBLIC_APP_NAME`（启程 Outreach OS）与 `NEXT_PUBLIC_APP_VERSION`（2.0.0）。后端启动时生成的关键文件：`backend/data/uploads/`（简历文件）与 `backend/data/.secret_key`（主密钥，已 gitignore）。")

    # ===================================================================== 附录 B
    r.h1("附录B　接口清单")
    r.p(
        f"下表列出后端全部 {E['total']} 个路由（由 Controller 注解统计）：`/api/*` {E['api']} 个，另有 `GET /` 与 `GET /health`。"
        "写请求（POST / PUT / PATCH / DELETE）需要请求头 `X-Api-Token`，且带 Origin 头时必须在白名单内；错误响应统一为 `{\"detail\": \"…\"}`（400 / 401 / 403 / 404 / 409 / 422 / 500）。"
    )
    rows = []
    for i, rt in enumerate(E["routes"], 1):
        key = f"{rt['method']} {rt['path']}"
        rows.append([str(i), rt["method"], rt["path"], ROUTE_PURPOSE.get(key, rt["controller"])])
    r.table("后端路由完整清单（84 个）", ["#", "方法", "路径", "说明"], rows, widths=[6, 11, 36, 47], first_col_center=True, size=7.5)
    r.p("说明：带 `{…Id}` 的路径参数均为整数；列表接口的分页包结构为 `{items, total, page, page_size, pages}`；文件导出接口返回 `Content-Disposition: attachment` 并带 UTF-8 文件名。")

    # ===================================================================== 附录 C
    r.h1("附录C　项目实施结果")
    r.h2("C.1　实施环境")
    r.table(
        "实施环境实测记录",
        ["项目", "值"],
        [
            ["记录时间", ENV["date"]],
            ["操作系统", ENV["os"]],
            ["Java", ENV["java"]],
            ["Maven", ENV["maven"]],
            ["Maven 使用的 JDK", ENV["mvn_java"]],
            ["Node.js / npm", f"{ENV['node']} / {ENV['npm']}"],
            ["MySQL", ENV["mysql"]],
            ["Python（仅工具）", ENV["python"]],
            ["Spring Boot", ENV["spring_boot"]],
            ["数据库", "；".join(ENV["databases"])],
        ],
        widths=[22, 78],
        first_col_center=False,
    )
    r.h2("C.2　代码规模统计")
    pk = J["packages"]
    rows = []
    for key, label in (("web", "web（Controller）"), ("service", "service"), ("common", "common"), ("mapper", "mapper（接口）"),
                       ("entity", "entity"), ("config", "config"), ("security", "security"), ("(root)", "启动类")):
        if key in pk and pk[key]["files"] > 0:
            rows.append([label, str(pk[key]["files"]), f"{pk[key]['lines']:,}"])
    rows.append(["后端 Java 合计", str(J["files"]), f"{J['lines']:,}"])
    rows.append(["MyBatis XML（10 个文件）", "10", f"{sum(v['statements'] for v in d['mappers'].values())} 条语句"])
    rows.append(["测试 Java（8 个文件）", str(d["tests"]["files"]), f"{d['tests']['lines']:,}"])
    rows.append(["前端 app + components + lib", str(FE["files"]), f"{FE['lines']:,}"])
    r.table("代码规模统计（实测）", ["范围", "文件数", "行数 / 语句数"], rows, widths=[34, 14, 24], first_col_center=False)
    r.h2("C.3　数据库与种子数据")
    r.table(
        "数据库对象与种子数据规模",
        ["对象", "数量", "说明"],
        [
            ["表", str(SC["table_count"]), "、".join(SC["tables"])],
            ["字段", str(SC["columns_total"]), "各表字段数：" + "，".join(f"{k} {v}" for k, v in SC["columns"].items())],
            ["外键", str(SC["foreign_keys"]), "1 个 RESTRICT、6 个 ON DELETE SET NULL（含 1 个自引用）"],
            ["二级 / 唯一索引", str(SC["index_keys"]), f"其中唯一索引 {SC['unique_keys']} 个、普通索引 {SC['plain_keys']} 个"],
            ["种子公司", str(RS["companies_seed"]), f"其中有招聘邮箱 {RS['companies_with_email']} 家；JSON 种子文件 companies_seed.json"],
            ["种子模板", str(RS["seed_templates"]), "、".join(RS["template_names"])],
            ["工作台模块目录 / 默认", f"{RS['widget_catalog_types']} / {RS['widget_defaults']}", "模块类型：" + "、".join(RS["widget_catalog_keys"])],
            ["自动化规则默认", "4", "follow_up / send_window / daily_limit / significance"],
            ["应用设置占位", "3", "smtp 配置、ai 配置、api_token 占位（首次启动替换）"],
        ],
        widths=[16, 10, 74],
        first_col_center=False,
        size=9.0,
    )
    r.h2("C.4　测试与验收结果汇总")
    rows = [
        ["JUnit 5 集成测试", f"{JT['total_tests']} 个测试，{JT['total_failures']} 失败、{JT['total_errors']} 错误、{JT['total_skipped']} 跳过", f"约 {JT['total_time_s']} 秒；库 outreach_os_junit"],
        ["Puppeteer 端到端验收", f"{d['e2e']['steps_passed']}/{d['e2e']['steps_total']} 步通过", f"截图 {d['screenshots']['demo-version']['count']} 张（演示数据版）；控制台 / 网络错误 0"],
        ["真实业务版截图运行", f"{d['real_shoot']['steps_passed']}/{d['real_shoot']['steps_total']} 步通过", f"截图 {d['screenshots']['real-version']['count']} 张；只读运行"],
        ["SQL 干净导入验证", "01、02 退出码 0；六项行数与行哈希一致", f"导入库冷启动 {d['sql_import_check']['backend_boot']['started_seconds']} 秒；/health healthy"],
        ["接口数量", f"{E['total']} 个路由（/api/* {E['api']} 个）", "与原 FastAPI 版 84 个路由一一对应"],
    ]
    r.table("测试与验收结果汇总", ["项目", "结果", "备注"], rows, widths=[20, 36, 44], first_col_center=False)
    r.h2("C.5　真实业务数据集快照")
    st = real["snapshot_stats"]
    r.p(
        f"真实业务库 `outreach_os_real`（`docs/verification/real-dataset.json`）：工作台快照为简历 {st['resumes']}、联系人 {st['contacts']}、邮件 {st['emails_total']}、草稿 {st['drafts']}、已发送 {st['sent']}、已回复 {st['replied']}、回复率 {st['reply_rate']}%、待跟进 {st['followups_due']}、覆盖公司 {st['companies']}、模板 {st['templates']}；"
        f"公司库共 {real['company_stats']['total']} 家（{real['company_stats']['with_email']} 家有邮箱，{real['company_stats']['uncategorized']} 家未分类）。"
        "六封邮件记录的明细见下表。"
    )
    rows = []
    for rec in sorted(real["records"], key=lambda x: x["id"]):
        rows.append([str(rec["id"]), rec["contact"], rec["company"], rec["template_strategy"], rec["status"], rec["subject"]])
    r.table(
        "真实业务库邮件记录明细（6 条）",
        ["ID", "联系人", "公司", "策略", "状态", "主题"],
        rows,
        widths=[5, 15, 12, 6, 10, 52],
        first_col_center=True,
        size=8.5,
    )
    r.p(
        "其中 ID 1（张敏）的 sent_at 回填为 2026-11-12，用于展示「待跟进」状态（已等待 38 天，超过默认跟进间隔 30 天）；ID 3（王雪）与 ID 4（陈立）分别标记为已回复与面试邀约；"
        "ID 5、ID 6 为 dry-run 活动生成的两条已生成记录。"
        "已评估的 4 家公司（真实 AI 调用，ai_used=true，匹配度均为「高」）：" +
        "、".join(f"{a['name']}（{a['city']}）" for a in real["analysis"]) + "。"
        "演示数据库 `outreach_os_demo` 在端到端运行并清理后为：联系人 6（全部为演示数据）、邮件记录 5（全部为演示数据）、简历 2（全部为演示数据）、公司 228（种子）、模板 7、活动 0。"
    )

    # ===================================================================== 附录 D
    r.h1("附录D　复现步骤与已知问题")
    r.h2("D.1　复现步骤")
    steps = [
        "准备环境：JDK 17+（实测 JDK 24）、Maven 3.9+、Node.js 20+（实测 v24）、MySQL 8.0+（实测 9.0.1）。",
        "创建数据库 outreach_os 并导入 docs/sql/01_schema.sql 与 02_init_data.sql（见 9.2 节）；或只建空库交给后端自动建表与播种。",
        "启动后端：cd backend && mvn -DskipTests package && java -jar target/outreach-os-backend-1.0.0.jar（默认 127.0.0.1:8001）；用 curl http://127.0.0.1:8001/health 确认。",
        "启动前端：cd frontend && npm install && NEXT_PUBLIC_API_URL=http://127.0.0.1:8001 npx next dev -p 3000；浏览器打开 http://127.0.0.1:3000。",
        "系统验证：在「设置 → 发信配置」填写 SMTP 并测试连接；在「AI 与数据」查看 AI 提供方；在「AI 与数据」载入演示数据即可看到完整工作台；演示数据可一键清除。",
        "自动化验证：cd backend && mvn test 运行 68 个 JUnit 测试（使用独立库 outreach_os_junit）；端到端脚本命令见 9.6 节（需前后端运行并安装 puppeteer）。",
        "重新生成本报告：python docs/report_data.py 统计数字，python docs/build_report.py 生成 docx 与 report_stats.json；打开 Word 后按 F9 或「更新域」刷新目录页码。",
    ]
    for i, s in enumerate(steps, 1):
        r.p(f"（{i}）{s}")
    r.h2("D.2　已知问题与局限")
    r.p("除第 11 章列出的风险外，复现时需注意以下具体问题：")
    r.bullet("默认数据库端口为 3307（项目专用 MySQL 实例）；若本机 MySQL 在 3306，请设置 DB_URL 环境变量，例如 `DB_URL=jdbc:mysql://127.0.0.1:3306/outreach_os?useUnicode=true&characterEncoding=utf8&serverTimezone=Asia/Shanghai&useSSL=false&allowPublicKeyRetrieval=true`。")
    r.bullet("若修改了 outreach.secret-key 或删除了 data/.secret_key，已加密保存的 SMTP 授权码与 AI Key 将无法解密，需要在设置页重新填写。")
    r.bullet("端到端脚本 e2e.mjs 会调用演示数据的载入与清除接口，必须对演示库（如 outreach_os_demo）运行，不要对真实业务库运行；脚本通过 OUTREACH_START_WORKER=false 与 SHOTS_DIR 环境变量隔离。")
    r.bullet("前端生产构建（next build）需要本机可用的 Chrome 用于 puppeteer 依赖之外无额外要求；`npm run typecheck` 用于类型检查。")
    r.bullet("报告中移动端截图仅展示首屏裁剪区域（宽 780 像素裁剪到高 1688 像素，即 390×844 CSS 像素 @2x），完整长图见提交包 `04_演示与截图/界面截图/`。")

    # ===================================================================== 附录 E
    r.h1("附录E　提交物清单与开发模式申报")
    r.p("提交包按课程命名规范组织为 `241411040124_滕昌保_启程OutreachOS_轨道B.zip`，解压后的目录结构如下：")
    r.table(
        "提交包目录结构（由 docs/build_deliverable.py 组装）",
        ["目录 / 文件", "内容"],
        [
            ["README.md", "提交包说明：基本信息、目录说明、快速启动与测试验收摘要"],
            ["01_项目源码/outreach-os-java/", "完整前后端源码：backend/（Spring Boot + MyBatis）、frontend/（Next.js）、scripts/（启动脚本）、docs/（报告生成脚本、SQL 源、验证记录、两套截图）、README.md、PLAN.md；不含 node_modules、target、.next、.git、.env、data"],
            ["02_数据库SQL/01_schema.sql", "建表脚本：10 张表 DDL（与 backend 内置 schema.sql 一致）"],
            ["02_数据库SQL/02_init_data.sql", "初始化数据：档案 1、模板 7、模块 9、规则 4、设置占位 3、公司 228；无任何密钥"],
            ["02_数据库SQL/README.md", "SQL 导入说明"],
            ["03_项目报告/报告_启程OutreachOS_智能求职外联系统_结课项目.docx", "本报告（含基本信息与开发模式申报、系统概述与创意亮点、技术架构与目录结构、核心代码与设计说明、环境配置与运行指南、两套功能截图及全部附录）"],
            [f"04_演示与截图/界面截图/真实业务版/（{d['screenshots']['real-version']['count']} 张）", "真实业务数据（真实简历 PDF、真实联系人、AI 润色邮件、真实 AI 公司评估）下的界面截图"],
            [f"04_演示与截图/界面截图/演示数据版/（{d['screenshots']['demo-version']['count']} 张）", "演示数据模式下由端到端验收脚本截取的界面截图"],
            ["04_演示与截图/运行记录/", "junit-results.json、environment.json、sql-import-check.json、real-dataset.json、e2e-acceptance.md、screenshot-manifest.md 与 backend / frontend 运行日志"],
        ],
        widths=[34, 66],
        first_col_center=False,
        size=9.0,
    )
    r.p(
        "**开发模式再次申报：**本项目为**轨道 B（AI 辅助开发）**。前端界面与交互沿用既有产品设计；后端由 AI 辅助以 Spring Boot 重写；"
        "全部截图来自真实运行（两套脚本、合计 " + str(d['screenshots']['real-version']['count'] + d['screenshots']['demo-version']['count']) + " 张），全部数字来自实测记录；原对照仓库 `ai-job-outreach` 未做任何修改。"
        f"生成本报告所用脚本：`docs/report_data.py`（{d['scripts'].get('report_data.py', 0)} 行，数据采集）、`docs/report_figures.py`（图表与移动端裁剪）、`docs/report_style.py`（版式）、`docs/report_part1.py`–`report_part4.py`（正文）、`docs/build_report.py`（组装入口）；"
        f"统计结果写入 `docs/report_stats.json`，可据此独立核对报告中的每一个数字。"
    )

    # ===================================================================== 参考文献
    r.h1("参考文献与资料来源")
    refs = [
        "[1] Spring Boot Reference Documentation 3.2.x. https://docs.spring.io/spring-boot/docs/3.2.x/reference/html/",
        "[2] MyBatis 3 文档（XML Mapper、动态 SQL）. https://mybatis.org/mybatis-3/zh_CN/",
        "[3] Spring Framework 6.1 Reference：Spring MVC、CORS、HandlerInterceptor / Filter. https://docs.spring.io/spring-framework/reference/",
        "[4] MySQL 9.0 Reference Manual：InnoDB、JSON、utf8mb4. https://dev.mysql.com/doc/refman/9.0/en/",
        "[5] Next.js 16 Documentation（App Router）. https://nextjs.org/docs",
        "[6] React 19 Documentation. https://react.dev/",
        "[7] Tailwind CSS v4 Documentation（@theme、自定义变体）. https://tailwindcss.com/docs",
        "[8] Apache PDFBox 3.0 Documentation（Loader.loadPDF、PDFTextStripper）. https://pdfbox.apache.org/docs/3.0.3/",
        "[9] Apache POI 5.2 Documentation（XSSFWorkbook）. https://poi.apache.org/components/spreadsheet/",
        "[10] Jakarta Mail 2.0 Specification（SMTPTransport、SSL / STARTTLS）. https://eclipse-ee4j.github.io/mail/",
        "[11] Abramowitz M, Stegun I A. Handbook of Mathematical Functions, 1964：式 7.1.26（误差函数近似）. 两比例 z 检验标准方法.",
        "[12] NIST/SEMATECH e-Handbook of Statistical Methods：Two-Sample Proportion Test. https://www.itl.nist.gov/div898/handbook/",
        "[13] OWASP ASVS / Cheat Sheet：Origin 校验、常量时间比较、AES-GCM 使用建议. https://cheatsheetseries.owasp.org/",
        "[14] 既有产品「启程 Outreach OS」原仓库 ai-job-outreach（FastAPI + SQLite，只读参考，未修改）.",
        "[15] 课程资料：《智能系统开发》期末大作业要求（技术栈、双轨制、去 AI 味规范、评分标准）.",
    ]
    for ref in refs:
        r.p(ref, indent=False, size=10.5, align="left")
