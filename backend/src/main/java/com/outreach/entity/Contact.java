package com.outreach.entity;

import lombok.Data;

import java.time.LocalDateTime;

@Data
public class Contact {
    private Integer id;
    private String name;
    private String title;
    private String email;
    private String phone;
    private String company;
    private Integer companyId;
    private String companyWebsite;
    private String linkedinUrl;
    private String category;
    private String tags;
    private String notes;
    private String mergedFrom;
    private LocalDateTime lastContactedAt;
    private Integer isDemo;
    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;

    public String categoryValue() {
        return category == null ? "general" : category.toLowerCase();
    }
}
