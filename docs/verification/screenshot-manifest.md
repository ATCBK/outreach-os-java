# 真实业务版截图与数据集说明

- 工具：Puppeteer 25（真实 Chrome，无头模式）+ 真实运行的前后端
- 脚本：`frontend/scripts/shoot-real.mjs`（只读：不创建、不修改、不删除任何业务记录）
- 环境：后端 `http://127.0.0.1:8001`（Spring Boot 3.2.5，库 `outreach_os_real`，`OUTREACH_START_WORKER=false`），前端 `http://127.0.0.1:3001`
- 运行日期：2026-12-20
- 结果：**14/14 步骤通过**，33 张截图输出到 `docs/shots/real-version/`，控制台与网络错误 0 条

## 真实业务数据来源（`docs/real-data/`）

`populate_real.py` 只调用后端公开 API 写入，未直接改库：

| 数据 | 内容 | 来源 / 处理 |
|---|---|---|
| 简历 1 份 | `滕昌保-简历.pdf`（415,697 字节） | 真实个人简历 PDF，经 `POST /api/resumes` 上传，PDFBox 解析出邮箱、电话、10 项技能关键词（姓名首行因 PDF 文本层布局未命中启发式规则，与原 FastAPI 版行为一致：原库同样 `full_name=NULL`） |
| 联系人 6 位 | 张敏（商汤科技 招聘负责人）、李航（智谱AI CTO）、王雪（月之暗面 高级工程师）、陈立（阶跃星辰 创始人 & CEO）；另 2 位为发信活动按公司邮箱自动生成的「智谱AI 招聘团队」「商汤科技 招聘团队」 | 4 位来自 `contacts.json`（`POST /api/contacts/import`），2 位由活动 `prepare` 生成 |
| 邮件记录 6 封 | 策略 A × 2（张敏、智谱AI 招聘团队）、策略 B × 3（李航、陈立、商汤科技 招聘团队）、策略 C × 1（王雪） | 模板生成 + 真实 AI 润色（`POST /api/emails/generate`，`use_ai_enhancement=true`，模型 `minimax-m3`，`ai_enhanced=true`） |
| 状态分布 | 草稿 1、已生成 2、已发送 1（张敏，另回填 `sent_at=2026-11-12` 以展示「待跟进」）、已回复 1（王雪）、面试邀约 1（陈立） | 通过 `mark-sent` / `PATCH delivery` / `PATCH reply` 人工勾选接口推进 |
| 公司评估 4 家 | 商汤科技、智谱AI、月之暗面(Moonshot/Kimi)、阶跃星辰 | `POST /api/companies/{id}/analyze`，真实 AI 调用（`ai_used=true`，匹配度「高」） |
| 发信活动 1 个 | 「AI Agent 实习 · 首轮触达（dry-run）」：智谱AI + 商汤科技 × A/B 模板，轮询均衡，每日 5 封、间隔 45 秒，dry-run | `POST /api/campaigns` → `prepare` → `start`，2 条记录均为「已生成」 |
| 公司线索 | 228 家（含 4 家已评估的头部 AI 公司，其余为种子线索） | 应用首次启动种子 |
| 工作台便签 | 「本周计划」：本周目标投递 10 家 AI 公司… | `PUT /api/widgets/9` 更新 |

快照见 `docs/verification/real-dataset.json`。

## 截图清单（真实业务版，33 张）

| 序号 | 文件 | 说明 |
|---|---|---|
| 01 | desktop-01-workspace.png | 工作台（真实数据：6 联系人 / 3 已发送 / 67% 回复率 / 1 待跟进 / 4 覆盖公司；本周计划便签） |
| 02 | desktop-02-workspace-edit.png | 工作台编辑模式 |
| 03 | desktop-03-add-widget.png | 添加模块对话框 |
| 04 | desktop-04-resumes.png | 简历库（真实简历 PDF 已解析） |
| 05 | desktop-05-contacts.png | 联系人（真实公司联系人与分类） |
| 06 | desktop-06-contact-form.png | 新增联系人表单 |
| 07 | desktop-07-companies.png | 公司库（228 家，已评估公司可见） |
| 08 | desktop-08-company-search.png | 公司搜索「智谱」 |
| 09 | desktop-09-company-analysis.png | 公司 AI 评估结果（智谱AI，匹配度 · 高，评估理由/重点关注/切入角度） |
| 10 | desktop-10-email-compose.png | 写邮件：选择真实联系人张敏与策略 A 模板 |
| 11 | desktop-11-email-outbox.png | 邮件记录（6 封真实记录及状态） |
| 12 | desktop-12-tracking.png | 跟进追踪（已发送 3 / 已回复 2 / 回复率 67% / 待跟进 1，张敏已等待 38 天） |
| 13 | desktop-13-follow-up.png | 写跟进邮件对话框（Re: 原主题 + 签名） |
| 14 | desktop-14-templates.png | 模板库 |
| 15 | desktop-15-template-edit.png | 编辑模板对话框 |
| 16 | desktop-16-template-create.png | 新建模板对话框 |
| 17 | desktop-17-settings-profile.png | 设置：个人档案 |
| 18 | desktop-18-settings-email.png | 设置：发信配置（SMTP 已配置、密钥不回显） |
| 19 | desktop-19-settings-rules.png | 设置：自动化规则（跟进 30 天 / 发送时段 09:00–18:00 / 每日 20 封 / α=0.05） |
| 20 | desktop-20-settings-modules.png | 设置：模块管理 |
| 21 | desktop-21-settings-ai-data.png | 设置：AI 与数据 |
| 22 | desktop-22-workspace-dark.png | 工作台深色模式 |
| 23 | desktop-23-campaigns.png | 发信活动列表 |
| 24 | desktop-24-campaign-create.png | 新建发信活动对话框 |
| 25 | desktop-25-campaign-detail.png | 活动详情（A/B 模板表现、发送记录） |
| 26 | desktop-26-campaign-preview.png | 活动记录邮件内容预览 |
| 27 | mobile-01-workspace.png | 移动端工作台（390×844） |
| 28 | mobile-02-nav-drawer.png | 移动端抽屉导航 |
| 29 | mobile-03-emails.png | 移动端写邮件 |
| 30 | mobile-04-email-records.png | 移动端邮件记录 |
| 31 | mobile-05-companies.png | 移动端公司库 |
| 32 | mobile-06-settings.png | 移动端设置 |
| 33 | mobile-07-campaign-detail.png | 移动端活动详情 |

> 截图由脚本在真实浏览器中实时截取，未做任何拼接或修图。
