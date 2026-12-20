package com.outreach.entity;

import lombok.Data;

import java.time.LocalDateTime;

@Data
public class AutomationRule {
    private Integer id;
    private String ruleType;
    private String scope;
    private String config;
    private Integer enabled;
    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;
}
