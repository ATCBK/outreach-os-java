package com.outreach.entity;

import lombok.Data;

import java.time.LocalDateTime;

@Data
public class Campaign {
    private Integer id;
    private String name;
    private String status;
    private String templateIds;
    private String companyIds;
    private String abMode;
    private Integer dailyLimit;
    private Integer intervalSeconds;
    private Integer dryRun;
    private Integer resumeId;
    private String lastError;
    private LocalDateTime createdAt;
    private LocalDateTime startedAt;
    private LocalDateTime finishedAt;
    private String sendWindowStart;
    private String sendWindowEnd;
    private LocalDateTime scheduledStartAt;
    private Integer weekdaysOnly;

    public String statusValue() {
        return status == null ? "draft" : status.toLowerCase();
    }
}
