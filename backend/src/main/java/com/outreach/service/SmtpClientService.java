package com.outreach.service;

import com.outreach.common.Helpers;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import jakarta.mail.AuthenticationFailedException;
import jakarta.mail.Message;
import jakarta.mail.MessagingException;
import jakarta.mail.Session;
import jakarta.mail.Transport;
import jakarta.mail.internet.InternetAddress;
import jakarta.mail.internet.MimeBodyPart;
import jakarta.mail.internet.MimeMessage;
import jakarta.mail.internet.MimeMultipart;
import jakarta.mail.internet.MimeUtility;
import jakarta.mail.util.ByteArrayDataSource;
import java.io.File;
import java.nio.file.Files;
import java.util.Map;
import java.util.Properties;

/** Port of services/smtp_client.py using Jakarta Mail. */
@Service
@RequiredArgsConstructor
public class SmtpClientService {

    private static String str(Object v) { return v == null ? "" : String.valueOf(v); }

    private void requireConfig(Map<String, Object> cfg) {
        if (str(cfg.get("host")).isEmpty() || str(cfg.get("port")).isEmpty()) {
            throw new IllegalArgumentException("SMTP 服务器未配置");
        }
        if (str(cfg.get("sender")).isEmpty()) throw new IllegalArgumentException("发信邮箱未配置");
        if (str(cfg.get("password")).isEmpty()) throw new IllegalArgumentException("SMTP 授权码未配置");
    }

    private Session session(Map<String, Object> cfg, int timeoutSec) {
        String host = str(cfg.get("host")).trim();
        int port = Integer.parseInt(str(cfg.get("port")).trim());
        String security = str(cfg.get("security")).trim().toLowerCase();
        if (security.isEmpty()) security = "ssl";
        Properties props = new Properties();
        props.put("mail.smtp.host", host);
        props.put("mail.smtp.port", String.valueOf(port));
        props.put("mail.smtp.auth", "true");
        props.put("mail.smtp.connectiontimeout", String.valueOf(timeoutSec * 1000));
        props.put("mail.smtp.timeout", String.valueOf(timeoutSec * 1000));
        props.put("mail.smtp.writetimeout", String.valueOf(timeoutSec * 1000));
        if ("starttls".equals(security)) {
            props.put("mail.smtp.starttls.enable", "true");
            props.put("mail.smtp.starttls.required", "true");
        } else {
            props.put("mail.smtp.ssl.enable", "true");
            props.put("mail.smtp.ssl.trust", host);
        }
        return Session.getInstance(props);
    }

    /** Opens + authenticates a connection. Returns the Transport (caller closes). */
    public Transport connect(Map<String, Object> cfg, int timeoutSec) throws MessagingException {
        requireConfig(cfg);
        Session session = session(cfg, timeoutSec);
        Transport transport = session.getTransport("smtp");
        transport.connect(str(cfg.get("host")).trim(), Integer.parseInt(str(cfg.get("port")).trim()),
                str(cfg.get("sender")).trim(), str(cfg.get("password")));
        return transport;
    }

    public void sendMail(Map<String, Object> cfg, String toAddr, String subject, String body,
                         String attachmentPath, String attachmentName, int timeoutSec) throws Exception {
        if (!Helpers.isValidEmail(toAddr)) throw new IllegalArgumentException("收件邮箱格式不正确");
        requireConfig(cfg);
        Session session = session(cfg, timeoutSec);
        MimeMessage message = new MimeMessage(session);
        String sender = str(cfg.get("sender")).trim();
        String fromName = str(cfg.get("from_name")).trim();
        message.setFrom(fromName.isEmpty() ? new InternetAddress(sender) : new InternetAddress(sender, fromName, "UTF-8"));
        message.setRecipients(Message.RecipientType.TO, InternetAddress.parse(toAddr.trim()));
        message.setSubject(subject == null ? "" : subject, "UTF-8");

        MimeMultipart multipart = new MimeMultipart();
        MimeBodyPart textPart = new MimeBodyPart();
        textPart.setText(body == null ? "" : body, "UTF-8");
        multipart.addBodyPart(textPart);

        if (attachmentPath != null && !attachmentPath.isEmpty()) {
            File file = new File(attachmentPath);
            if (file.isFile()) {
                MimeBodyPart filePart = new MimeBodyPart();
                byte[] bytes = Files.readAllBytes(file.toPath());
                ByteArrayDataSource dataSource = new ByteArrayDataSource(bytes, "application/pdf");
                filePart.setDataHandler(new jakarta.activation.DataHandler(dataSource));
                String name = (attachmentName == null || attachmentName.isEmpty()) ? file.getName() : attachmentName;
                filePart.setFileName(MimeUtility.encodeText(name, "UTF-8", "B"));
                filePart.setHeader("Content-Disposition", "attachment");
                multipart.addBodyPart(filePart);
            }
        }
        message.setContent(multipart);
        message.saveChanges();

        Transport transport = session.getTransport("smtp");
        try {
            transport.connect(str(cfg.get("host")).trim(), Integer.parseInt(str(cfg.get("port")).trim()),
                    sender, str(cfg.get("password")));
            transport.sendMessage(message, message.getAllRecipients());
        } finally {
            try { transport.close(); } catch (Exception ignored) { }
        }
    }

    public String safeError(Throwable exc, String password) {
        String text = exc.getClass().getSimpleName() + ": " + (exc.getMessage() == null ? "" : exc.getMessage());
        if (password != null && !password.isEmpty()) text = text.replace(password, "***");
        text = text.replaceAll("\\s+", " ").trim();
        return text.length() > 300 ? text.substring(0, 300) : text;
    }

    public String friendlyError(Throwable exc, String password) {
        if (exc instanceof AuthenticationFailedException) {
            return "SMTP 登录失败，请检查发信邮箱与授权码";
        }
        if (exc instanceof java.net.ConnectException || exc instanceof java.net.UnknownHostException
                || exc instanceof java.net.SocketTimeoutException || exc instanceof jakarta.mail.MessagingException) {
            String msg = exc.getMessage() == null ? "" : exc.getMessage().toLowerCase();
            if (msg.contains("auth") || msg.contains("login") || msg.contains("535") || msg.contains("534")) {
                return "SMTP 登录失败，请检查发信邮箱与授权码";
            }
            return "无法连接 SMTP 服务器，请检查服务器、端口与安全方式";
        }
        return "SMTP 连接失败：" + safeError(exc, password);
    }
}
