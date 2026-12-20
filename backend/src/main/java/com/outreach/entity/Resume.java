package com.outreach.entity;

import lombok.Data;

import java.time.LocalDateTime;

@Data
public class Resume {
    private Integer id;
    private String filename;
    private String filePath;
    private Integer fileSize;
    private String parsedData;
    private String fullName;
    private String email;
    private String phone;
    private String summary;
    private String skills;
    private String experience;
    private String education;
    private Integer isDemo;
    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;
}
