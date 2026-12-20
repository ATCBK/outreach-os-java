package com.outreach.service;

import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** Port of services/email_generator.py. */
@Service
@RequiredArgsConstructor
public class EmailGeneratorService {
    private static final Pattern PLACEHOLDER = Pattern.compile("\\{\\{\\s*([A-Za-z_][A-Za-z0-9_]*)");

    public static final Set<String> BULK_READY_VARS = Set.of(
            "my_name", "my_school", "my_github", "my_email", "my_phone", "signature",
            "contact_name", "contact_title", "contact_company", "contact_email");

    /** Category → default strategy code. */
    public static String strategyForCategory(String category) {
        if (category == null) return "E";
        return switch (category.trim().toLowerCase()) {
            case "recruiter", "hiring_manager" -> "A";
            case "referral" -> "B";
            default -> "E";
        };
    }

    public static Set<String> templateVariables(String subject, String body) {
        String text = (subject == null ? "" : subject) + "\n" + (body == null ? "" : body);
        Set<String> out = new HashSet<>();
        Matcher m = PLACEHOLDER.matcher(text);
        while (m.find()) out.add(m.group(1));
        return out;
    }

    public static boolean isBulkReady(String subject, String body) {
        return BULK_READY_VARS.containsAll(templateVariables(subject, body));
    }

    /**
     * Render subject/body with the same merge order as the Python generator:
     * profile → custom variables → contact → resume (later wins, empty never overwrites).
     */
    public Map<String, String> generateEmail(String subjectTemplate, String bodyTemplate,
                                             Map<String, Object> variables,
                                             Map<String, Object> contactInfo,
                                             Map<String, Object> resumeData,
                                             Map<String, Object> profileInfo) {
        Map<String, Object> context = new LinkedHashMap<>();
        context.put("my_name", "");
        context.put("my_school", "");
        context.put("my_github", "");
        context.put("my_email", "");
        context.put("my_phone", "");
        context.put("signature", "");
        if (profileInfo != null) {
            putIfPresent(context, "my_name", profileInfo.get("full_name"));
            putIfPresent(context, "my_school", profileInfo.get("school"));
            putIfPresent(context, "my_github", profileInfo.get("github_url"));
            putIfPresent(context, "my_email", profileInfo.get("email"));
            putIfPresent(context, "my_phone", profileInfo.get("phone"));
            putIfPresent(context, "signature", profileInfo.get("signature"));
        }
        if (variables != null) {
            for (Map.Entry<String, Object> e : variables.entrySet()) {
                context.put(e.getKey(), e.getValue() == null ? "" : e.getValue());
            }
        }
        context.put("contact_name", "");
        context.put("contact_title", "");
        context.put("contact_company", "");
        context.put("contact_email", "");
        if (contactInfo != null) {
            putIfPresent(context, "contact_name", contactInfo.get("name"));
            putIfPresent(context, "contact_title", contactInfo.get("title"));
            putIfPresent(context, "contact_company", contactInfo.get("company"));
            putIfPresent(context, "contact_email", contactInfo.get("email"));
        }
        if (resumeData != null) {
            Map<String, Object> resumeValues = new LinkedHashMap<>();
            resumeValues.put("my_summary", resumeData.get("summary"));
            for (Map.Entry<String, Object> e : resumeValues.entrySet()) {
                if (!isEmpty(e.getValue())) context.put(e.getKey(), e.getValue());
            }
        }
        Map<String, String> out = new LinkedHashMap<>();
        out.put("subject", render(subjectTemplate, context));
        out.put("body", render(bodyTemplate, context));
        return out;
    }

    private static void putIfPresent(Map<String, Object> ctx, String key, Object value) {
        if (!isEmpty(value)) ctx.put(key, value);
    }

    private static boolean isEmpty(Object v) {
        if (v == null) return true;
        return String.valueOf(v).isEmpty();
    }

    public String render(String template, Map<String, Object> context) {
        if (template == null) return "";
        Matcher m = PLACEHOLDER.matcher(template);
        StringBuilder sb = new StringBuilder();
        int last = 0;
        while (m.find()) {
            sb.append(template, last, m.start());
            String key = m.group(1);
            Object value = context.get(key);
            sb.append(value == null ? "" : String.valueOf(value));
            // consume optional closing braces and spaces: {{ key }}
            int end = m.end();
            int close = template.indexOf("}}", end);
            if (close >= 0) {
                String between = template.substring(end, close).trim();
                // Only treat as this placeholder when nothing else precedes "}}".
                if (between.isEmpty()) {
                    last = close + 2;
                } else {
                    last = end;
                }
            } else {
                last = end;
            }
        }
        sb.append(template.substring(last));
        return sb.toString();
    }

    /** The six A–F seed templates + the follow-up placeholder template. */
    public List<Map<String, Object>> defaultTemplates() {
        List<Map<String, Object>> list = new ArrayList<>();
        list.add(tpl("A 标准版", "字母A", "A",
                "面向 HR、招聘负责人，快速说明身份、经历与诉求。",
                "AI Agent 研发实习咨询｜2028届",
                "您好！\n\n我是{{ my_name }}，2028届人工智能专业学生，曾在科大讯飞参与智能体开发，也有企业级 AI Agent 平台核心研发经历，主要涉及 Agent 执行链路、工具调用、异常恢复及多智能体协同。\n\n目前正在寻找 AI Agent / 大模型应用开发相关实习机会，了解到贵团队的业务方向后，想主动了解一下是否有相关研发需求。\n\n附上个人简历和项目经历，如果我的背景与团队需求有一定匹配度，希望能有机会进一步交流。\n\n感谢阅读！\n\n{{ my_name }}\nGitHub：{{ my_github }}",
                "contact_company", "initial"));
        list.add(tpl("B 标准版", "字母B", "B",
                "面向 CTO、创始人、技术负责人，请对方指引正确的招聘入口。",
                "关于 AI Agent 研发方向，想向您请教",
                "您好！\n\n冒昧打扰，我是{{ my_name }}，2028届人工智能专业学生，曾在科大讯飞参与智能体开发，目前也有企业级 Agent 平台研发经历。\n\n目前希望继续寻找 AI Agent / 大模型应用开发方向的实习机会，想向您请教一下，贵团队近期是否有相关研发需求？\n\n如果这方面并非您负责，或者团队暂时没有合适机会，也希望您能指点一下，我应该关注哪些类型的团队，或者联系哪位同事会更合适。\n\n感谢您的时间，也期待您的建议！\n\n{{ my_name }}\nGitHub：{{ my_github }}",
                "contact_company", "initial"));
        list.add(tpl("C 标准版", "字母C", "C",
                "面向资深工程师、Agent 架构师，通过具体技术问题打开交流。",
                "关于 Agent 工程实践，想向您请教",
                "您好！\n\n我是{{ my_name }}，2028届人工智能专业学生，曾在科大讯飞参与智能体开发，也参与过企业级 Agent 平台研发，主要涉及 Agent 执行链路、Tool Calling、Failure Recovery 和 RAG 等方向。\n\n我关注到您在{{ specific_article }}中分享的{{ specific_view }}，与我此前的工程实践有一些关联，想向您请教一下：{{ specific_question }}\n\n目前我也在寻找 AI Agent 相关研发实习机会。如果您认为我的经历与团队方向有一定匹配度，也希望有机会进一步交流。\n\n感谢您的时间！\n\n{{ my_name }}\nGitHub：{{ my_github }}",
                "contact_company,specific_article,specific_view,specific_question", "initial"));
        list.add(tpl("D 标准版", "字母D", "D",
                "面向 AI 创业公司创始人/CTO，必须确有 Demo 时使用。",
                "关于贵团队 Agent 产品的一点技术实践",
                "您好！\n\n我是{{ my_name }}，2028届人工智能专业学生，曾在科大讯飞参与智能体开发，目前也有企业级 Agent 平台研发经历。\n\n最近体验了贵团队的{{ product }}，对其中的{{ specific_scenario }}比较感兴趣。我基于公开信息独立做了一个小型技术 Demo，主要尝试解决{{ specific_problem }}，整理了实现方案和演示：{{ demo_link }}。\n\n想请您帮忙看看这个方案是否有实际参考价值，也想了解贵团队近期是否有相关 AI Agent 研发实习机会。\n\n感谢阅读！\n\n{{ my_name }}\nGitHub：{{ my_github }}",
                "contact_company,product,specific_scenario,specific_problem,demo_link", "initial"));
        list.add(tpl("E 标准版", "字母E", "E",
                "面向有公开文章/演讲/开源项目的技术负责人，引用必须真实。",
                "关于您分享的 Agent 技术实践，想交流一下",
                "您好！\n\n我是{{ my_name }}，2028届人工智能专业学生，目前主要专注于 AI Agent 工程开发。\n\n此前在科大讯飞参与智能体开发，也参与过企业级 Agent 平台的核心研发。看到您此前分享的{{ article }}，其中关于{{ specific_view }}的内容让我很感兴趣，也与我在{{ my_project }}中遇到的问题有所关联。\n\n目前我正在寻找 AI Agent 相关实习机会，也希望有机会向您请教一些工程实践问题。如果团队有合适的机会，期待进一步交流；如果没有，也非常希望得到您的建议。\n\n感谢您的时间！\n\n{{ my_name }}\nGitHub：{{ my_github }}",
                "contact_company,article,specific_view,my_project", "initial"));
        list.add(tpl("F 标准版", "字母F", "F",
                "面向资深前辈、创业者、行业专家，坦诚寻求专业判断。",
                "一名 AI Agent 开发者的请教与交流",
                "您好！\n\n我是{{ my_name }}，目前就读于{{ my_school }}人工智能专业，2028届。\n\n大学期间一直在做 AI Agent 相关项目和实践，曾在科大讯飞参与智能体开发，目前也有企业级 Agent 平台研发经历，参与过 Agent 执行链路、多工具调用及多智能体协同等工作。\n\n目前正处于寻找下一阶段实习机会的阶段，希望能接触更成熟的 AI 研发团队。\n\n想向您请教，以我目前的项目和实习经历，下一步最值得深入的技术方向是什么？如果贵团队有相关实习需求，也希望能有机会进一步交流。\n\n如果您认为我目前还有需要补足的地方，也非常希望得到您的建议。\n\n感谢您抽空阅读！\n\n{{ my_name }}\nGitHub：{{ my_github }}",
                "contact_company", "initial"));
        return list;
    }

    private Map<String, Object> tpl(String name, String _x, String strategy, String description,
                                    String subject, String body, String variables, String templateType) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("name", name);
        m.put("strategy_type", strategy);
        m.put("description", description);
        m.put("subject_template", subject);
        m.put("body_template", body);
        m.put("variables", variables);
        m.put("is_active", 1);
        m.put("template_type", templateType);
        return m;
    }

    public static final String FOLLOW_UP_SUBJECT = "Re: {{contact_company}} 的 AI Agent 研发机会";
    public static final String FOLLOW_UP_BODY = "{{ contact_name }}您好，\n\n上次发了一封关于 AI Agent 研发机会的邮件，不确定是否被淹没在收件箱里，所以再简短跟进一次。\n\n我的核心方向：Agent 执行链路、工具调用可靠性、失败恢复与多智能体协同，简历已附在邮件里供参考。\n\n如果目前不合适也没关系，只需回复一句即可，我不会再打扰。\n\n祝好，\n{{ my_name }}\n{{ my_school }}\n{{ my_github }}";
}
