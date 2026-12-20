# 端到端验收记录（e2e）

- 工具：Puppeteer 25（真实 Chrome，无头模式）+ 真实运行的前后端
- 脚本：`frontend/scripts/e2e.mjs`（验收 + 演示数据版截图）
- 环境：后端 `http://127.0.0.1:8001`（Spring Boot 3.2.5，库 `outreach_os_demo`，`OUTREACH_START_WORKER=false`），前端 `http://127.0.0.1:3001`（Next.js 16.3.3 dev）
- 运行日期：2026-12-20
- 结果：**19/19 步骤通过**，32 张截图输出到 `docs/shots/demo-version/`，控制台与网络错误检查 0 条

## 步骤清单（与脚本中的 step 名称一致）

1. API 契约：widgets / catalog / templates / snapshot
2. API 规则：C 类缺少个性化变量时拒绝生成（422）
3. V4 公司库 / 发信配置 / SMTP / A-B 模板检查
4. 工作台加载与 Widget 渲染
5. 工作台编辑模式与添加 DIY 模块
6. 简历库页面
7. 联系人页面与新增联系人
8. 公司库页面
9. API 回归：重复标记发送与模板实时回复率
10. 邮件生成主流程
11. C 类策略必填个性化字段
12. 模板库页面
13. 跟进追踪页面与跟进邮件
14. 设置中心四个标签页
15. 深色模式
16. 移动端工作台与抽屉导航（390×844）
17. 移动端横向溢出检查
18. 发信活动 dry-run 与 A/B 统计
19. 控制台与网络错误检查

## 截图清单（演示数据版，32 张）

| 序号 | 文件 | 说明 |
|---|---|---|
| 01 | desktop-01-workspace.png | 工作台（求职脉搏 / 策略分布 / 本周节奏 / 快捷操作 / 待跟进 / 最近邮件 / 最近联系人 / 简历库 / 便签） |
| 02 | desktop-02-workspace-edit.png | 工作台编辑模式 |
| 03 | desktop-03-add-widget.png | 添加 DIY 模块对话框 |
| 04 | desktop-04-resumes.png | 简历库 |
| 05 | desktop-05-contacts.png | 联系人列表（演示数据） |
| 06 | desktop-06-contact-form.png | 新增联系人表单 |
| 07 | desktop-07-contacts-saved.png | 新增联系人后的列表 |
| 08 | desktop-08-email-compose.png | 写邮件：选择收件人与策略 |
| 09 | desktop-09-email-generated.png | 生成邮件后的主题/正文与预览 |
| 10 | desktop-10-templates.png | 模板库（A–F 六种策略） |
| 11 | desktop-11-template-edit.png | 编辑模板对话框 |
| 12 | desktop-12-tracking.png | 跟进追踪列表与统计 |
| 13 | desktop-13-settings-profile.png | 设置：个人档案 |
| 14 | desktop-14-settings-modules.png | 设置：模块管理 |
| 15 | desktop-15-settings-ai-data.png | 设置：AI 与数据 |
| 16 | desktop-16-workspace-dark.png | 工作台深色模式 |
| 17 | desktop-17-strategy-fields.png | C 类策略个性化字段 |
| 18 | desktop-18-follow-up.png | 写跟进邮件对话框 |
| 19 | desktop-19-template-create.png | 新建模板对话框 |
| 20 | desktop-20-companies.png | 公司库（228 家种子线索） |
| 21 | desktop-21-campaigns.png | 发信活动列表 |
| 22 | desktop-22-campaign-detail.png | 活动详情与 A/B 变体表 |
| 23 | desktop-23-settings-email.png | 设置：发信配置（SMTP / AI） |
| 24 | desktop-24-campaign-create.png | 新建发信活动对话框 |
| 25 | desktop-25-campaign-preview.png | 活动记录邮件内容预览 |
| 26 | mobile-01-workspace.png | 移动端工作台（390×844） |
| 27 | mobile-02-nav-drawer.png | 移动端抽屉导航 |
| 28 | mobile-03-emails.png | 移动端写邮件 |
| 29 | mobile-04-email-records.png | 移动端邮件记录 |
| 30 | mobile-05-settings.png | 移动端设置 |
| 31 | mobile-06-companies.png | 移动端公司库 |
| 32 | mobile-07-campaign-detail.png | 移动端活动详情 |

> 截图由脚本在真实浏览器中实时截取（`page.screenshot`，桌面 1440×900、移动端 390×844 @2x），未做任何拼接或修图。
