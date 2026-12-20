# 启程 Outreach OS · Java 复刻版 — 执行计划与进度记录

> 本文件由项目负责人持续维护。每完成一个阶段更新「进度记录」并留下 Git 提交。
> 原项目 `D:\Project_building\ai-job-outreach` 只读，不做任何修改。

## 0. 约束与依据

| 文件 | 作用 |
|---|---|
| `D:\Project_building\JavaClass\智能系统开发_期末大作业要求(2).docx` | 课程大作业硬性要求与评分标准 |
| `D:\Project_building\NetClass\241411040124_滕昌保_NetClass` | 上次提交包的目录结构与 Word 报告排版参考（内容需全部适配本项目） |
| `D:\Project_building\ai-job-outreach` | 对照产品（FastAPI + SQLite + Next.js），接口契约与业务逻辑来源 |

硬性要求：后端 Spring Boot + Spring MVC + MyBatis + MySQL；分层 Controller / Service / Mapper / Entity；交付源码包 + 建表/初始化 SQL + 精排 Word 代码说明文档（六部分）+ 两套自动截图（演示数据版 / 真实业务版）+ 分阶段 Git 记录；如实申报轨道 B（AI 辅助）；打包命名 `241411040124_滕昌保_启程OutreachOS_轨道B.zip`。

## 1. 环境

- JDK 24：`D:\Programming_Software\JDK24\JDK 24`（编译目标 Java 17）
- Maven 3.9.9：`D:\Programming_Software\Maven\apache-maven-3.9.9`
- 独立 MySQL 9.0.1 实例（不触碰本机 3306）：端口 **3307**，数据目录 `D:\Project_building\JavaClass\mysql_data`，库 `outreach_os`，账号 `outreach / outreach_dev_2026`
- Node v24.13.0；Python 3.12（python-docx 1.1.2、Playwright、PIL）；Puppeteer 在 frontend/node_modules
- 后端端口 8001，前端端口 3000（被占用则 3001）

## 2. 架构决策

- Spring Boot 3.2.5 + MyBatis Spring Boot Starter 3.0.3（XML Mapper）+ MySQL Connector/J + Jakarta Validation + PDFBox + Apache POI + commons-csv + Lombok
- 表结构与原项目 10 张业务表一一对应（profile / widgets / app_settings / resumes / companies / contacts / email_templates / campaigns / email_records / automation_rules），枚举存小写，时间为本地时间 DATETIME
- 契约对齐：错误体 `{"detail": "..."}`；分页 `{items,total,page,page_size,total_pages,has_next,has_prev}`；`GET /api/bootstrap` 下发 `api_token`；写请求校验 `X-Api-Token` + Origin
- 状态值：**统一输出小写**（原后端列表接口输出大写枚举名、前端按小写比较，Java 版修正为该契约不一致）
- 后台发信 worker：`@Scheduled` 单线程，3 秒轮询，全局一次一封，按间隔等待；每 60 秒扫描自动跟进；启动恢复残留 sending → queued
- 密钥加密：AES-GCM（JCE）+ `data/.secret_key` 或 `APP_SECRET_KEY`（不迁移旧 Fernet 密文）
- 前端：从原项目整目录复制，仅改 `frontend/.env.local` 的 API 地址

## 3. 工作分解

| # | 任务 | 状态 |
|---|---|---|
| T0 | 新建独立仓库、Git 基线、独立 MySQL 3307 实例、PLAN.md | 完成 |
| T1 | 后端骨架：pom、application.yml、schema.sql、公共层、实体、Mapper、安全过滤器 | 进行中 |
| T2 | 核心业务接口迁移（14 个模块 / 80 接口） | 待办 |
| T3 | 后台 worker、自动跟进、规则引擎、发信 | 待办 |
| T4 | JUnit 测试 + 接口契约冒烟 | 待办 |
| T5 | 前端复制与联调、e2e 验收 | 待办 |
| T6 | 两套自动截图（演示数据版 / 真实业务版） | 待办 |
| T7 | Word 项目报告（六部分，python-docx 生成，回读校验） | 待办 |
| T8 | 交付打包（源码 / SQL / 文档 / 截图 / 运行记录 / zip） | 待办 |
| T9 | 独立核验与最终报告 | 待办 |

## 4. 进度记录

- 2026-12-20 立项：阅读课程要求与参考提交包；建立 `D:\Project_building\JavaClass\outreach-os-java` 独立 Git 仓库；初始化独立 MySQL 3307 实例与 `outreach_os` 数据库。
- 2026-12-20 T1：完成 pom.xml、application.yml、schema.sql、10 个 Entity、10 个 Mapper 接口与 XML、JsonUtil/PyTime/Helpers/SecretCrypto/Resp、GuardFilter（Origin + API Token）、GlobalExceptionHandler、AutomationRulesService、AppSettingsService、ApiTokenService、EmailGeneratorService、EmailStatusService、WidgetCatalogService、SeedingService；`mvn compile` 通过。
