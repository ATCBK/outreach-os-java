package com.outreach.web;

import com.outreach.common.ApiException;
import com.outreach.service.AppSettingsService;
import com.outreach.service.SmtpClientService;
import jakarta.mail.Transport;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/settings")
@RequiredArgsConstructor
public class SettingsController {
    private static final String NOT_CONFIGURED_MESSAGE = "请先填写发信邮箱与授权码";
    private static final String TEST_SUBJECT = "发邮件 测试邮件";
    private static final String TEST_BODY =
            "这是一封来自发邮件 的测试邮件。\n\n"
                    + "如果你收到这封邮件，说明 SMTP 发信配置可用。\n"
                    + "此邮件由你在设置页手动触发，不会发送给任何招聘方。";

    private final AppSettingsService settings;
    private final SmtpClientService smtp;

    @GetMapping("/email")
    public Map<String, Object> getEmail() {
        return settings.smtpPublic(settings.getEmailConfig());
    }

    @PutMapping("/email")
    public Map<String, Object> updateEmail(@RequestBody Map<String, Object> payload) {
        validateEmailUpdate(payload);
        Map<String, Object> cfg = settings.saveEmailConfig(payload);
        return settings.smtpPublic(cfg);
    }

    private void validateEmailUpdate(Map<String, Object> payload) {
        if (payload.get("port") instanceof Number n && (n.intValue() < 1 || n.intValue() > 65535)) {
            throw ApiException.unprocessable("port must be 1..65535");
        }
        if (payload.get("security") != null) {
            String sec = String.valueOf(payload.get("security"));
            if (!sec.equals("ssl") && !sec.equals("starttls")) {
                throw ApiException.unprocessable("security must be ssl or starttls");
            }
        }
        if (payload.get("daily_limit") instanceof Number n && (n.intValue() < 1 || n.intValue() > 1000)) {
            throw ApiException.unprocessable("daily_limit must be 1..1000");
        }
        if (payload.get("interval_seconds") instanceof Number n && (n.intValue() < 0 || n.intValue() > 86400)) {
            throw ApiException.unprocessable("interval_seconds must be 0..86400");
        }
    }

    @PostMapping("/email/test")
    public Map<String, Object> testEmail() {
        Map<String, Object> cfg = settings.getEmailConfig();
        Map<String, Object> out = new LinkedHashMap<>();
        if (!settings.smtpConfigured(cfg)) {
            out.put("ok", false);
            out.put("message", NOT_CONFIGURED_MESSAGE);
            return out;
        }
        Transport transport = null;
        try {
            transport = smtp.connect(cfg, 15);
            out.put("ok", true);
            out.put("message", "SMTP 登录成功");
            return out;
        } catch (Exception exc) {
            out.put("ok", false);
            out.put("message", smtp.friendlyError(exc, String.valueOf(cfg.get("password"))));
            return out;
        } finally {
            if (transport != null) {
                try { transport.close(); } catch (Exception ignored) { }
            }
        }
    }

    @PostMapping("/email/test-send")
    public Map<String, Object> testSend() {
        Map<String, Object> cfg = settings.getEmailConfig();
        Map<String, Object> out = new LinkedHashMap<>();
        if (!settings.smtpConfigured(cfg)) {
            out.put("ok", false);
            out.put("message", NOT_CONFIGURED_MESSAGE);
            return out;
        }
        try {
            smtp.sendMail(cfg, String.valueOf(cfg.get("sender")), TEST_SUBJECT, TEST_BODY, null, null, 20);
            out.put("ok", true);
            out.put("message", "测试邮件已发送到发信邮箱");
            return out;
        } catch (Exception exc) {
            out.put("ok", false);
            out.put("message", smtp.friendlyError(exc, String.valueOf(cfg.get("password"))));
            return out;
        }
    }

    @GetMapping("/ai")
    public Map<String, Object> getAi() {
        return settings.aiPublic(settings.getAiConfig());
    }

    @PutMapping("/ai")
    public Map<String, Object> updateAi(@RequestBody Map<String, Object> payload) {
        Map<String, Object> cfg = settings.saveAiConfig(payload);
        return settings.aiPublic(cfg);
    }
}
