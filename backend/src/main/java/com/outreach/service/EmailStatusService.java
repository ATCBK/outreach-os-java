package com.outreach.service;

import com.outreach.common.ApiException;
import com.outreach.entity.EmailRecord;

import java.time.LocalDateTime;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Set;

/** Port of services/email_status.py: derived views + checkbox transitions. */
public final class EmailStatusService {
    private EmailStatusService() {}

    public static final Set<String> DELIVERED = Set.of("sent", "delivered");
    public static final Set<String> NOT_DELIVERED = Set.of("undelivered", "bounced", "failed");
    public static final Set<String> REPLIED_STATUSES = Set.of("replied", "interview", "rejected");
    public static final Set<String> IN_FLIGHT = Set.of("queued", "sending");

    public static final Map<String, String> LABELS = new LinkedHashMap<>();
    static {
        LABELS.put("draft", "草稿");
        LABELS.put("generated", "已生成");
        LABELS.put("queued", "排队中");
        LABELS.put("sending", "发送中");
        LABELS.put("failed", "发送失败");
        LABELS.put("sent", "已发送");
        LABELS.put("delivered", "已投递");
        LABELS.put("undelivered", "未投递");
        LABELS.put("bounced", "退信");
        LABELS.put("replied", "已回复");
        LABELS.put("interview", "面试邀约");
        LABELS.put("rejected", "拒绝");
    }

    public static String norm(String status) {
        return status == null ? "" : status.toLowerCase();
    }

    public static String deliveryView(String status) {
        String s = norm(status);
        if (DELIVERED.contains(s) || REPLIED_STATUSES.contains(s)) return "delivered";
        if (NOT_DELIVERED.contains(s)) return "undelivered";
        if (IN_FLIGHT.contains(s)) return "pending";
        return "unchecked";
    }

    public static String replyView(String status) {
        String s = norm(status);
        if ("interview".equals(s)) return "interview";
        if ("rejected".equals(s)) return "rejected";
        if ("replied".equals(s)) return "replied";
        if (IN_FLIGHT.contains(s)) return "pending";
        return "none";
    }

    public static Map<String, Object> views(String status) {
        Map<String, Object> m = new LinkedHashMap<>();
        String s = norm(status);
        m.put("delivery_view", deliveryView(s));
        m.put("reply_view", replyView(s));
        m.put("status_label", LABELS.getOrDefault(s, s));
        return m;
    }

    public static class StatusTransitionException extends RuntimeException {
        public StatusTransitionException(String detail) { super(detail); }
    }

    public static void applyDelivery(EmailRecord record, String delivery, LocalDateTime now) {
        if (now == null) now = LocalDateTime.now();
        String current = norm(record.getStatus());
        switch (delivery) {
            case "delivered" -> {
                if (current.equals("draft") || current.equals("generated")) {
                    throw new StatusTransitionException("草稿或已生成的邮件还未发送，不能勾选投递状态");
                }
                if (current.equals("sending")) throw new StatusTransitionException("邮件正在发送中，请稍后再勾选");
                if (current.equals("queued")) throw new StatusTransitionException("邮件尚未发送，不能勾选投递状态");
                if (DELIVERED.contains(current)) {
                    if (record.getDeliveryCheckedAt() == null) record.setDeliveryCheckedAt(now);
                    return;
                }
                record.setStatus("delivered");
                record.setDeliveryCheckedAt(now);
                if (record.getSentAt() == null) record.setSentAt(now);
            }
            case "unchecked" -> {
                if (record.getDeliveryCheckedAt() == null) return;
                record.setDeliveryCheckedAt(null);
                if (current.equals("undelivered")) record.setStatus("sent");
            }
            case "undelivered" -> {
                if (current.equals("draft") || current.equals("generated")) {
                    throw new StatusTransitionException("草稿或已生成的邮件还未发送，不能勾选投递状态");
                }
                if (current.equals("sending")) throw new StatusTransitionException("邮件正在发送中，请稍后再勾选");
                if (IN_FLIGHT.contains(current)) throw new StatusTransitionException("排队中的邮件尚未发送，不能勾选投递状态");
                if (current.equals("undelivered")) {
                    if (record.getDeliveryCheckedAt() == null) record.setDeliveryCheckedAt(now);
                    return;
                }
                record.setStatus("undelivered");
                record.setDeliveryCheckedAt(now);
                record.setReplyReceivedAt(null);
                record.setReplyCheckedAt(null);
                if (record.getSentAt() == null) record.setSentAt(now);
            }
            case "clear" -> {
                if (record.getDeliveryCheckedAt() == null) return;
                record.setDeliveryCheckedAt(null);
                if (current.equals("undelivered")) record.setStatus("sent");
            }
            default -> throw new StatusTransitionException("未知的投递状态");
        }
    }

    public static void applyReply(EmailRecord record, String reply, LocalDateTime now) {
        if (now == null) now = LocalDateTime.now();
        String current = norm(record.getStatus());
        if ("none".equals(reply)) {
            record.setReplyCheckedAt(null);
            record.setReplyReceivedAt(null);
            if (REPLIED_STATUSES.contains(current)) {
                record.setStatus((record.getDeliveryCheckedAt() != null || current.equals("delivered")) ? "delivered" : "sent");
            }
            return;
        }
        if (!DELIVERED.contains(current)) {
            throw new StatusTransitionException("只有已投递的邮件才能勾选回复状态");
        }
        String target = switch (reply) {
            case "replied" -> "replied";
            case "interview" -> "interview";
            case "rejected" -> "rejected";
            default -> null;
        };
        if (target == null) throw new StatusTransitionException("未知的回复状态");
        record.setStatus(target);
        if (record.getReplyCheckedAt() == null) record.setReplyCheckedAt(now);
        if (record.getReplyReceivedAt() == null) record.setReplyReceivedAt(now);
    }
}
