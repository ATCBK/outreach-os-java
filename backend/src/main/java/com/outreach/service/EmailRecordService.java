package com.outreach.service;

import com.outreach.entity.EmailRecord;
import com.outreach.entity.Resume;
import com.outreach.mapper.ContactMapper;
import com.outreach.mapper.EmailRecordMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/** Port of services/email_status.py views + transitions with mapper persistence. */
@Service
@RequiredArgsConstructor
public class EmailRecordService {
    private final EmailRecordMapper recordMapper;
    private final ContactMapper contactMapper;

    public EmailRecord requireRecord(int id) {
        EmailRecord r = recordMapper.selectById(id);
        if (r == null) throw com.outreach.common.ApiException.notFound("Email record not found");
        return r;
    }

    public EmailRecord persistDelivery(EmailRecord record, String delivery) {
        try {
            EmailStatusService.applyDelivery(record, delivery, LocalDateTime.now());
        } catch (EmailStatusService.StatusTransitionException ex) {
            throw com.outreach.common.ApiException.conflict(ex.getMessage());
        }
        Map<String, Object> fields = new LinkedHashMap<>();
        fields.put("status", record.statusValue());
        fields.put("delivery_checked_at", record.getDeliveryCheckedAt());
        fields.put("reply_checked_at", record.getReplyCheckedAt());
        fields.put("reply_received_at", record.getReplyReceivedAt());
        fields.put("sent_at", record.getSentAt());
        fields.put("updated_at", LocalDateTime.now());
        recordMapper.updateSelective(record.getId(), fields);
        return recordMapper.selectById(record.getId());
    }

    public EmailRecord persistReply(EmailRecord record, String reply) {
        try {
            EmailStatusService.applyReply(record, reply, LocalDateTime.now());
        } catch (EmailStatusService.StatusTransitionException ex) {
            throw com.outreach.common.ApiException.conflict(ex.getMessage());
        }
        Map<String, Object> fields = new LinkedHashMap<>();
        fields.put("status", record.statusValue());
        fields.put("reply_checked_at", record.getReplyCheckedAt());
        fields.put("reply_received_at", record.getReplyReceivedAt());
        fields.put("delivery_checked_at", record.getDeliveryCheckedAt());
        fields.put("updated_at", LocalDateTime.now());
        recordMapper.updateSelective(record.getId(), fields);
        return recordMapper.selectById(record.getId());
    }
}
