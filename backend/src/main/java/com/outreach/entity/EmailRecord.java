package com.outreach.entity;

import lombok.Data;

import java.time.LocalDateTime;

@Data
public class EmailRecord {
    private Integer id;
    private Integer contactId;
    private Integer templateId;
    private Integer resumeId;
    private Integer campaignId;
    private String subject;
    private String body;
    private String status;
    private Integer aiEnhanced;
    private String aiProvider;
    private String aiModel;
    private LocalDateTime sentAt;
    private LocalDateTime replyReceivedAt;
    private LocalDateTime followedUpAt;
    private String sendError;
    private String notes;
    private Integer feedbackScore;
    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;
    private LocalDateTime deliveryCheckedAt;
    private LocalDateTime replyCheckedAt;
    private Integer isFollowUp;
    private Integer parentRecordId;
    private String source;
    private Integer isDemo;

    /** Lowercase wire value of the status. */
    public String statusValue() {
        return status == null ? "draft" : status.toLowerCase();
    }
}
