package com.outreach.entity;

import lombok.Data;

import java.time.LocalDateTime;

@Data
public class Profile {
    private Integer id;
    private String fullName;
    private String headline;
    private String email;
    private String phone;
    private String school;
    private String major;
    private String graduationYear;
    private String githubUrl;
    private String portfolioUrl;
    private String signature;
    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;
}
