# -*- coding: utf-8 -*-
"""Chapters 6–9: 前端设计与交互、智能特性、发信调度与自动化规则、环境部署与运行。"""
from __future__ import annotations


def build(r, d):
    J, E, SC, FE, JT, ENV, RS = d["java"], d["endpoints"], d["schema"], d["frontend"], d["junit"], d["environment"], d["resources"]
    real = d["real_dataset"]

    # ===================================================================== 6 前端
    r.h1("6　前端设计与交互")
    r.h2("6.1　页面结构与信息架构")
    r.p(
        "前端沿用既有产品的界面与交互，本次重写未改动其页面与组件（仅调整环境变量、e2e 截图目录参数并新增只读的真实业务版截图脚本）。"
        f"应用为 Next.js 16.3.3 App Router，共 10 个 page.tsx，按「工作区 / 求职 / 系统」三组侧边导航组织（图 8）："
        "工作区只有工作台一个入口，打开根路径 `/` 直接进入包含真实数据的模块化工作台，没有欢迎横幅或宣传页；"
        "求职组包含简历库、联系人、公司库、写邮件、模板库、发信活动、跟进；系统组为设置中心。"
    )
    r.figure(d["_fig"]["frontend_ia"], "前端信息架构与数据访问层：三组导航、10 个页面、lib/api.ts 统一请求出口", width_cm=15.2)
    rows = []
    for k, v in FE["pages"].items():
        rows.append(["/" + k.replace("page.tsx", "").replace("/page.tsx", "").rstrip("/"), str(v)])
    rows.append(["lib/api.ts", str(FE["lib_files"].get("api.ts", 0))])
    r.table("前端页面文件行数（实测）", ["路由 / 文件", "行数"], rows, widths=[40, 20], first_col_center=False)

    r.h2("6.2　状态管理与接口层")
    r.p(
        "前端不引入全局状态库，数据流非常简单：`lib/api.ts` 是唯一的请求出口，按资源分组暴露 `api.profile`、`api.widgets`、`api.templates`、`api.contacts`、`api.companies`、"
        "`api.resumes`、`api.emails`、`api.campaigns`、`api.rules`、`api.settings`、`api.export`、`api.ai`、`api.dashboard` 等方法；"
        "`request<T>()` 负责拼接 `NEXT_PUBLIC_API_URL`（默认 `http://127.0.0.1:8001`）、为写请求附加 `X-Api-Token`、在 401 时重新拉取 `/api/bootstrap` 并重试一次、"
        "把后端的 `detail`（字符串或校验错误数组）解析为带 HTTP 状态的 `ApiError`。"
        "页面用 `lib/use-async.ts` 的 `useAsync(loader, deps)` 管理加载态：返回 data、loading、error、reload 与 setData，重新加载时保留旧数据避免闪烁，并用递增的 requestId 丢弃过期响应；"
        "搜索框用 `useDebouncedValue(value, 300)` 做 300 毫秒防抖。表单、筛选、分页、对话框等均为页面内局部状态。"
        "`lib/types.ts` 中的 TypeScript 类型与后端契约一一对应（如 EmailStatus 的 12 个值、CampaignStatus、ContactCategory、StrategyType、RuleType）。"
    )
    r.p(
        "页面间的联动也由这套机制自然完成：写邮件页选择联系人后读取其分类，自动切换到匹配策略并加载该策略的启用模板，若该联系人已有发送或回复记录会显示「该联系人已有 1 封发送或回复记录」的醒目提示；"
        "发信活动详情页在活动处于 running 时每 5 秒轮询一次（`campaigns/[id]/page.tsx` 中 `setInterval(poll, 5000)`），实时刷新进度、A/B 表现与记录列表；"
        "工作台快照一次请求返回统计、策略分布、本周节奏、待跟进、最近邮件、最近联系人与简历等全部模块数据，减少首屏请求数。"
    )

    r.h2("6.3　视觉与交互设计")
    r.p(
        "视觉上采用克制的浅色系为主、深色为辅的双主题：浅色背景 `#ffffff`、面板 `#f7f7f7`、强调色 `#2b7fff`；深色背景 `#121212`、面板 `#262626`、强调色 `#51a2ff`。"
        "主题切换写入 `localStorage` 的 `outreach-theme` 键，`app/layout.tsx` 中的内联脚本在首帧绘制前就给根元素加上 `.dark` 类，避免刷新时的闪烁。"
        "样式全部由 Tailwind CSS v4 的 `@theme` 语义变量驱动（如 bg、surface、accent、border 等），西文使用 Inter Variable、中文回退到苹方 / 微软雅黑，图标来自 Remixicon。"
        "交互细节方面：全局异步操作通过 toast 反馈成功 / 失败；危险操作（删除、清除演示数据、合并、删除活动）先弹出 ConfirmDialog；"
        "列表加载显示骨架屏 Skeleton，无数据时显示带引导文案的 EmptyState；表单逐项校验并在提交前给出必填提示；对话框支持 Esc 关闭且打开时自动聚焦。"
    )
    r.p(
        "工作台是交互最丰富的页面：默认 9 个模块（求职脉搏、策略分布、本周节奏、快捷操作、待跟进、最近邮件、最近联系人、简历库、便签），编辑模式下可上下移动、隐藏 / 显示、删除，"
        "也可以从 12 种模块类型中再添加（另有链接、周目标、倒计时三种 DIY 模块），保存后新顺序与配置持久化到后端。"
        "移动端（390×844）下侧边导航收起为抽屉，表格在窄屏下按卡片排布，截图脚本对 5 个主要路由检查了横向溢出均为 0 像素。"
    )

    r.h2("6.4　真实业务数据下的界面状态")
    r.p(
        "真实业务版数据库（`outreach_os_real`）中的数据全部通过后端公开接口写入：1 份真实简历 PDF（PDFBox 解析出邮箱、电话与 10 项技能关键词）、"
        "4 位真实联系人（张敏 / 商汤科技、李航 / 智谱AI、王雪 / 月之暗面、陈立 / 阶跃星辰）加上发信活动 prepare 自动生成的 2 位「招聘团队」联系人、"
        "6 封由模板生成并经真实 AI 润色的邮件记录，状态覆盖草稿 1、已生成 2、已发送 1、已回复 1、面试邀约 1；4 家公司完成真实 AI 评估；"
        "1 个 dry-run 活动（2 家公司 × A/B 两个模板，轮询均衡）生成 2 条已生成记录。工作台快照对应为：简历 1、联系人 6、邮件 6、草稿 1、已发送 3、已回复 2、回复率 67%、待跟进 1。"
        "状态分布见图 9。"
    )
    r.figure(d["_fig"]["real_status"], "真实业务数据集中的邮件记录状态分布（共 6 封：草稿 1、已生成 2、已发送 1、已回复 1、面试邀约 1）", width_cm=14.0)

    r.h2("6.5　「去 AI 味」规范核对")
    r.p(
        "轨道 B 明确将「AI 模板通病」列为前端扣分红线。项目逐条对照课程给出的七类通病做了核对，核对结论基于对 `frontend/app` 与 `frontend/components` 全部 tsx / ts 源码的实际检索与截图核对，如表 13 所示。"
    )
    r.table(
        "课程「去 AI 味」七类通病核对",
        ["通病类型", "核对结果与证据"],
        [
            ["1. 泛滥的装饰性小标题与胶囊标签", "页面标题组件 PageHeader 虽有可选的 eyebrow 字段，但整个应用只在活动详情页使用一次（中文「发信活动」），没有任何全大写英文眉标；其余页面均为中文标题 + 一句业务说明。"],
            ["2. 机械的三栏 / 四栏图标卡片堆砌", "根路径直接是模块化工作台（9 个真实数据模块），其余页面为筛选栏 + 列表 / 表格 / 表单 / 详情面板；不存在「居中大标题 + 3 个功能宣传卡片」结构。"],
            ["3. 千篇一律的 AI 紫蓝渐变风", "无毛玻璃（backdrop-blur 0 处）、无悬浮放大（hover:scale 0 处）；渐变仅用于少数功能性控件（选中导航项、头像底色、勾选框、主按钮），正文与背景为纯色语义变量。"],
            ["4. 做成宣传官网而非业务系统", "无 Hero Banner、无落地页；打开即见工作台数字与待跟进，导航直接指向 8 个业务页面。"],
            ["5. AI 腔文案与 Emoji 滥用", "源码中 Emoji 0 处，统一使用 Remixicon 矢量图标；文案为平实业务语，如「已发送之后，才是真正的开始」「选一位收件人，用一种策略，写一封像人写的信」。"],
            ["6. 假数据与摆设组件", "所有统计来自后端接口（DashboardService 实时查询）；无写死的图表数字；未实现的功能不放入菜单。工作台在空库时显示空状态而非假数据。"],
            ["7. 缺失真实交互与边界状态", "21 个文件使用 EmptyState、24 个文件使用 Skeleton、15 个文件使用 ConfirmDialog，141 处 toast 调用；表单有必填与格式校验；删除、合并、清除演示数据均有确认与失败提示。"],
        ],
        widths=[24, 76],
        first_col_center=False,
        size=9.5,
    )

    # ===================================================================== 7 智能特性
    r.h1("7　智能特性")
    r.h2("7.1　AI 在业务闭环中的位置")
    r.p(
        "本系统的「智能」不是挂在边角的聊天窗口，而是嵌入在求职外联的每个决策点上：给谁写、用什么策略写、怎么写得更像人、这家公司值不值得投、简历里有哪些可用素材。"
        "选择策略时，系统根据联系人的分类、头衔与公司情况推荐 A–F 中的一种；渲染模板后，AI 润色只做措辞打磨，不改变事实；"
        "公司评估输出匹配度、评估理由、重点关注与切入角度，直接指导「值得投」还是「跳过」，以及邮件里该提什么。"
        "更进一步地，发信活动会以 A/B 两种模板真实发信，用统计学方法判断哪种策略的回复率显著更高，让「怎么写更有效」有数据依据，而不是凭感觉。"
    )
    r.h2("7.2　策略推荐")
    r.p(
        "POST /api/ai/recommend-strategy 接收联系人与公司信息，优先调用已配置的大模型返回策略字母、置信度与理由；"
        "没有可用配置时走规则回退（见 5.9 节）：招聘方对应 A 直接展示实力；CTO / 创始人 / 研发总监对应 B 请教引路；内推人脉对应 B；"
        "资深工程师、Agent 架构师对应 C 技术交流；创业公司创始人、产品技术负责人对应 D 先创造价值；有公开文章或演讲的技术负责人对应 E 个性化建立联系；"
        "其余对应 F 经历与职业建议。写邮件页据此自动选中策略并加载对应模板，用户可手动改选。"
    )
    r.h2("7.3　邮件润色与真实性约束")
    r.p(
        "润色流程把主题、正文、联系人与个人档案摘要交给模型，系统提示词为「你是求职者的邮件写作助手。请给出务实、真实的修改建议，不得编造经历」，"
        "返回 JSON 中的 subject 与 body 替换原文。失败（超时、网络、返回格式异常、未配置密钥）时一律返回 null，调用方保留模板原文，不向用户抛错。"
        "这一「失败即静默降级」的策略保证了 AI 是增强而非依赖：在无密钥的纯净环境中，JUnit 测试与所有业务功能均正常通过。"
    )
    r.h2("7.4　公司匹配评估")
    r.p(
        "公司库的「AI 评估」对话框每次打开会重新调用分析接口：AI 可用时由模型输出综合匹配度（高 / 中 / 低）、公司分类（大模型公司、AI Agent、AI 应用、机器人、互联网大厂、SaaS、企业服务、其他）、"
        "评估理由、重点关注与切入角度，响应中 `ai_used=true`；无 AI 时按规则给出同样结构的四段内容，`ai_used=false` 并在界面上注明。"
        "真实业务数据集里 4 家头部 AI 公司的评估均为真实调用，结果保存到 `companies.analysis` JSON 字段，列表中展示徽标，重新打开对话框可再次刷新。"
    )
    r.h2("7.5　简历解析")
    r.p(
        "上传 PDF 时先校验扩展名与文件头 `%PDF-`，再按大小限制与扩展名白名单保存到 `./data/uploads`（文件名带时间戳与随机 ID）。"
        "解析用 Apache PDFBox 3 逐页提取文本，再以启发式规则抽取邮箱、电话、技能关键词（内置 AI / 后端 / 前端 / 数据库等常见技能词表）与摘要；"
        "请求 `use_ai_parsing=true` 时再交给模型做结构化解析。真实运行中，对 `滕昌保-简历.pdf`（415,697 字节）成功解析出邮箱、电话与 10 项技能；"
        "姓名因 PDF 文本层布局未命中「首行短文本」规则而为空，与原 FastAPI 版行为一致，用户可在简历卡片中手动补填。"
    )
    r.h2("7.6　A/B 显著性与探索式流量分配")
    r.p(
        "发信活动是智能特性的落点之一：同一活动可挂多个模板并按活动信息对每家公司渲染个性化邮件，四种分配模式兼顾「公平比较」与「择优倾斜」——random 随机、round_robin 选当前已发送最少的模板、"
        "weighted 对已发满 10 封的模板按回复率加权、explore 以 70% 概率选当前最优模板。活动详情页的「A/B 模板表现」表实时统计每个模板的发送数、回复数、面试数、反馈率与面试率，"
        "点击「显著性检验」调用两比例 z 检验接口判断差异是否显著（详见 8.4 节）。"
    )

    # ===================================================================== 8 发信调度与自动化规则
    r.h1("8　发信调度与自动化规则")
    r.h2("8.1　线程与调度模型")
    r.p(
        "后台只有一个调度线程：`CampaignSenderService` 在容器就绪后创建名为 campaign-sender 的单线程守护 ScheduledExecutorService，"
        "以 `scheduleWithFixedDelay(safeTick, 0, 3s)` 周期执行。`application.yml` 中 `spring.task.scheduling.pool.size: 1` 也与之呼应。"
        "safeTick 捕获所有异常并记录日志，保证任何一封邮件的失败都不会终止线程；每轮 tick 结束前检查距上次跟进扫描是否已满 60 秒，是则调用 `runFollowUpPass`。"
        "单线程 + 全局一次一封的取舍是：本地应用的发信量小（默认每日 20 封、间隔 45 秒），串行足以避免对邮箱服务商的并发风控，同时让每日上限与间隔的计算只有一处、不存在竞态。"
    )
    r.h2("8.2　发送窗口、每日上限与定时开始")
    r.p(
        "发送前会综合四层约束，任一不满足即不发送并给出可读的原因："
    )
    r.bullet("**定时开始**：活动设置了未来的 `scheduled_start_at` 时，worker 在 last_error 中写入「定时发送未开始（yyyy-MM-dd HH:mm）」并等待；到达时间后自动开始。")
    r.bullet("**发送时段**：`send_window` 规则给出全局起止时间与是否仅工作日；活动自身的 `send_window_start` / `send_window_end` / `weekdays_only` 如有填写则覆盖规则；"
             "支持 start < end 的日间窗口、跨午夜的窗口（如 22:00–06:00）与 start = end 表示全天；仅工作日时周六周日不发送。不在窗口内时本轮跳过，不暂停活动。")
    r.bullet("**活动每日上限**：取活动 `daily_limit`、规则 `daily_limit`（启用且大于 0 时）与默认值 20 的最小值；达到后活动置为 paused，last_error 为「每日发送上限已达，明日再启动」。")
    r.bullet("**全局每日上限**：取规则中的全局 daily_limit、发信配置中的 daily_limit 与 20 的最小值；达到后同样暂停并写明「全局每日发送上限已达（N 封），明日再启动」，次日需手动点「继续」。")
    r.p(
        "这些判定都写成 Service 中的纯函数并有对应的 JUnit 测试：`inWindow`（工作日、边界时刻、跨午夜）、`businessDaysBetween`（周一至周五计数）、"
        "`followUpReady`（自然日与工作日两种模式）、每日上限计数的按日范围查询等。"
    )
    r.h2("8.3　发送间隔、去重与重启恢复")
    r.p(
        "发送间隔取活动 `interval_seconds` 与发信配置间隔的较大者。tick 遍历运行中的活动时，第一个成功发出邮件的活动会令本轮 sleep 相应间隔后直接返回，因此多个活动同时在跑时也严格串行、全局一次一封。"
        "真正的网络发信前先把记录从 queued 改为 sending 完成「认领」，避免重复发送；若同一联系人在其他活动或手动流程中已有 sending / sent / replied / interview 记录，则跳过并置 failed，"
        "原因写明「该联系人已有其他触达记录，已跳过以避免重复发送」。服务重启时，`recoverStuckSending` 把遗留的 sending 记录恢复：所属活动为 running 或 paused 的重回 queued，否则置 failed 并提示「服务重启时发送中断，未确认送达；请人工核对」。"
        "联系人邮箱缺失、简历文件不存在等情况同样以 failed + 中文原因结束，可在活动详情页点「重试失败记录」重新排队。"
    )
    r.h2("8.4　两比例 z 检验")
    r.p(
        "SignificanceService 实现两比例 z 检验来判断两个模板的回复率是否有显著差异。对模板 1（x₁ 次回复 / n₁ 次发送）与模板 2（x₂ / n₂）："
        "合并比例 p = (x₁ + x₂) / (n₁ + n₂)，标准误 SE = √(p(1 − p)(1/n₁ + 1/n₂))，z = (p₁ − p₂) / SE，双侧 p 值 = 2(1 − Φ(|z|))，"
        "其中标准正态分布函数用 Abramowitz–Stegun 近似计算 erf。判定口径：送达口径的发送数取 sent、delivered、undelivered、bounced、replied、interview、rejected；"
        "回复数取 replied、interview、rejected；回复率 = 回复数 × 100 / 发送数（保留两位小数）。样本要求：至少两个变体、每个变体发送数大于 0；若 p 值 < α（默认 0.05，可由 significance 规则覆盖），"
        "则判定回复率较高的模板显著更优，否则返回「当前样本不足以判定差异显著，建议继续积累样本」。"
        "JUnit 中用参考值验证了算法：20/100 对 2/25 得 z ≈ 1.41、p ≈ 0.1587；5/10 对 5/10 得 z = 0、p = 1；0/0 的空样本返回 (0, 1)。"
        "真实业务库的 dry-run 活动中两个模板各只有 1 条已生成记录、发送数为 0，页面显示「样本不足」「暂无样本」，这是预期的诚实结果。"
    )
    r.h2("8.5　自动化规则的四类配置")
    r.p(
        "设置中心的「自动化规则」标签页把四类规则做成四张卡片，每张可单独「保存到全局」，下方列出已保存的规则（含启用状态），可删除以恢复默认。"
        "表 14 给出四类规则的默认值、作用域与使用位置。"
    )
    r.table(
        "自动化规则类型、默认值与生效位置",
        ["规则类型", "默认配置", "作用域", "生效位置"],
        [
            ["follow_up 跟进提醒", "间隔 30 天；自然日；最多跟进 1 次；模板为空时用自动跟进模板", "global / campaign:<id>", "FollowUpService 每 60 秒扫描；跟进页待跟进判定"],
            ["send_window 发送时段", "09:00–18:00；仅工作日；启用", "global / campaign:<id>（活动可覆盖）", "CampaignSenderService 发送前检查"],
            ["daily_limit 每日上限", "20 封；启用", "global / campaign:<id>", "CampaignSenderService 活动级与全局上限"],
            ["significance 显著性水平", "α = 0.05", "global / campaign:<id>", "POST /api/campaigns/{id}/significance"],
        ],
        widths=[18, 34, 18, 30],
        first_col_center=False,
        size=9.5,
    )

    # ===================================================================== 9 环境部署与运行
    r.h1("9　环境配置与运行指南")
    r.h2("9.1　环境要求与实测版本")
    r.p("按本章步骤可在安装了 JDK、Maven、Node.js 与 MySQL 的本机从零启动系统。本次验收所用环境如下（`docs/verification/environment.json`）：")
    r.table(
        "运行环境与工具版本（实测）",
        ["软件", "版本 / 说明"],
        [
            ["操作系统", "Windows 11（10.0.26300）"],
            ["JDK", f"{ENV['java']}"],
            ["Maven", ENV["maven"]],
            ["Node.js / npm", f"{ENV['node']} / {ENV['npm']}"],
            ["MySQL", f"{ENV['mysql']}；库：{', '.join(x.split(' ')[0] for x in ENV['databases'])}"],
            ["Spring Boot", f"{ENV['spring_boot']}（内嵌 Tomcat 10.1.20，端口 8001）"],
            ["Python（仅报告 / SQL 工具）", ENV["python"]],
        ],
        widths=[22, 78],
        first_col_center=False,
    )
    r.p("注意：后端编译目标为 Java 17，实测在 JDK 24 上构建与运行通过；前端要求 Node.js 20 及以上（实测 v24）。Python 仅在生成报告、统计与 SQL 脚本时使用，不是运行时依赖。")
    r.h2("9.2　数据库导入")
    r.p("在 MySQL（8.0+，实测 9.0.1）中创建数据库并导入两份 SQL 脚本：")
    r.code(
        "mysql -u root -p -e \"CREATE DATABASE outreach_os DEFAULT CHARSET utf8mb4 COLLATE utf8mb4_unicode_ci;\"\n"
        "mysql -u root -p outreach_os < docs/sql/01_schema.sql\n"
        "mysql -u root -p outreach_os < docs/sql/02_init_data.sql"
    )
    r.p(
        "也可以只创建空库：后端启动时若检测不到 `profile` 表，`SchemaInitializer` 会自动执行建表脚本，`StartupSeeder` 会自动补齐全部种子数据并生成 API Token。"
        "若 MySQL 不在 3307 端口或账号密码不同，按 9.4 节修改环境变量即可。"
    )
    r.h2("9.3　配置文件与修改项")
    r.p(
        "后端配置文件为 `backend/src/main/resources/application.yml`，支持 `${ENV:默认值}` 形式的环境变量覆盖，并会尝试读取工作目录下的 `.env` 文件（`spring.config.import: optional:file:./.env[.properties]`）。"
        "部署时通常只需关注以下配置项，完整清单见附录 A。"
    )
    r.table(
        "application.yml 常用配置项与说明（不含任何真实密钥）",
        ["配置项", "默认值 / 环境变量", "说明"],
        [
            ["server.port / address", "${PORT:8001} / 127.0.0.1", "后端端口，仅监听本机回环地址"],
            ["spring.datasource.url", "${DB_URL:jdbc:mysql://127.0.0.1:3307/outreach_os?…}", "数据库连接串；默认库 outreach_os，3307 为项目专用实例端口"],
            ["spring.datasource.username / password", "${DB_USER:outreach} / ${DB_PASSWORD:…}", "数据库账号；本地开发默认值可在部署时用环境变量覆盖"],
            ["spring.servlet.multipart.max-file-size", "20MB（max-request-size 25MB）", "上传上限；另有 outreach.max-upload-size 默认 10MB 用于业务校验"],
            ["outreach.cors-origins", "localhost / 127.0.0.1 的 3000、3001、8001", "CORS 与 Origin 校验共用的白名单"],
            ["outreach.upload-dir", "./data/uploads", "简历文件保存目录"],
            ["outreach.secret-key", "${APP_SECRET_KEY:}（空）", "密钥加密主密钥；留空时自动生成并保存到 data/.secret_key"],
            ["outreach.enable-worker", "${OUTREACH_START_WORKER:true}", "是否启动后台发送线程；截图 / 测试时可设为 false"],
            ["outreach.smtp.*", "host smtp.qq.com、port 465、security ssl、sender / password 空", "发信邮箱；也可在设置页填写，保存后以密文入库优先使用"],
            ["outreach.ai.*", "api-key / base-url / model 空；openai / anthropic 由环境变量提供", "OpenAI 兼容大模型配置；未配置时 AI 功能降级"],
            ["mybatis.mapper-locations", "classpath:mapper/*.xml", "XML Mapper 位置；开启下划线转驼峰映射"],
        ],
        widths=[30, 28, 42],
        first_col_center=False,
        size=9.5,
    )
    r.h2("9.4　启动命令")
    r.p("后端（JDK 17+，Maven 3.9+）：")
    r.code(
        "cd backend\n"
        "# 可选：把 DB_URL / DB_USER / DB_PASSWORD / SMTP_* / AI_* 写入 backend/.env\n"
        "mvn -DskipTests package\n"
        "java -jar target/outreach-os-backend-1.0.0.jar --server.port=8001\n"
        "# 或开发模式：mvn spring-boot:run\n"
        "# 健康检查：curl http://127.0.0.1:8001/health  →  {\"status\":\"healthy\",\"database\":\"connected\"}"
    )
    r.p("前端（Node.js 20+）：")
    r.code(
        "cd frontend\n"
        "npm install\n"
        "NEXT_PUBLIC_API_URL=http://127.0.0.1:8001 npx next dev -p 3000\n"
        "# 生产构建：npm run build && npm run start -- -p 3000"
    )
    r.p(
        "浏览器打开 http://127.0.0.1:3000 即可使用。仓库根目录 `scripts/` 也提供了 `start-backend.bat/.sh` 与 `start-frontend.bat/.sh` 一键脚本。"
        "启动成功的日志特征：`Tomcat started on port 8001`、`Started OutreachApplication in X seconds`、`Seed complete: {...}`（首次启动会写入种子，再次启动各项为 0）；"
        "实测 SQL 干净导入后冷启动耗时 8.382 秒，真实业务库启动为 9.999 秒。"
    )
    r.h2("9.5　设置中心与首次使用")
    r.p(
        "首次打开后进入「设置」：① 个人档案页填写姓名、一句话介绍、邮箱、电话、学校、专业、毕业年份、GitHub、作品集与邮件签名（档案完整度实时显示，种子档案预填了作者信息，可修改）；"
        "② 发信配置页填写 QQ 邮箱发件地址、SMTP 授权码（保存后只显示「已保存，留空不修改」）、服务器 smtp.qq.com、端口 465、安全方式 SSL，点「保存配置」后可用「测试连接」与「发送测试邮件」验证；"
        "③ AI 配置填写 OpenAI 兼容的 API 地址、模型名与 API Key；④ 在「AI 与数据」页可载入或清除演示数据、导出联系人与邮件等数据。所有密钥只以密文入库，接口不回显。"
    )
    r.h2("9.6　运行单元测试与端到端脚本")
    r.p("JUnit 集成测试使用独立测试库 `outreach_os_junit`（`src/test/resources/application-test.yml`），不会触碰业务库：")
    r.code("cd backend\nmvn test\n# 报告位于 target/surefire-reports/，本次实测 68 个测试、0 失败 0 错误 0 跳过")
    r.p("端到端验收与截图脚本在前后端都运行后执行（需要前端已安装 puppeteer 对应的 Chrome）：")
    r.code(
        "cd frontend\n"
        "# 演示数据版验收 + 截图（会调用 /api/dev/seed-demo 与 demo-data，请对演示库 outreach_os_demo 运行）\n"
        "BASE_URL=http://127.0.0.1:3001 API_URL=http://127.0.0.1:8001 SHOTS_DIR=../docs/shots/demo-version node scripts/e2e.mjs\n"
        "# 真实业务版截图（只读，不写任何业务数据）\n"
        "BASE_URL=http://127.0.0.1:3001 API_URL=http://127.0.0.1:8001 SHOTS_DIR=../docs/shots/real-version node scripts/shoot-real.mjs"
    )
