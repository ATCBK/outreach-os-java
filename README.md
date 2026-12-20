# 启程 Outreach OS（Java Spring Boot 版）

> 智能求职外联系统 —— 把「找实习/求职」从海投变成有节奏、可复盘的外联流程：
> 简历解析 → 联系人与公司线索 → AI 策略推荐与邮件生成 → 跟进追踪 → A/B 发信活动 → 自动化规则 → 数据导出。
>
> 本仓库是 **Java 后端复刻版**：前端（Next.js）沿用既有产品界面与交互；后端由 FastAPI + SQLite 重写为
> **Spring Boot 3.2.5 + Spring MVC + MyBatis + MySQL**，接口契约与业务功能保持一致。

- 课程：《智能系统开发》期末大作业 · **轨道 B（AI 辅助开发）**
- 作者：滕昌保 · 241411040124 · 信阳学院 人工智能专业 2028 届
- Git 仓库：`https://github.com/ATCBK/outreach-os-java`（本地分阶段提交；公开仓库地址以交付时实际推送为准）

## 功能一览

| 模块 | 能力 |
|---|---|
| 工作台 | 9 个可配置 Widget（求职脉搏 / 策略分布 / 本周节奏 / 快捷操作 / 待跟进 / 最近邮件 / 最近联系人 / 简历库 / 便签），编辑模式、拖拽排序、深色模式、移动端适配 |
| 简历库 | 上传 PDF，PDFBox 提取姓名/邮箱/电话/技能/摘要，可重新解析、编辑、删除；作为写信素材 |
| 联系人 | 招聘方 / 用人经理 / 内推人脉 / 其他分类；搜索、分页、去重检测与合并、CSV/TSV/JSON/XLSX 导入、导出 |
| 公司库 | 228 家 AI 公司种子线索；筛选（城市/优先级/有邮箱）、导入、批量 AI 匹配评估、一键发起信活动 |
| 写邮件 | A–F 六种策略模板渲染（`{{var}}` 替换，C/D/E 类个性化变量强校验）；AI 策略推荐、AI 润色、自然度检查；无 AI Key 时规则降级 |
| 邮件记录 | 状态机（草稿→已生成→排队→发送中→已发送→已投递/未投递→已回复/面试邀约/被拒/退信），列表/详情/编辑/删除，人工标记已发送与已跟进 |
| 跟进 | 已发送满 N 天未回复进入待跟进；跟进邮件模板、标记已跟进；后台每 60 秒扫描自动跟进 |
| 发信活动 | 创建活动（公司 × 模板、轮询/随机 A/B、每日上限、发送间隔、发送时段、定时开始、dry-run 模拟）；后台 worker 3 秒轮询、全局一次一封；A/B 两比例 z 检验显著性 |
| 自动化规则 | `follow_up` / `send_window` / `daily_limit` / `significance`，作用域 global 或 campaign |
| 设置 | 个人档案与签名；SMTP 配置、测试连接、测试邮件；AI 配置；演示数据载入/清除；数据导出 |
| 安全 | `X-Api-Token` 写保护 + Origin 校验；SMTP 授权码 / AI Key 以 AES-GCM 加密存库 |

> 说明：本工具为**本地单用户**应用，不设登录页。写请求由每台机器首次启动时随机生成的 `api_token`（经 `GET /api/bootstrap` 同源下发，请求头 `X-Api-Token`）和 Origin 校验保护。

## 技术栈

| 层 | 技术 |
|---|---|
| 后端 | Java 17 目标（JDK 24 构建运行）、Spring Boot 3.2.5、Spring MVC、MyBatis 3（XML Mapper）、MySQL 8+/9、Jakarta Validation、Spring Mail、Apache PDFBox 3.0.3、Apache POI 5.2.5、commons-csv 1.11.0、Lombok |
| 前端 | Next.js 16.3.3（App Router）、React 19、TypeScript 5、Tailwind CSS v4、Recharts、Remixicon、Puppeteer（e2e/截图） |
| 测试 | JUnit 5 + Spring Boot Test（7 个集成测试类，68 个测试） |

## 目录结构

```
outreach-os-java/
├── backend/                         # Spring Boot 后端
│   ├── pom.xml
│   └── src/main/
│       ├── java/com/outreach/
│       │   ├── common/              # ApiException / GlobalExceptionHandler / JsonUtil / PyTime / Helpers / SecretCrypto / Resp
│       │   ├── config/              # OutreachProperties / WebConfig(CORS) / JacksonConfig / SchemaInitializer / StartupSeeder
│       │   ├── security/            # GuardFilter（Origin + X-Api-Token）
│       │   ├── entity/              # 10 个实体
│       │   ├── mapper/              # 10 个 MyBatis Mapper 接口
│       │   ├── service/             # 24 个业务 Service（邮件生成、活动、worker、跟进、规则、AI、导入导出、PDF 解析等）
│       │   └── web/                 # 15 个 Controller（84 个路由：82 个 /api/* + / + /health）
│       └── resources/
│           ├── application.yml
│           ├── db/schema.sql        # 10 张表 DDL（与交付 SQL 一致）
│           ├── mapper/*.xml         # 10 个 MyBatis XML
│           └── companies_seed.json / widget_catalog.json / seed_templates.json
│   └── src/test/                    # JUnit 集成测试（outreach_os_junit 库）
├── frontend/                        # Next.js 前端（复制自既有产品，仅改 .env.local / e2e SHOTS_DIR / 新增 shoot-real.mjs）
│   ├── app/                         # 9 个路由页面
│   ├── components/                  # ui / layout / workspace / emails / contacts / companies / campaigns / templates / tracking / settings / resumes
│   ├── lib/                         # api.ts（统一请求出口）/ types.ts / format.ts / use-async.ts
│   └── scripts/                     # e2e.mjs（验收 + 演示版截图）/ shoot-real.mjs（真实业务版截图）/ browser.mjs
├── scripts/                         # start-backend / start-frontend（.bat / .sh）
└── docs/
    ├── sql/                         # 01_schema.sql / 02_init_data.sql
    ├── shots/demo-version/          # 演示数据版截图 32 张
    ├── shots/real-version/          # 真实业务版截图 33 张
    ├── real-data/                   # 真实业务数据集（简历 PDF、6 家公司、4 位联系人）与填充脚本
    ├── verification/                # 环境版本、SQL 导入验证、真实库数据快照
    ├── gen_sql.py                   # 从种子库回读生成 02_init_data.sql
    └── 报告_启程OutreachOS_智能求职外联系统_结课项目.docx   # 课程项目报告
```

## 快速开始

### 1. 环境要求

| 软件 | 版本（本项目实测） |
|---|---|
| JDK | 24（`pom.xml` 编译目标 17，JDK 17+ 均可） |
| Maven | 3.9.9 |
| Node.js | 24.13.0（npm 11.6.2） |
| MySQL | 9.0.1（MySQL 8.0+ 均可） |

### 2. 初始化数据库

```bash
mysql -u root -p -e "CREATE DATABASE outreach_os DEFAULT CHARSET utf8mb4 COLLATE utf8mb4_unicode_ci;"
mysql -u root -p outreach_os < docs/sql/01_schema.sql
mysql -u root -p outreach_os < docs/sql/02_init_data.sql
```

`02_init_data.sql` 包含：个人档案、A–F 模板 + 自动跟进模板、9 个默认 Widget、4 条默认规则、3 条设置占位（**不含任何密钥**，`api_token` 为占位符，首次启动自动替换为随机值）、228 家公司种子。

> 也可以只创建空库并直接启动后端：`SchemaInitializer` 会自动建表，`StartupSeeder` 会自动补齐全部种子数据。

### 3. 配置（`backend/src/main/resources/application.yml` 或环境变量）

| 变量 | 默认值 | 说明 |
|---|---|---|
| `DB_URL` | `jdbc:mysql://127.0.0.1:3307/outreach_os?...` | 改成你的 MySQL 地址，例如 `jdbc:mysql://127.0.0.1:3306/outreach_os?useUnicode=true&characterEncoding=utf8&serverTimezone=Asia/Shanghai&useSSL=false&allowPublicKeyRetrieval=true` |
| `DB_USER` / `DB_PASSWORD` | `outreach` / `outreach_dev_2026` | 数据库账号 |
| `PORT` | `8001` | 后端端口（只监听 127.0.0.1） |
| `OUTREACH_START_WORKER` | `true` | 是否启动后台发信/跟进 worker |
| `APP_SECRET_KEY` | 空（使用 `backend/data/.secret_key`） | 密钥加密主密钥（AES-GCM） |
| `SMTP_SENDER` / `SMTP_PASSWORD` / `SMTP_HOST` / `SMTP_PORT` / `SMTP_SECURITY` / `SMTP_FROM_NAME` | 空 / `smtp.qq.com` / `465` / `ssl` | SMTP 初始值（也可在设置页填写并加密入库） |
| `AI_API_KEY` / `AI_BASE_URL` / `AI_MODEL` | 空 | OpenAI 兼容接口初始值（也可在设置页填写；未配置时自动走规则降级） |
| `CANDIDATE_EMAIL` / `CANDIDATE_PHONE` | 空 | 首次启动时若档案为空则填入 |

也可以在 `backend/.env` 中以 `KEY=VALUE` 形式配置（已被 `.gitignore` 忽略，不会提交）。

### 4. 启动

```bash
# 后端
cd backend
mvn -DskipTests package
java -jar target/outreach-os-backend-1.0.0.jar --server.port=8001

# 前端（另开一个终端）
cd frontend
npm install
NEXT_PUBLIC_API_URL=http://127.0.0.1:8001 npx next dev -p 3000
```

或直接使用脚本：`scripts/start-backend.bat` / `scripts/start-frontend.bat`（Windows），或 `.sh`（macOS / Linux / Git Bash）。

打开 <http://127.0.0.1:3000>。首次启动会自动建表/补种子/生成 API Token，无需手动操作。
若 3000 端口被占用，可用 `-p 3001`（CORS 已允许 3000/3001）。

### 5. 演示数据

- 界面：设置 → AI 与数据 → 载入演示数据 / 清除演示数据。
- 接口：`POST /api/dev/seed-demo`、`DELETE /api/dev/demo-data`。
- 演示数据以 `is_demo=1` 标记，可一键清除；界面列表默认包含演示数据（`include_demo` 默认 `true`）。
- 真实发信默认在活动里以 **dry-run** 方式运行（只生成记录不实际发送）；关闭 dry-run 才会通过 SMTP 真实发送。

## 测试与验收

```bash
# 后端集成测试（需要一个空的 outreach_os_junit 库；配置见 src/test/resources/application-test.yml）
cd backend && mvn test

# 前端类型检查
cd frontend && npm run typecheck

# 端到端验收（需后端 8001 + 前端 3001 运行中；演示库）
cd frontend && BASE_URL=http://127.0.0.1:3001 API_URL=http://127.0.0.1:8001 node scripts/e2e.mjs

# 真实业务版截图（只读，不写业务数据）
cd frontend && BASE_URL=http://127.0.0.1:3001 API_URL=http://127.0.0.1:8001 SHOTS_DIR=../docs/shots/real-version node scripts/shoot-real.mjs
```

实测结果：JUnit 7 类 68 测试全部通过；e2e 19/19 步骤通过（零控制台/网络错误）；真实业务版截图 14/14 步骤通过。

## 与 FastAPI 原版的契约说明

1. **状态值统一小写**：原后端列表接口返回大写枚举名而前端按小写比较；Java 版所有接口统一返回小写（入参兼容大小写）。
2. **`GET /api/templates`** 省略 `template_type` 时默认返回 `initial` 模板（A–F）；`template_type=all` 列出全部（含跟进模板）。
3. **`include_demo`** 在列表/导出接口默认 `true`；统计类查询包含演示数据行。
4. **密钥加密**：Fernet → AES-GCM（`enc:v1:` 前缀），旧密文不迁移；首次启动按环境变量/设置页重新写入。
5. **路由总数**：84 个（82 个 `/api/*` + `/` + `/health`），与原 FastAPI 版 84 个路由一一对应。
6. 其余路径、字段名、错误体 `{"detail": "..."}`、分页结构、HTTP 状态码均保持一致。

## 许可

课程作业项目，仅供学习交流。
