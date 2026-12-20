-- 启程 Outreach OS — 02 基础初始化数据（MySQL 8.0+ / 9.0 实测）
-- 用法：先导入 01_schema.sql，再导入本文件；随后启动后端，应用会在首次启动时
--       补齐缺失的种子数据并生成随机 api_token。本文件中的行与后端 StartupSeeder
--       首次启动时写入的数据一致（从已初始化的 outreach_os_demo 库回读生成）。
-- 安全说明：不包含任何真实 SMTP 授权码 / AI Key；api_token 为占位符，首次启动自动替换。

SET NAMES utf8mb4;
START TRANSACTION;

-- 1) 个人档案（id=1，单用户）
INSERT INTO profile (id, full_name, headline, email, phone, school, major, graduation_year, github_url, portfolio_url, signature, created_at, updated_at) VALUES
  (1, '滕昌保', 'AI Agent 研发 · 2028届', '', '', '信阳学院', '人工智能', '2028', 'https://github.com/ATCBK', 'https://ycne39nyvm0t.feishu.cn/wiki/ZAGHw86PViMZFckDFBBcxzUDnae', '滕昌保
信阳学院 · 人工智能 · 2028届
GitHub：https://github.com/ATCBK
作品集：https://ycne39nyvm0t.feishu.cn/wiki/ZAGHw86PViMZFckDFBBcxzUDnae', '2026-12-20 15:41:20', '2026-12-20 15:41:20');

-- 2) 邮件模板：A–F 六种策略初始模板 + 自动跟进占位模板
INSERT INTO email_templates (id, name, description, strategy_type, template_type, subject_template, body_template, variables, usage_count, success_rate, is_active, created_at, updated_at) VALUES
  (1, 'A 标准版', '面向 HR、招聘负责人，快速说明身份、经历与诉求。', 'A', 'initial', 'AI Agent 研发实习咨询｜2028届', '您好！

我是{{ my_name }}，2028届人工智能专业学生，曾在科大讯飞参与智能体开发，也有企业级 AI Agent 平台核心研发经历，主要涉及 Agent 执行链路、工具调用、异常恢复及多智能体协同。

目前正在寻找 AI Agent / 大模型应用开发相关实习机会，了解到贵团队的业务方向后，想主动了解一下是否有相关研发需求。

附上个人简历和项目经历，如果我的背景与团队需求有一定匹配度，希望能有机会进一步交流。

感谢阅读！

{{ my_name }}
GitHub：{{ my_github }}', 'contact_company', 0, 0, '1', '2026-12-20 15:41:20', '2026-12-20 15:41:48'),
  (2, 'B 标准版', '面向 CTO、创始人、技术负责人，请对方指引正确的招聘入口。', 'B', 'initial', '关于 AI Agent 研发方向，想向您请教', '您好！

冒昧打扰，我是{{ my_name }}，2028届人工智能专业学生，曾在科大讯飞参与智能体开发，目前也有企业级 Agent 平台研发经历。

目前希望继续寻找 AI Agent / 大模型应用开发方向的实习机会，想向您请教一下，贵团队近期是否有相关研发需求？

如果这方面并非您负责，或者团队暂时没有合适机会，也希望您能指点一下，我应该关注哪些类型的团队，或者联系哪位同事会更合适。

感谢您的时间，也期待您的建议！

{{ my_name }}
GitHub：{{ my_github }}', 'contact_company', 0, 0, '1', '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  (3, 'C 标准版', '面向资深工程师、Agent 架构师，通过具体技术问题打开交流。', 'C', 'initial', '关于 Agent 工程实践，想向您请教', '您好！

我是{{ my_name }}，2028届人工智能专业学生，曾在科大讯飞参与智能体开发，也参与过企业级 Agent 平台研发，主要涉及 Agent 执行链路、Tool Calling、Failure Recovery 和 RAG 等方向。

我关注到您在{{ specific_article }}中分享的{{ specific_view }}，与我此前的工程实践有一些关联，想向您请教一下：{{ specific_question }}

目前我也在寻找 AI Agent 相关研发实习机会。如果您认为我的经历与团队方向有一定匹配度，也希望有机会进一步交流。

感谢您的时间！

{{ my_name }}
GitHub：{{ my_github }}', 'contact_company,specific_article,specific_view,specific_question', 0, 0, '1', '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  (4, 'D 标准版', '面向 AI 创业公司创始人/CTO，必须确有 Demo 时使用。', 'D', 'initial', '关于贵团队 Agent 产品的一点技术实践', '您好！

我是{{ my_name }}，2028届人工智能专业学生，曾在科大讯飞参与智能体开发，目前也有企业级 Agent 平台研发经历。

最近体验了贵团队的{{ product }}，对其中的{{ specific_scenario }}比较感兴趣。我基于公开信息独立做了一个小型技术 Demo，主要尝试解决{{ specific_problem }}，整理了实现方案和演示：{{ demo_link }}。

想请您帮忙看看这个方案是否有实际参考价值，也想了解贵团队近期是否有相关 AI Agent 研发实习机会。

感谢阅读！

{{ my_name }}
GitHub：{{ my_github }}', 'contact_company,product,specific_scenario,specific_problem,demo_link', 0, 0, '1', '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  (5, 'E 标准版', '面向有公开文章/演讲/开源项目的技术负责人，引用必须真实。', 'E', 'initial', '关于您分享的 Agent 技术实践，想交流一下', '您好！

我是{{ my_name }}，2028届人工智能专业学生，目前主要专注于 AI Agent 工程开发。

此前在科大讯飞参与智能体开发，也参与过企业级 Agent 平台的核心研发。看到您此前分享的{{ article }}，其中关于{{ specific_view }}的内容让我很感兴趣，也与我在{{ my_project }}中遇到的问题有所关联。

目前我正在寻找 AI Agent 相关实习机会，也希望有机会向您请教一些工程实践问题。如果团队有合适的机会，期待进一步交流；如果没有，也非常希望得到您的建议。

感谢您的时间！

{{ my_name }}
GitHub：{{ my_github }}', 'contact_company,article,specific_view,my_project', 0, 0, '1', '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  (6, 'F 标准版', '面向资深前辈、创业者、行业专家，坦诚寻求专业判断。', 'F', 'initial', '一名 AI Agent 开发者的请教与交流', '您好！

我是{{ my_name }}，目前就读于{{ my_school }}人工智能专业，2028届。

大学期间一直在做 AI Agent 相关项目和实践，曾在科大讯飞参与智能体开发，目前也有企业级 Agent 平台研发经历，参与过 Agent 执行链路、多工具调用及多智能体协同等工作。

目前正处于寻找下一阶段实习机会的阶段，希望能接触更成熟的 AI 研发团队。

想向您请教，以我目前的项目和实习经历，下一步最值得深入的技术方向是什么？如果贵团队有相关实习需求，也希望能有机会进一步交流。

如果您认为我目前还有需要补足的地方，也非常希望得到您的建议。

感谢您抽空阅读！

{{ my_name }}
GitHub：{{ my_github }}', 'contact_company', 0, 0, '1', '2026-12-20 15:41:20', '2026-12-20 15:41:45'),
  (7, '自动跟进模板', '占位模板：可在模板块中编辑正文，自动跟进会使用它。', NULL, 'follow_up', 'Re: {{contact_company}} 的 AI Agent 研发机会', '{{ contact_name }}您好，

上次发了一封关于 AI Agent 研发机会的邮件，不确定是否被淹没在收件箱里，所以再简短跟进一次。

我的核心方向：Agent 执行链路、工具调用可靠性、失败恢复与多智能体协同，简历已附在邮件里供参考。

如果目前不合适也没关系，只需回复一句即可，我不会再打扰。

祝好，
{{ my_name }}
{{ my_school }}
{{ my_github }}', '["contact_name", "contact_company", "my_name", "my_school", "my_github"]', 0, 0, '1', '2026-12-20 15:41:20', '2026-12-20 15:41:20');

-- 3) 工作台默认模块（9 个）
INSERT INTO widgets (id, widget_type, title, subtitle, config, position, span, visible, created_at, updated_at) VALUES
  (1, 'pulse', '求职脉搏', NULL, '{"show_reply_rate": "yes"}', 0, 12, 1, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  (2, 'strategy_mix', '策略分布', NULL, '{}', 1, 6, 1, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  (3, 'weekly_activity', '本周节奏', NULL, '{}', 2, 8, 1, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  (4, 'quick_actions', '快捷操作', NULL, '{}', 3, 4, 1, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  (5, 'followups', '待跟进', NULL, '{}', 4, 8, 1, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  (6, 'recent_emails', '最近邮件', NULL, '{"limit": 5}', 5, 8, 1, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  (7, 'recent_contacts', '最近联系人', NULL, '{"limit": 4}', 6, 4, 1, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  (8, 'resume_vault', '简历库', NULL, '{"limit": 4}', 7, 4, 1, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  (9, 'note', '便签', NULL, '{"content": ""}', 8, 8, 1, '2026-12-20 15:41:20', '2026-12-20 15:41:20');

-- 4) 自动化规则默认值（全局作用域）：跟进提醒 / 发送时段 / 每日上限 / A-B 显著性
INSERT INTO automation_rules (id, rule_type, scope, config, enabled, created_at, updated_at) VALUES
  (1, 'follow_up', 'global', '{"enabled": true, "count_mode": "natural", "delay_days": 30, "template_id": null, "max_follow_ups": 1}', 1, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  (2, 'send_window', 'global', '{"end": "18:00", "start": "09:00", "enabled": true, "weekdays_only": true}', 1, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  (3, 'daily_limit', 'global', '{"enabled": true, "daily_limit": 20}', 1, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  (4, 'significance', 'global', '{"alpha": 0.05}', 1, '2026-12-20 15:41:20', '2026-12-20 15:41:20');

-- 5) 应用设置占位（不含任何密钥；首次启动由环境变量 / 设置页写入并 AES-GCM 加密）
INSERT INTO app_settings (`key`, value, updated_at) VALUES
  ('smtp', '{"sender": "", "password": "", "host": "smtp.qq.com", "port": 465, "security": "ssl", "from_name": "", "daily_limit": 20, "interval_seconds": 45}', '2026-12-20 15:41:20'),
  ('ai', '{"api_key": "", "base_url": "", "model": ""}', '2026-12-20 15:41:20'),
  ('api_token', '__GENERATE_ON_FIRST_START__', '2026-12-20 15:41:20');

-- 6) 公司线索种子（228 家，来源：backend/src/main/resources/companies_seed.json）
INSERT INTO companies (name, website, email, city, description, funding_stage, company_size, priority, notes, source, is_demo, created_at, updated_at) VALUES
  ('Jina AI', 'jina.ai', 'jobs@jina.ai', '北京', '搜索AI', 'B轮', NULL, 1, '神经搜索', 'xlsx_final,tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('Versa', 'versa-ai.com', 'jobs@versa-ai.com', '北京', 'AIGC娱乐', 'A轮', NULL, 1, 'AI视频特效', 'xlsx_final,tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('一览群智', 'yilangroupai.com', 'contact@yilangroupai.com', '北京', '工业AI', 'A轮', NULL, 1, '工业质检', 'xlsx_final,tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('主线科技', 'trunk.tech', 'hr@trunk.tech', '北京', '物流自动驾驶', 'B轮', NULL, 1, '港口自动驾驶', 'xlsx_final,tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('云天励飞', 'intellifusion.com', 'graduates@intellif.com', '深圳', 'AI芯片视觉', 'C轮', NULL, 1, 'AI+芯片', 'xlsx_final,xlsx_target,tsv,tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('云知声', 'unisound.com', 'campus@unisound.com', '北京', '语音AI', 'B轮', NULL, 1, 'IoT语音交互', 'xlsx_final,xlsx_target,tsv,tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('云问科技', 'xiaoi.com', 'hr@xiaoi.com', '上海', '智能客服', 'B+轮', NULL, 1, '企业服务', 'xlsx_final,xlsx_target,tsv,tsv,tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('原语科技', 'yuanyu.ai', 'hr@yuanyu.ai', '上海', 'AI对话平台', '天使轮', NULL, 1, 'Chatbot', 'xlsx_final,tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('司羿智能', 'seer-robotics.com', 'hr@seer-robotics.com', '深圳', '移动机器人', 'B轮', NULL, 1, '工业AGV', 'xlsx_final,tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('图灵智算', 'turingai.cn', 'jobs@turingai.cn', '上海', 'AI算力平台', '天使轮', NULL, 1, '算力租赁', 'xlsx_final,tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('图灵智能', 'tuling123.com', 'hr@tuling123.com', '北京', '对话AI', 'B轮', NULL, 1, '聊天机器人', 'xlsx_final,tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('大象机器人', 'elephantrobotics.com', 'hr@elephantrobotics.com', '深圳', '协作机器人', 'A轮', NULL, 1, '开源机器人', 'xlsx_final,tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('宽邦科技', 'kuanbon.com', 'hr@kuanbon.com', '上海', 'AI数据平台', 'A轮', NULL, 1, '数据智能', 'xlsx_final,tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('幂律智能', 'modulus.ai', 'contact@modulus.ai', '北京', '法律AI', 'Pre-A', NULL, 1, '法律文书智能生成', 'xlsx_final,xlsx_target,tsv,tsv,tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('弘玑科技', 'cyclone-robotics.com', 'hr@cyclone-robotics.com', '上海', 'RPA+AI', 'B轮', NULL, 1, 'RPA头部', 'xlsx_final,tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('影谱科技', 'moviebook.cn', 'hr@moviebook.cn', '深圳', '视频AI', 'B轮', NULL, 1, '视频生成', 'xlsx_final,tsv,tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('思谋科技', 'smartmore.com', 'hr@smartmore.com', '深圳', '工业AI视觉', 'B轮', NULL, 1, '佳能投资', 'xlsx_final,xlsx_target,tsv,tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('悠桦林', 'uhouzz.com', 'hr@uhouzz.com', '深圳', 'AI设计', 'A轮', NULL, 1, '室内设计', 'xlsx_final,tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('慧川智能', 'wiseai.cn', 'hr@wiseai.cn', '深圳', '自动驾驶AI', 'A轮', NULL, 1, 'L4级自动驾驶', 'xlsx_final,tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('持续低熵', 'lowentropy.ai', 'jobs@lowentropy.ai', '北京', 'AI Agent平台', '天使轮', NULL, 1, 'Boss直聘活跃', 'xlsx_final,xlsx_target,tsv,tsv,tsv,tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('推文科技', 'tuiwen.cn', 'jobs@tuiwen.cn', '北京', '内容AI', 'A轮', NULL, 1, 'AI内容生成', 'xlsx_final,tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('擎朗智能', 'qinglangtech.com', 'hr@qinglangtech.com', '上海', '机器人AI', 'B轮', NULL, 1, '服务机器人', 'xlsx_final,tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('数坤科技', 'sukun-tech.com', 'hr@shukun-tech.com', '北京', '医疗AI', 'C轮', NULL, 1, '心血管AI诊断', 'xlsx_final,tsv,tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('文因互联', 'memect.cn', 'jobs@memect.com', '北京', '金融AI', 'B轮', NULL, 1, '金融NLP', 'xlsx_final,tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('无限光年', 'infinigence.com', 'hr@infinigence.com', '北京', 'Agent营销', 'A轮', NULL, 1, '营销AI Agent', 'xlsx_final,tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('普渡科技', 'pudutech.com', 'hr@pudutech.com', '深圳', '送餐机器人', 'B+轮', NULL, 1, '餐饮机器人', 'xlsx_final,tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('智臾科技', 'zhiyu.ai', 'contact@zhiyu.ai', '上海', '垂直行业AI', 'Pre-A', NULL, 1, '工业AI', 'xlsx_final,tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('智行者', 'idriverplus.com', 'hr@idriverplus.com', '北京', '低速自动驾驶', 'B+轮', NULL, 1, '园区物流', 'xlsx_final,tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('智言科技', 'zhiyan.ai', 'contact@zhiyan.ai', '上海', 'AI写作', 'Pre-A', NULL, 1, '内容生成', 'xlsx_final,tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('智象科技', 'zhixiangai.com', 'hr@zhixiangai.com', '上海', '教育AI', 'A轮', NULL, 1, 'K12教育', 'xlsx_final,tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('智齿科技', 'sobot.com', 'hr@sobot.com', '北京', '客服AI', 'B轮', NULL, 1, '智能客服SaaS', 'xlsx_final,xlsx_target,tsv,tsv,tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('森亿智能', 'synyi.com', 'hr@synyi.com', '上海', '医疗AI', 'B轮', NULL, 1, '医疗数据', 'xlsx_final,tsv,tsv,tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('汇医慧影', 'huiyihuiying.com', 'hr@huiyihuiying.com', '北京', '医疗AI', 'B+轮', NULL, 1, '影像AI诊断', 'xlsx_final,tsv,tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('海云数据', 'hiynn.com', 'hr@hiynn.com', '北京', '数据可视化AI', 'C轮', NULL, 1, '公安大数据', 'xlsx_final,tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('海天瑞声', 'datatang.com', 'hr@datatang.com', '北京', 'AI数据', '已上市但小', NULL, 1, 'AI训练数据', 'xlsx_final,tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('深度赋智', 'deepexi.com', 'hr@deepexi.com', '上海', '企业AI', 'A轮', NULL, 1, '数字化转型', 'xlsx_final,tsv,tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('深睿医疗', 'deepwise.com', 'hr@deepwise.com', '北京', '医疗AI', 'B+轮', NULL, 1, '医学影像AI', 'xlsx_final,tsv,tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('澜舟科技', 'langboat.com', 'hr@langboat.com', '上海', '认知智能NLP', 'B轮', NULL, 1, '创新工场投资', 'xlsx_final,xlsx_target,tsv,tsv,tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('灵动科技', 'ld-robot.com', 'hr@ld-robot.com', '深圳', '仓储机器人', 'B轮', NULL, 1, '物流AI', 'xlsx_final,tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('爱笔智能', 'aibee.com', 'hr@aibee.cn', '深圳', '线下零售AI', 'B轮', NULL, 1, '零售数字化', 'xlsx_final,tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('瑞莱智慧', 'rleai.com', 'hr@rleai.com', '上海', 'AI安全', 'B轮', NULL, 1, '清华系', 'xlsx_final,tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('生数科技', 'shengshu.ai', 'contact@shengshu.ai', '上海', '多模态AIGC', 'A轮', NULL, 1, '视频生成', 'xlsx_final,xlsx_target,tsv,tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('码极客', 'mojiker.com', 'hr@mojiker.com', '深圳', '低代码AI', 'Pre-A', NULL, 1, '开发者工具', 'xlsx_final,tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('码隆科技', 'malong.com', 'hr@malong.com', '上海', '商品识别AI', 'B轮', NULL, 1, '零售AI', 'xlsx_final,tsv,tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('研感科技', 'yantech.ai', 'contact@yantech.ai', '深圳', 'AI传感器', 'Pre-A', NULL, 1, '边缘AI', 'xlsx_final,xlsx_target,tsv,tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('禾多科技', 'holomatic.com', 'hr@holomatic.com', '北京', '自动驾驶AI', 'B+轮', NULL, 1, 'L4自动驾驶', 'xlsx_final,tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('竹间智能', 'emotibot.com', 'hr@emotibot.com', '上海', '情感AI对话', 'B轮', NULL, 1, '情感计算', 'xlsx_final,xlsx_target,tsv,tsv,tsv,tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('聆心智能', 'lingxinai.com', 'hr@lingxinai.com', '北京', '心理健康AI', '天使轮', NULL, 1, '心理咨询AI助手', 'xlsx_final,xlsx_target,tsv,tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('聆知科技', 'lingzhi.ai', 'contact@lingzhi.ai', '北京', '教育AI', 'Pre-A', NULL, 1, 'AI教育助手', 'xlsx_final,xlsx_target,tsv,tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('蓝胖子机器人', 'dorabot.com', 'hr@dorabot.com', '深圳', '物流机器人', 'B轮', NULL, 1, '物流分拣', 'xlsx_final,tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('蘑菇车联', 'mushroom.ai', 'hr@mushroom.ai', '北京', '车联网AI', 'C轮', NULL, 1, '自动驾驶', 'xlsx_final,tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('蜜度科技', 'miduhui.com', 'contact@miduhui.com', '上海', '营销AI', 'Pre-A', NULL, 1, 'AI营销', 'xlsx_final,tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('衔远科技', 'xyai.cn', 'hr@xyai.cn', '上海', 'AI决策平台', 'A轮', NULL, 1, '智能决策', 'xlsx_final,tsv,tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('要务数智', '待查', 'hr@jxxqtech.com', '杭州', 'AI获客Agent', 'Pre-A', NULL, 1, 'AlineGPT产品', 'xlsx_final,tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('言图科技', 'yantu.ai', 'contact@yantu.ai', '上海', 'AI视觉', 'Pre-A', NULL, 1, '视觉检测', 'xlsx_final,tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('识因智能', 'siyinai.com', 'hr@siyinai.com', '上海', '生物医药AI', 'A轮', NULL, 1, 'AI制药', 'xlsx_final,tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('轻舟智航', 'qcraft.ai', 'hr@qcraft.ai', '北京', '自动驾驶', 'B轮', NULL, 1, 'Robotaxi', 'xlsx_final,tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('达观数据', 'datagrand.com', 'hr@datagrand.com', '上海', 'NLP文本处理', 'C轮', NULL, 1, 'RPA+NLP', 'xlsx_final,xlsx_target,tsv,tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('追一科技', 'follow.ai', 'hr@follow.ai', '深圳', '对话AI客服', 'B+轮', NULL, 1, '腾讯系', 'xlsx_final,xlsx_target,tsv,tsv,tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('透彻影像', '12sigma.ai', 'hr@12sigma.ai', '北京', '医疗AI', 'B轮', NULL, 1, 'AI医学影像', 'xlsx_final,tsv,tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('零氪科技', 'linkdoc.com', 'hr@linkdoc.com', '北京', '医疗AI', 'C轮', NULL, 1, '肿瘤大数据', 'xlsx_final,tsv,tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('鹰瞳科技', 'airdoc.com', 'hr@airdoc.com', '北京', '医疗AI', '已上市但小', NULL, 1, '眼底AI诊断', 'xlsx_final,tsv,tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('黑帕云', 'hipacloud.com', 'hr@hipacloud.com', '上海', '无代码AI', 'A轮', NULL, 1, '低代码平台', 'xlsx_final,tsv,tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('Momenta算法', 'momenta.ai', 'hr@momenta.ai', '北京', '自动驾驶', 'C轮', NULL, 2, '高精地图+自动驾驶', 'xlsx_final,tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('Zilliz', 'zilliz.com', 'careers@zilliz.com', '上海', '向量数据库', 'B+轮', NULL, 2, 'Milvus开源项目', 'xlsx_final,xlsx_target,tsv,tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('中科创达AI', 'thundersoft.com', 'ai-hr@thundersoft.com', '北京', '嵌入式AI', '上市AI部门', NULL, 2, '边缘AI操作系统', 'xlsx_final,tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('作业帮AI Lab', 'zuoyebang.com', 'ai-hr@zuoyebang.com', '北京', '教育AI', '已成熟', NULL, 2, 'AI实验室', 'xlsx_final,tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('南京硅基智能', 'guiji.ai', 'guijixs@guiji.ai', '南京', '数字人AI', 'IPO筹备', NULL, 2, '港交所递表', 'xlsx_final,tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('地平线小团队', 'horizon.ai', 'ai-campus@horizon.ai', '北京', '芯片AI', 'D轮但小团队', NULL, 2, 'AI芯片软件算法', 'xlsx_final,tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('奥比中光', 'orbbec.com', 'hr@orbbec.com', '深圳', '3D视觉AI', '上市筹备', NULL, 2, '3D传感', 'xlsx_final,tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('小马智行算法组', 'pony.ai', 'campus@pony.ai', '北京', '自动驾驶', 'C轮算法组', NULL, 2, '自动驾驶算法', 'xlsx_final,tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('明略科技', 'mininglamp.com', 'talent@mininglamp.com', '上海', '企业AI知识图谱', 'C轮', NULL, 2, '数据中台', 'xlsx_final,xlsx_target,tsv,tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('氪信科技', 'creditx.com', 'hr@creditx.com', '上海', '金融风控AI', 'B+轮', NULL, 2, '金融科技', 'xlsx_final,tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('深度求索', 'deepseek.com', 'ning.wang@deepseek.com', '杭州/深圳', '大模型', '成长期', NULL, 2, '已在原列表', 'xlsx_final,tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('猿辅导AI研究院', 'fenbi.com', 'ai-jobs@yuanfudao.com', '北京', '教育AI', '已成熟', NULL, 2, 'AI研究部门独立招聘', 'xlsx_final,tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('神策数据', 'sensorsdata.cn', 'hr@sensorsdata.cn', '北京', '数据分析AI', 'D轮', NULL, 2, '数据智能平台', 'xlsx_final,xlsx_target,tsv,tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('追觅科技AI部门', 'dreame.tech', 'ai-jobs@dreame.tech', '北京', '机器人AI', 'C轮', NULL, 2, '扫地机器人AI', 'xlsx_final,tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('DeepSeek', 'deepseek.com', 'ning.wang@deepseek.com', '深圳/杭州', 'AI大模型', '150+人', NULL, NULL, '2026年9月招150人', 'xlsx_target,tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('Dify', 'dify.ai', NULL, '北京', 'LLM应用平台', '开源', NULL, NULL, 'join.dify.ai申请', 'xlsx_target,tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('ElevTalk', '待查', NULL, '北京', '多语言AI平台', '天使轮', NULL, NULL, '北大校友创业', 'tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('FastGPT', 'fastgpt.in', NULL, '未知', 'AI开发工具', '开源', NULL, NULL, NULL, 'xlsx_target,tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('FoloToy喜梨科技', 'folotoy.com', NULL, '上海', 'AI智能玩具', 'Pre-A+', NULL, NULL, '已融资数千万元', 'tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('LiberAI', '待查', NULL, '未知', 'AI', '新锐创业', NULL, NULL, '00后创业顺为投', 'xlsx_target,tsv,tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('MiniMax', 'minimax.chat', NULL, '上海', 'AGI音视频生成', '独角兽', NULL, NULL, 'minimax.io/careers', 'xlsx_target,tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('PixVerse', 'pixverse.ai', NULL, '杭州', 'AI视频生成', 'A轮', NULL, NULL, '视频生成AI', 'tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('东大智能', 'dong-zhi.com', NULL, '南京', '智能化系统', '成长期', NULL, NULL, '东南大学背景', 'tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('东方财富AI', '待查', NULL, '上海', '金融AI', '已上市', NULL, NULL, NULL, 'xlsx_target,tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('乐言科技', '待查', NULL, '北京', 'AI客服', 'A轮', NULL, NULL, '智能客服', 'tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('九章云极', '待查', NULL, '北京', 'AI中台', 'A轮', NULL, NULL, 'AutoML', 'tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('云从科技', 'cloudwalk.com', NULL, '广州', '计算机视觉', '已上市', NULL, NULL, NULL, 'xlsx_target,tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('云学堂', '待查', NULL, '未知', '在线学习', '未知', NULL, NULL, NULL, 'xlsx_target,tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('云律', '待查', NULL, '北京', '法律AI', 'A轮', NULL, NULL, '智能合同', 'tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('云扩科技', '待查', NULL, '北京', 'RPA AI', 'B轮', NULL, NULL, 'RPA平台', 'tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('云栖科技', '待查', NULL, '杭州', 'AI', '未知', NULL, NULL, NULL, 'xlsx_target,tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('伊贝基科技', '待查', NULL, '成都', '机电控制AI', '高新技术', NULL, NULL, '国家高新企业', 'tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('优必选科技', 'ubtrobot.com', 'sales@ubtrobot.com', '深圳', '机器人AI', '数百人', NULL, NULL, NULL, 'xlsx_target,tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('体素科技', '待查', NULL, '北京', '医疗AI', 'A轮', NULL, NULL, '医学影像', 'tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('作业帮', 'zuoyebang.com', NULL, '北京', '在线教育AI', '1000+人', NULL, NULL, NULL, 'xlsx_target,tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('作业盒子', '待查', NULL, '北京', '教育AI', 'B轮', NULL, NULL, '学习工具', 'tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('依图科技', 'yitutech.com', NULL, '上海', '计算机视觉', '数百人', NULL, NULL, '业务调整中', 'xlsx_target,tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('元定义科技YuanASI', '待查', NULL, '深圳', 'AI Agent开发', '天使轮', NULL, NULL, '开源OMA框架', 'tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('光年之外', '待查', NULL, '北京', 'AI对话', 'A轮', NULL, NULL, '李开复关联', 'tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('八爪鱼', '待查', NULL, '深圳', '数据采集AI', 'B轮', NULL, NULL, '爬虫工具', 'tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('凌数科技', '待查', NULL, '杭州', 'AI', '未知', NULL, NULL, NULL, 'xlsx_target,tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('出门问问', 'mobvoi.com', 'bd@mobvoi.com', '北京', '语音交互', '独角兽', NULL, NULL, NULL, 'xlsx_target,tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('创新奇智', 'aicrown.com', NULL, '上海', '工业AI', '未知', NULL, NULL, NULL, 'xlsx_target,tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('北京元空智能', '待查', NULL, '北京', 'AI表格工具', '天使轮', NULL, NULL, 'ChatExcel开发商', 'tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('北京同创翱翔', '待查', NULL, '北京', '科技AI', '天使轮', NULL, NULL, 'Boss直聘在招', 'tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('北京文澜数据', '待查', NULL, '北京', '数据分析AI', '天使轮', NULL, NULL, 'ChatExcel关联', 'tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('北京智象未来', '待查', NULL, '北京', '多模态生成AI', 'A轮', NULL, NULL, '成立较早的AI企业', 'tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('北京装库创意', '待查', NULL, '北京', '创意科技AI', '天使轮', NULL, NULL, 'Boss直聘在招', 'tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('医渡云', 'yiducloud.com', NULL, '北京', '医疗AI', '已上市', NULL, NULL, '已上市', 'xlsx_target,tsv,tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('医百科技', '待查', NULL, '北京', '医疗AI', 'A轮', NULL, NULL, '医学知识图谱', 'tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('千寻智能', '待查', NULL, '上海/各地', '具身智能', 'C轮', NULL, NULL, '20亿融资', 'tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('华为AI', 'career.huawei.com', 'support@huawei.com', '深圳', '通信AI', '10000+人', NULL, NULL, NULL, 'xlsx_target,tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('同花顺AI', '待查', NULL, '杭州', '金融AI', '已上市', NULL, NULL, NULL, 'xlsx_target,tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('启强科技', '待查', NULL, '杭州', '互联网产品', '初创', NULL, NULL, 'Boss直聘招聘', 'tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('商汤科技', 'sensetime.com', 'business@sensetime.com', '上海/北京', '计算机视觉', '已上市', NULL, NULL, NULL, 'xlsx_target,tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('图玛深维', '待查', NULL, '北京', '医疗AI', 'A轮', NULL, NULL, '肺结节检测', 'tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('奇塑科技', '待查', NULL, '杭州', 'AI制造', '初创', NULL, NULL, 'Boss直聘招聘', 'tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('好未来', 'tal.com', NULL, '北京', '在线教育AI', '10000+人', NULL, NULL, NULL, 'xlsx_target,tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('妙健康', '待查', NULL, '北京', '健康AI', 'B轮', NULL, NULL, '健康管理', 'tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('妙小程', '待查', NULL, '上海', '教育AI', 'A轮', NULL, NULL, '少儿编程', 'tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('字节Coze', 'coze.com', NULL, '北京', 'AI Agent平台', '字节跳动', NULL, NULL, NULL, 'xlsx_target,tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('宇树科技', 'unitree.com', NULL, '杭州', '人形机器人', 'B轮', NULL, NULL, '杭州六小龙', 'tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('实在智能', '待查', NULL, '杭州', 'RPA AI', 'B轮', NULL, NULL, 'RPA+AI', 'tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('小i机器人', 'xiaoi.com', NULL, '上海', '客服AI', '已上市', NULL, NULL, NULL, 'xlsx_target,tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('小冰公司', 'xiaoice.com', NULL, '北京/各地', '数字员工AI', '成长期', NULL, NULL, '微软分拆', 'tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('小成科技', 'chengnet.cn', NULL, '成都', 'AI招聘Agent', '天使轮', NULL, NULL, 'XiaoCheng AI', 'tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('小能科技', '待查', NULL, '北京', 'AI客服', 'B轮', NULL, NULL, '在线客服', 'tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('帆软软件', '待查', NULL, '无锡', 'BI AI', 'C轮', NULL, NULL, '较大规模', 'tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('幻方量化', '待查', NULL, '深圳', '量化投资AI', '未知', NULL, NULL, NULL, 'xlsx_target,tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('店匠', '待查', NULL, '上海', '跨境电商AI', 'B轮', NULL, NULL, '独立站AI', 'tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('店小秘', '待查', NULL, '深圳', '跨境电商AI', 'B轮', NULL, NULL, 'ERP+AI', 'tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('弘玑Cyclone', '待查', NULL, '上海', 'RPA AI', 'B轮', NULL, NULL, 'RPA+AI', 'tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('强脑科技', 'brainco.tech', NULL, '杭州', '脑机接口AI', 'B轮', NULL, NULL, '杭州六小龙之一', 'tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('影刀RPA', '待查', NULL, '深圳', 'RPA AI', 'A轮', NULL, NULL, '个人RPA工具', 'tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('循环智能', 'ringle.cn', 'info@ringleai.com', '北京', '销售智能', 'SalesTech', NULL, NULL, NULL, 'xlsx_target,tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('微境科技', '待查', NULL, '杭州', 'VR+AI', '初创', NULL, NULL, '2016年成立', 'tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('思必驰', 'aispeech.com', NULL, '苏州', '语音AI', 'Series E', NULL, NULL, NULL, 'xlsx_target,tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('悟川科技', 'wuchuangroup.com', NULL, '杭州', '产业互联网', '成长期', NULL, NULL, '2010年成立', 'tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('拼便宜', '待查', NULL, '上海', '零售AI', 'A轮', NULL, NULL, '社区团购AI', 'tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('拼多多AI', 'pddglobalhr.com', NULL, '上海', '电商AI', '10000+人', NULL, NULL, '内推码系统', 'xlsx_target,tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('推想科技', 'infervision.com', NULL, '北京', '医疗AI', '独角兽', NULL, NULL, '独角兽', 'xlsx_target,tsv,tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('搭搭云', '待查', NULL, '上海', '低代码AI', 'A轮', NULL, NULL, '自动化工作流', 'tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('摩西科技', '待查', NULL, '上海', '企业AI', 'A轮', NULL, NULL, '供应链AI', 'tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('摸象科技', 'mjoys.com', NULL, '待查', '零售金融AI', 'A轮', NULL, NULL, '银行数字员工', 'tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('无讼', '待查', NULL, '北京', '法律AI', 'B轮', NULL, NULL, '法律检索', 'tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('旷视科技', 'megvii.com', 'media@megvii.com', '北京', '计算机视觉', 'AI四小龙', NULL, NULL, NULL, 'xlsx_target,tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('明略科技MiningLamp', 'mininglamp.com', NULL, '上海', '垂直行业AI', 'B轮', NULL, NULL, 'IoA先驱', 'tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('明道云', '待查', NULL, '上海', '低代码AI', 'B轮', NULL, NULL, 'APaaS平台', 'tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('易点云', '待查', NULL, '北京', 'IT资产AI', 'C轮', NULL, NULL, '企业IT', 'tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('星汉致远', '待查', NULL, '成都', '模拟芯片AI', '初创', NULL, NULL, '2023年成立', 'tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('晓多科技', '待查', NULL, '上海', 'AI客服', 'A轮', NULL, NULL, '电商客服AI', 'tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('晓羊科技', '待查', NULL, '北京', '教育AI', 'A轮', NULL, NULL, '智慧校园', 'tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('景略半导体', '待查', NULL, '上海', 'AI芯片', 'A轮', NULL, NULL, '半导体+AI', 'tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('智合', '待查', NULL, '北京', '法律AI', 'A轮', NULL, NULL, '法律数据', 'tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('智子引擎', '待查', NULL, '北京', 'AI游戏', 'A轮', NULL, NULL, '游戏AI', 'tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('智谱AI', 'zhipuai.cn', 'info@zhipuai.ai', '北京', '大模型基础研究', '已上市', NULL, NULL, NULL, 'xlsx_target,tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('智象未来', 'hidream.ai', NULL, '北京', '多模态AIGC', 'A轮', NULL, NULL, '国内最早AIGC', 'tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('暗物智能DarkMatter', '待查', NULL, '北京', 'AI Agent', 'A轮', NULL, NULL, 'Agent方向', 'tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('月之暗面(Moonshot/Kimi)', 'moonshot.cn', 'support@moonshot.ai', '北京', 'Kimi大模型', '估值200亿', NULL, NULL, 'GitHub有招聘issue #2628', 'xlsx_target,tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('有赞', 'youzan.com', NULL, '杭州', '零售SaaS AI', '已上市', NULL, NULL, '已上市', 'tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('杭州好呀好呀', '待查', NULL, '杭州', 'AI科技', '天使轮', NULL, NULL, 'Boss直聘在招', 'tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('松鼠AI', '待查', NULL, '上海', '教育AI', 'C轮', NULL, NULL, '自适应学习', 'tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('极课大数据', '待查', NULL, '南京', '教育AI', 'A轮', NULL, NULL, '学情分析', 'tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('核桃编程', '待查', NULL, '北京', '教育AI', 'B轮', NULL, NULL, '少儿编程', 'tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('格灵深瞳', 'deepglint.com', NULL, '北京', '计算机视觉', '已上市', NULL, NULL, NULL, 'xlsx_target,tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('氚云', '待查', NULL, '上海', '低代码AI', 'B轮', NULL, NULL, '钉钉生态', 'tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('汉王科技', 'hanvon.com', NULL, '深圳', '模式识别', '1000+人', NULL, NULL, NULL, 'xlsx_target,tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('沪万智能', '待查', NULL, '上海', '智能科技', '天使轮', NULL, NULL, 'Boss直聘在招', 'tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('河小象', '待查', NULL, '深圳', '教育AI', 'B轮', NULL, NULL, '写字AI', 'tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('法宣在线', '待查', NULL, '北京', '法律AI', 'B轮', NULL, NULL, '法治宣传', 'tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('法狗狗', '待查', NULL, '北京', '法律AI', 'A轮', NULL, NULL, '法律咨询', 'tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('洋葱学园', '待查', NULL, '北京', '教育AI', 'C轮', NULL, NULL, '在线教育', 'tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('海致科技BDP', 'bdp.cn', 'hrchina@bdp.com', '北京', '数据分析', '已上市', NULL, NULL, NULL, 'xlsx_target,tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('海螺AI', 'hailuoai.com', NULL, '上海', '视频生成AI', 'MiniMax关联', NULL, NULL, NULL, 'xlsx_target,tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('海高创科技', '待查', NULL, '深圳', '高科技AI', '天使轮', NULL, NULL, '2020年成立', 'tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('渊澈太初', '待查', NULL, '北京', 'AI', '新锐00后创业', NULL, NULL, '00后创业高瓴红杉投', 'xlsx_target,tsv,tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('游戏科学', '待查', NULL, '杭州', '游戏AI', '成长期', NULL, NULL, '黑神话悟空', 'tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('澜码科技', '待查', NULL, '杭州', '低代码AI', 'A轮', NULL, NULL, '阿里系', 'tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('灵初智能PsiBot', '待查', NULL, '待查', '具身AI', '天使轮', NULL, NULL, '00后创业', 'tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('灵境万维', 'lingjing.ai', NULL, '杭州', 'AIアニメ生成', '天使+', NULL, NULL, '2023年成立,多轮融资', 'tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('灵奥科技', '待查', NULL, '杭州', '企业信息化', '成长期', NULL, NULL, '金蝶合作伙伴', 'tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('牛津智能', 'oxvalue.cn', NULL, '杭州', '企业估值AI', '初创', NULL, NULL, '2024成立', 'tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('牧马集团', 'raisers.cn', NULL, '杭州', '数智商业', '成长期', NULL, NULL, '2010年成立', 'tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('猎星AI', 'liexing-ai.com', NULL, '北京/各地', '招聘ATS系统', '成长期', NULL, NULL, 'AI招聘管理', 'tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('猿辅导', 'yuanfudao.com', NULL, '北京', '在线教育AI', '1000+人', NULL, NULL, NULL, 'xlsx_target,tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('理脉', '待查', NULL, '北京', '法律AI', 'A轮', NULL, NULL, '法律知识图谱', 'tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('百川智能', 'baichuan-ai.com', NULL, '北京', '大模型医疗AI', 'Series A1', NULL, NULL, 'Boss直聘优先', 'xlsx_target,tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('百度文心', 'wenxin.baidu.com', NULL, '北京', '大模型', '百度', NULL, NULL, NULL, 'xlsx_target,tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('睿小麟', '待查', NULL, '深圳', '教育AI', 'Pre-A', NULL, NULL, 'AI陪伴', 'tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('码上赢', '待查', NULL, '深圳', 'AI编程', 'Pre-A', NULL, NULL, '开发工具', 'tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('硅规科技', '待查', NULL, '杭州', 'AI技术', '初创', NULL, NULL, 'Boss直聘招聘', 'tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('秀秀科技', '待查', NULL, '杭州', '移动互联网AI', '初创', NULL, NULL, 'Boss直聘招聘', 'tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('科大讯飞', 'iflytek.com', NULL, '合肥', '语音AI', '已上市', NULL, NULL, '滕同学已实习过', 'xlsx_target,tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('秘塔科技', 'metaso.cn', NULL, '上海', 'AI搜索引擎', 'A轮', NULL, NULL, '上千万用户', 'tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('第四范式', '4paradigm.com', 'ir@4paradigm.com', '北京', '企业AI', '已上市', NULL, NULL, NULL, 'xlsx_target,tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('简道云', '待查', NULL, '上海', '低代码AI', 'B轮', NULL, NULL, '零代码平台', 'tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('编程猫', '待查', NULL, '深圳', '教育AI', 'C轮', NULL, NULL, '少儿编程', 'tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('群核科技', 'manycore.com', NULL, '杭州', 'AI家装设计', 'IPO筹备', NULL, NULL, 'Boss直聘可投', 'tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('腾讯AI', 'careers.tencent.com', NULL, '深圳/上海', '互联网AI', '10000+人', NULL, NULL, '官网系统投递', 'xlsx_target,tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('艺赛旗', '待查', NULL, '上海', 'RPA', 'B轮', NULL, NULL, 'RPA老牌', 'tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('英翰科技', '待查', NULL, '杭州', '移动互联网', '初创', NULL, NULL, 'Boss直聘招聘', 'tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('茶看科技', '待查', NULL, '上海', '高品质茶AI鉴真', 'Pre-A', NULL, NULL, 'AI+区块链', 'tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('萝博派对', '待查', NULL, '待查', 'AI', 'Pre-A', NULL, NULL, '00后创业', 'tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('蚂蚁集团AI', 'antgroup.com', 'anttalent@antgroup.com', '杭州', '金融科技AI', '集团', NULL, NULL, 'AI Agent岗位', 'xlsx_target,tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('袋鼠云', '待查', NULL, '杭州', '大数据AI', 'B轮', NULL, NULL, '数据中台', 'tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('观远数据', '待查', NULL, '上海', 'BI AI', 'B轮', NULL, NULL, '智能BI', 'tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('觅核科技', '待查', NULL, '成都', 'AIGC', '初创', NULL, NULL, '电子科大创业', 'tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('诺比侃', '待查', NULL, '成都', 'AI技术', 'IPO筹备', NULL, NULL, '港交所递表', 'tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('趣链科技', 'hyperchain.cn', NULL, '杭州', '区块链AI', '未知', NULL, NULL, NULL, 'xlsx_target,tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('轻流', '待查', NULL, '杭州', '低代码AI', 'A轮', NULL, NULL, '业务流程', 'tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('达闼机器人', 'cloudminds.com', NULL, '北京/上海', '云端机器人', '未知', NULL, NULL, '被美国制裁', 'xlsx_target,tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('连心医疗', '待查', NULL, '上海', '医疗AI', 'A轮', NULL, NULL, '心脏AI', 'tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('逆矩阵科技', '待查', NULL, '待查', 'AI', '天使轮', NULL, NULL, '00后创业', 'tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('造浪者科技', '待查', NULL, '杭州', '出海营销AI', '初创', NULL, NULL, 'Boss直聘招聘', 'tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('逸途', '待查', NULL, '上海', '跨境电商AI', 'A轮', NULL, NULL, '选品工具', 'tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('金智维', '待查', NULL, '北京', 'RPA AI', 'A轮', NULL, NULL, '财税RPA', 'tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('锘崴科技', '待查', NULL, '上海', '医疗AI', 'A轮', NULL, NULL, '隐私计算', 'tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('阶跃星辰', 'stepfun.com', 'platform@stepfun.com', '上海', '大模型', 'IPO筹备中', NULL, NULL, NULL, 'xlsx_target,tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('阿里云通义千问', 'aliyun.com', NULL, '杭州', '云计算AI', '10000+人', NULL, NULL, '官网系统投递', 'xlsx_target,tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('集简云', '待查', NULL, '上海', '自动化AI', 'A轮', NULL, NULL, '类Zapier', 'tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('零一万物', '01.ai', NULL, '北京', '大模型开源', 'Series A-C', NULL, NULL, '01.ai/careers.html', 'xlsx_target,tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('零售AI公司', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('面壁智能', 'modelbest.cn', 'xcjthu@gmail.com', '北京', '边缘AI MiniCPM', '清华系', NULL, NULL, '首席科学家邮箱', 'xlsx_target,tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('魔金石电子', '待查', NULL, '西安', '电子技术', '初创', NULL, NULL, 'Java前端招聘', 'tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20'),
  ('麦迪卫康', '待查', NULL, '北京', '医疗AI', 'A轮', NULL, NULL, '医疗影像', 'tsv', 0, '2026-12-20 15:41:20', '2026-12-20 15:41:20');

COMMIT;
