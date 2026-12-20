package com.outreach.entity;

import lombok.Data;

import java.time.LocalDateTime;

@Data
public class EmailTemplate {
    private Integer id;
    private String name;
    private String description;
    private String strategyType;
    private String subjectTemplate;
    private String bodyTemplate;
    private String variables;
    private Integer usageCount;
    private Integer successRate;
    private Integer isActive;
    private String templateType;
    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;
}
