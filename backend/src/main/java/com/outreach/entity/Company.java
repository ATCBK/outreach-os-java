package com.outreach.entity;

import lombok.Data;

import java.time.LocalDateTime;

@Data
public class Company {
    private Integer id;
    private String name;
    private String website;
    private String email;
    private String city;
    private String description;
    private String fundingStage;
    private String companySize;
    private Integer priority;
    private String notes;
    private String source;
    private String analysis;
    private String category;
    private Integer isDemo;
    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;
}
