# 启程 Outreach OS · Java Spring Boot 版 — 执行计划与进度记录

> 本文件由项目负责人持续维护。每完成一个阶段更新「进度记录」并留下 Git 提交。
> 原项目 `D:\Project_building\ai-job-outreach` 只读，不做任何修改。

## 0. 约束与依据

| 文件 | 作用 |
|---|---|
| `D:\Project_building\JavaClass\智能系统开发_期末大作业要求(2).docx` | 课程大作业硬性要求与评分标准 |
| `D:\Project_building\NetClass\241411040124_滕昌保_NetClass` | 上次提交包的目录结构与 Word 报告排版参考（内容需全部适配本项目） |
| `D:\Project_building\ai-job-outreach` | 对照产品（FastAPI + SQLite + Next.js），接口契约与业务逻辑来源 |

硬性要求：后端 Spring Boot + Spring MVC + MyBatis + MySQL；分层 Controller / Service / Mapper / Entity；交付源码包 + 建表/初始化 SQL + 精排 Word 代码说明文档（六部分）+ 两套自动截图（演示数据版 / 真实业务版）+ 分阶段 Git 记录；如实申报轨道 B（AI 辅助）；打包命名 `241411040124_滕昌保_启程OutreachOS_轨道B.zip`。

用户确认项：轨道 B（AI 辅助）；项目名 **启程 Outreach OS**；目录 `outreach-os-java`；不补登录页（本地单用户工具，写入由每机一份的 API Token + Origin 校验保护，文档如实说明）。

## 1. 环境

- JDK 24：`D:\Programming_Software\JDK24`（编译目标 Java 17）
- Maven 3.9.9：`D:\Programming_Software\Maven\apache-maven-3.9.9`
- 独立 MySQL 9.0.1 实例（不触碰本机 3306）：端口 **3307**，数据目录 `D:\Project_building\JavaClass\mysql_data`，账号 `outreach / outreach_dev_2026`
- 数据库：`outreach_os`（默认 / 交付 SQL 验证）、`outreach_os_demo`（演示版截图）、`outreach_os_real`（真实版截图 + 真实 AI/SMTP 验证）、`outreach_os_junit`（JUnit 测试）
- Node v24.13.0；Python 3.12（仅文档 / SQL 生成脚本用，非运行依赖）；Puppeteer 在 `frontend/node_modules`
- 后端端口 8001，前端端口 3001（3000 被其他进程占用；CORS 已含 3000/3001）

## 2. 架构决策

- Spring Boot 3.2.5 + MyBatis Spring Boot Starter 3.0.3（XML Mapper）+ MySQL Connector/J 8.3.0 + Jakarta Validation + Spring Mail（Jakarta Mail）+ PDFBox 3.0.3 + Apache POI 5.2.5 + commons-csv 1.11.0 + Lombok 1.18.38 + JUnit 5
- 表结构与原项目 10 张业务表一一对应（profile / widgets / app_settings / resumes / companies / contacts / email_templates / campaigns / email_records / automation_rules），枚举存小写，时间为本地时间 DATETIME
- 契约对齐：错误体 `{"detail": "..."}`；分页 `{items,total,page,page_size,total_pages,has_next,has_prev}`；`GET /api/bootstrap` 下发 `api_token`；写请求校验 `X-Api-Token` + Origin
- 状态值：**统一输出小写**（原后端列表接口输出大写枚举名、前端按小写比较，Java 版修正为该契约不一致）
- 与前端契约相关的两处默认值对齐：列表/导出接口 `include_demo` 默认 `true`（演示数据在界面可见）；`GET /api/templates` 省略 `template_type` 时默认 `initial`（否则跟进模板 `strategy_type=null` 会让写信页 `STRATEGY_META[...]` 崩溃）
- 统计类查询包含演示数据行（与演示模式的界面一致）
- 后台发信 worker：`ScheduledExecutorService` 单线程，3 秒轮询，全局一次一封，按间隔等待；每 60 秒扫描自动跟进；启动恢复残留 sending → queued
- 密钥加密：AES-GCM（JCE，`enc:v1:` 前缀）+ `data/.secret_key` 或 `APP_SECRET_KEY`（不迁移旧 Fernet 密文，首次启动按环境变量/设置页重新写入）
- 前端：从原项目整目录复制，仅改 `frontend/.env.local` 的 API 地址，`scripts/e2e.mjs` 增加 `SHOTS_DIR` 环境变量支持，新增 `scripts/shoot-real.mjs`（真实业务版截图，只读不写业务数据）

## 3. 工作分解

| # | 任务 | 状态 |
|---|---|---|
| T0 | 新建独立仓库、Git 基线、独立 MySQL 3307 实例、PLAN.md | 完成 |
| T1 | 后端骨架：pom、application.yml、schema.sql、公共层、实体、Mapper、安全过滤器 | 完成 |
| T2 | 核心业务接口迁移（15 个 Controller / 84 个路由：82 个 `/api/*` + `/` + `/health`，与原 FastAPI 80 个 router 路由 + main.py 4 个路由一一对应） | 完成 |
| T3 | 后台 worker、自动跟进、规则引擎、发信 | 完成 |
| T4 | JUnit 测试 + 接口契约冒烟 | 完成（7 类 / 68 测试全绿） |
| T5 | 前端复制与联调、e2e 验收 | 完成（19/19 PASS，控制台/网络零报错） |
| T6 | 两套自动截图（演示数据版 32 张 / 真实业务版 33 张） | 完成 |
| T7 | Word 项目报告（六部分，python-docx 生成，回读校验） | 完成（101 页 / 25 表 / 75 图 / 8.79 MB；Word 渲染核对） |
| T8 | 交付打包（源码 / SQL / 文档 / 截图 / 运行记录 / zip） | 完成（396 文件 / 39.37 MB） |
| T9 | 独立核验与最终报告 | 完成（verify_deliverable.py 51/51 PASS） |

## 4. 进度记录

- 2026-12-20 立项：阅读课程要求与参考提交包；建立 `outreach-os-java` 独立 Git 仓库；初始化独立 MySQL 3307 实例与 `outreach_os` 数据库。
- 2026-12-20 T1：完成 pom.xml、application.yml、schema.sql、10 个 Entity、10 个 Mapper 接口与 XML、公共层、GuardFilter、GlobalExceptionHandler、核心 Service；`mvn compile` 通过。提交 `4c7a474`。
- 2026-12-20 T2/T3：并行子 Agent 完成 contacts/companies/import、resumes/ai、export/dashboard/dev 等模块；主线程完成 emails/templates/campaigns/worker/follow-up/rules/settings；全量 84 个路由（82 个 `/api/*` + `/` + `/health`）编译通过。提交 `f9371d0`。
- 2026-12-20 T5：复制前端（除 `node_modules` 为目录联接外与源项目一致），改 `.env.local`；typecheck 通过；e2e 首次 15/19，定位两处契约差异（模板列表默认值、`include_demo` 默认值与统计口径）修复后 **19/19 PASS**。
- 2026-12-20 T6-演示版：在 `outreach_os_demo` 上执行 e2e（含 `seed-demo` 与测试夹具清理），截图 32 张至 `docs/shots/demo-version/`。
- 2026-12-20 T6-真实版：`outreach_os_real` 重置后由 `docs/real-data/populate_real.py` 经公开 API 写入真实简历 PDF（PDFBox 解析出邮箱/电话/技能）、4 位真实联系人、4 封模板+AI 润色邮件、4 家公司 AI 评估、1 个 dry-run 活动；真实 SMTP 登录与 AI 调用（minimax-m3）实测可用；`shoot-real.mjs` 14/14 步 PASS，截图 33 张至 `docs/shots/real-version/`。期间将张敏记录 `sent_at` 回填为 2026-11-12 以展示「待跟进」状态（跟进规则默认 30 天）。
- 2026-12-20 T4：子 Agent 完成 7 个集成测试类（Security/Bootstrap、Templates/Emails、Contacts/Companies、Campaigns、Rules/FollowUp、Export/Demo、Widgets/Dashboard/Profile），`mvn test` 68 测试 0 失败；测试库 `outreach_os_junit` 与主库隔离。提交 `980f12e`。
- 2026-12-20 T7：`docs/build_report.py`（+ `report_part1..5.py`、`report_style.py`、`report_figures.py`、`report_data.py`）从实测数据生成 Word 报告：封面、目录域、摘要、12 章、两套截图章（13.1 真实业务版 33 张 / 13.2 演示数据版 32 张，移动端长图裁首屏）、附录 A–E、参考文献；`docx_to_pdf.ps1` 经 Word COM 更新域并导出 PDF 逐页抽检。首版发现并修复：正文/表格中的字面反引号（`_rich` 改为行内代码 run）、表格窄列被首行缩进截断（Normal 样式的 `firstLineChars=200` 覆盖了 `firstLine=0`，`_indent` 显式清零）、含长标识符的段落改左对齐。最终 101 页 / 25 表 / 75 图 / 8.79 MB，0 个反引号。
- 2026-12-20 T8/T9：`docs/build_deliverable.py` 生成交付目录 `241411040124_滕昌保_启程OutreachOS_轨道B\` 与同名 zip（396 文件，39.37 MB，不含 node_modules/.next/target/.git/.idea/.env/密钥）；`docs/verify_deliverable.py` **51/51 PASS**（结构、zip 根名、无禁用目录、zip 文本无密钥值、截图 32/33 有效 PNG、运行日志 4 份、报告六部分/图表题注/关键数字、原仓库未改动），结果写入 `docs/verification/deliverable-check.json`。
- 2026-12-20 T7-前置：`docs/gen_sql.py` 从已初始化库回读生成 `docs/sql/01_schema.sql`、`02_init_data.sql`；在 `outreach_os_sqltest` 干净导入并启动后端验证通过（行哈希与种子库一致，api_token 占位符首启自动替换为 43 位随机值）；结果写入 `docs/verification/sql-import-check.json`、`environment.json`、`real-dataset.json`。

## 5. 已知差异与如实说明（写入报告第 11 章）

1. 本地单用户工具，无登录页；写请求由每机随机 `api_token`（`X-Api-Token`）+ Origin 校验保护，`GET /api/bootstrap` 仅同源/无 Origin 可读。
2. 密钥加密由 Fernet 改为 AES-GCM，旧密文不迁移。
3. 状态值统一小写（原列表接口大写为契约不一致，Java 版修正）。
4. `GET /api/templates` 默认仅返回 `initial` 模板；`template_type=all` 列出全部。
5. 演示数据模式（`/api/dev/seed-demo`、`/api/dev/demo-data`）与 dry-run 活动均保留。
6. Git 远程公开仓库 `https://github.com/ATCBK/outreach-os-java` 已创建并推送（master 分支，公开）；报告封面与提交说明使用该地址。
7. JUnit 覆盖以规则/契约/状态机为主；真实 SMTP 外发、真实 AI 长时调用、worker 长时窗口未纳入自动化测试（已用 API 冒烟与真实运行单独验证，见运行记录）。

## 6. 验证结果（可复算）

| 验证项 | 方法 | 结果 |
|---|---|---|
| 后端编译/打包 | `mvn -DskipTests package` | 通过，`target/outreach-os-backend-1.0.0.jar` |
| JUnit 集成测试 | `mvn test`（`outreach_os_junit`） | 7 类 68 测试，0 失败 0 错误 |
| 前端类型检查 | `npm run typecheck` | 通过 |
| 端到端验收 | `node scripts/e2e.mjs`（演示库） | 19/19 步骤 PASS，32 张截图，零控制台/网络错误 |
| 真实业务版截图 | `node scripts/shoot-real.mjs`（真实库） | 14/14 步骤 PASS，33 张截图 |
| SQL 干净导入 | 空库导入 01+02 后启动 | 6 表种子行数与哈希一致，接口正常 |
| 真实 SMTP | `POST /api/settings/email/test` | `{"ok":true,"message":"SMTP 登录成功"}` |
| 真实 AI | 生成/润色/公司评估（minimax-m3） | `ai_enhanced=true`、`ai_used=true`；无 Key 时规则降级 |
| 原项目未改动 | `git status`（`ai-job-outreach`） | 仅原有未提交改动与原有未跟踪目录 |
| 交付包 | `build_deliverable.py` + `verify_deliverable.py` | 396 文件 / 39.37 MB；51/51 项检查 PASS |
