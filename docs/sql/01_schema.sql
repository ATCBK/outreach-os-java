-- 启程 Outreach OS — 01 建表脚本（MySQL 8.0+ / 9.0 实测）
-- 用法：mysql -u root -p < 01_schema.sql   （或先 CREATE DATABASE outreach_os DEFAULT CHARSET utf8mb4;）
-- 说明：本文件与 backend/src/main/resources/db/schema.sql 内容一致；
--       应用启动时若检测到 profile 表不存在，也会自动执行同一份脚本。

-- 启程 Outreach OS — MySQL 建表脚本
-- 字符集 utf8mb4；所有时间字段为本地时间 DATETIME；枚举存小写值。

SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

DROP TABLE IF EXISTS email_records;
DROP TABLE IF EXISTS campaigns;
DROP TABLE IF EXISTS automation_rules;
DROP TABLE IF EXISTS contacts;
DROP TABLE IF EXISTS companies;
DROP TABLE IF EXISTS email_templates;
DROP TABLE IF EXISTS resumes;
DROP TABLE IF EXISTS widgets;
DROP TABLE IF EXISTS profile;
DROP TABLE IF EXISTS app_settings;

SET FOREIGN_KEY_CHECKS = 1;

CREATE TABLE profile (
  id INT NOT NULL AUTO_INCREMENT,
  full_name VARCHAR(100) NOT NULL DEFAULT '',
  headline VARCHAR(200) NOT NULL DEFAULT '',
  email VARCHAR(100) NOT NULL DEFAULT '',
  phone VARCHAR(50) NOT NULL DEFAULT '',
  school VARCHAR(200) NOT NULL DEFAULT '',
  major VARCHAR(200) NOT NULL DEFAULT '',
  graduation_year VARCHAR(20) NOT NULL DEFAULT '',
  github_url VARCHAR(500) NOT NULL DEFAULT '',
  portfolio_url VARCHAR(500) NOT NULL DEFAULT '',
  signature TEXT NOT NULL,
  created_at DATETIME DEFAULT NULL,
  updated_at DATETIME DEFAULT NULL,
  PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE widgets (
  id INT NOT NULL AUTO_INCREMENT,
  widget_type VARCHAR(50) NOT NULL,
  title VARCHAR(200) NOT NULL DEFAULT '',
  subtitle VARCHAR(300) DEFAULT NULL,
  config JSON NOT NULL,
  position INT NOT NULL DEFAULT 0,
  span INT NOT NULL DEFAULT 4,
  visible TINYINT NOT NULL DEFAULT 1,
  created_at DATETIME DEFAULT NULL,
  updated_at DATETIME DEFAULT NULL,
  PRIMARY KEY (id),
  KEY ix_widgets_position (position),
  KEY ix_widgets_widget_type (widget_type)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE app_settings (
  id INT NOT NULL AUTO_INCREMENT,
  `key` VARCHAR(50) NOT NULL,
  value TEXT NOT NULL,
  updated_at DATETIME DEFAULT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY ix_app_settings_key (`key`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE resumes (
  id INT NOT NULL AUTO_INCREMENT,
  filename VARCHAR(255) NOT NULL,
  file_path VARCHAR(500) NOT NULL,
  file_size INT DEFAULT NULL,
  parsed_data JSON DEFAULT NULL,
  full_name VARCHAR(100) DEFAULT NULL,
  email VARCHAR(100) DEFAULT NULL,
  phone VARCHAR(50) DEFAULT NULL,
  summary TEXT DEFAULT NULL,
  skills JSON DEFAULT NULL,
  experience JSON DEFAULT NULL,
  education JSON DEFAULT NULL,
  is_demo TINYINT NOT NULL DEFAULT 0,
  created_at DATETIME DEFAULT NULL,
  updated_at DATETIME DEFAULT NULL,
  PRIMARY KEY (id),
  KEY ix_resumes_is_demo (is_demo)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE companies (
  id INT NOT NULL AUTO_INCREMENT,
  name VARCHAR(200) NOT NULL,
  website VARCHAR(500) DEFAULT NULL,
  email VARCHAR(200) DEFAULT NULL,
  city VARCHAR(100) DEFAULT NULL,
  description TEXT DEFAULT NULL,
  funding_stage VARCHAR(100) DEFAULT NULL,
  company_size VARCHAR(100) DEFAULT NULL,
  priority INT DEFAULT NULL,
  notes TEXT DEFAULT NULL,
  source VARCHAR(200) DEFAULT NULL,
  analysis JSON DEFAULT NULL,
  category VARCHAR(50) DEFAULT NULL,
  is_demo TINYINT NOT NULL DEFAULT 0,
  created_at DATETIME DEFAULT NULL,
  updated_at DATETIME DEFAULT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY ix_companies_name (name),
  KEY ix_companies_email (email),
  KEY ix_companies_city (city),
  KEY ix_companies_priority (priority),
  KEY ix_companies_category (category),
  KEY ix_companies_is_demo (is_demo)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE contacts (
  id INT NOT NULL AUTO_INCREMENT,
  name VARCHAR(100) NOT NULL,
  title VARCHAR(200) DEFAULT NULL,
  email VARCHAR(100) NOT NULL,
  phone VARCHAR(50) DEFAULT NULL,
  company VARCHAR(200) DEFAULT NULL,
  company_id INT DEFAULT NULL,
  company_website VARCHAR(500) DEFAULT NULL,
  linkedin_url VARCHAR(500) DEFAULT NULL,
  category VARCHAR(14) DEFAULT 'general',
  tags VARCHAR(500) DEFAULT NULL,
  notes TEXT DEFAULT NULL,
  merged_from TEXT DEFAULT NULL,
  last_contacted_at DATETIME DEFAULT NULL,
  is_demo TINYINT NOT NULL DEFAULT 0,
  created_at DATETIME DEFAULT NULL,
  updated_at DATETIME DEFAULT NULL,
  PRIMARY KEY (id),
  KEY ix_contacts_name (name),
  KEY ix_contacts_email (email),
  KEY ix_contacts_company (company),
  KEY ix_contacts_company_id (company_id),
  KEY ix_contacts_category (category),
  KEY ix_contacts_is_demo (is_demo),
  CONSTRAINT fk_contacts_company FOREIGN KEY (company_id) REFERENCES companies (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE email_templates (
  id INT NOT NULL AUTO_INCREMENT,
  name VARCHAR(100) NOT NULL,
  description TEXT DEFAULT NULL,
  strategy_type VARCHAR(1) DEFAULT NULL,
  template_type VARCHAR(20) NOT NULL DEFAULT 'initial',
  subject_template VARCHAR(500) NOT NULL,
  body_template TEXT NOT NULL,
  variables VARCHAR(1000) DEFAULT NULL,
  usage_count INT DEFAULT 0,
  success_rate INT DEFAULT 0,
  is_active TINYINT DEFAULT 1,
  created_at DATETIME DEFAULT NULL,
  updated_at DATETIME DEFAULT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY ix_email_templates_name (name),
  KEY ix_email_templates_strategy_type (strategy_type),
  KEY ix_email_templates_template_type (template_type)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE campaigns (
  id INT NOT NULL AUTO_INCREMENT,
  name VARCHAR(200) NOT NULL,
  status VARCHAR(9) NOT NULL DEFAULT 'draft',
  template_ids JSON NOT NULL,
  company_ids JSON NOT NULL,
  ab_mode VARCHAR(20) NOT NULL DEFAULT 'random',
  daily_limit INT NOT NULL DEFAULT 20,
  interval_seconds INT NOT NULL DEFAULT 45,
  dry_run TINYINT NOT NULL DEFAULT 1,
  resume_id INT DEFAULT NULL,
  last_error TEXT DEFAULT NULL,
  created_at DATETIME DEFAULT NULL,
  started_at DATETIME DEFAULT NULL,
  finished_at DATETIME DEFAULT NULL,
  send_window_start VARCHAR(5) DEFAULT NULL,
  send_window_end VARCHAR(5) DEFAULT NULL,
  scheduled_start_at DATETIME DEFAULT NULL,
  weekdays_only TINYINT NOT NULL DEFAULT 1,
  PRIMARY KEY (id),
  KEY ix_campaigns_status (status),
  CONSTRAINT fk_campaigns_resume FOREIGN KEY (resume_id) REFERENCES resumes (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE email_records (
  id INT NOT NULL AUTO_INCREMENT,
  contact_id INT NOT NULL,
  template_id INT DEFAULT NULL,
  resume_id INT DEFAULT NULL,
  campaign_id INT DEFAULT NULL,
  subject VARCHAR(500) NOT NULL,
  body TEXT NOT NULL,
  status VARCHAR(20) DEFAULT 'draft',
  ai_enhanced TINYINT DEFAULT 0,
  ai_provider VARCHAR(50) DEFAULT NULL,
  ai_model VARCHAR(100) DEFAULT NULL,
  sent_at DATETIME DEFAULT NULL,
  reply_received_at DATETIME DEFAULT NULL,
  followed_up_at DATETIME DEFAULT NULL,
  send_error TEXT DEFAULT NULL,
  notes TEXT DEFAULT NULL,
  feedback_score INT DEFAULT NULL,
  created_at DATETIME DEFAULT NULL,
  updated_at DATETIME DEFAULT NULL,
  delivery_checked_at DATETIME DEFAULT NULL,
  reply_checked_at DATETIME DEFAULT NULL,
  is_follow_up TINYINT NOT NULL DEFAULT 0,
  parent_record_id INT DEFAULT NULL,
  source VARCHAR(50) DEFAULT NULL,
  is_demo TINYINT NOT NULL DEFAULT 0,
  PRIMARY KEY (id),
  KEY ix_email_records_contact_id (contact_id),
  KEY ix_email_records_template_id (template_id),
  KEY ix_email_records_campaign_id (campaign_id),
  KEY ix_email_records_status (status),
  KEY ix_email_records_is_demo (is_demo),
  KEY ix_email_records_is_follow_up (is_follow_up),
  CONSTRAINT fk_email_records_contact FOREIGN KEY (contact_id) REFERENCES contacts (id),
  CONSTRAINT fk_email_records_template FOREIGN KEY (template_id) REFERENCES email_templates (id) ON DELETE SET NULL,
  CONSTRAINT fk_email_records_resume FOREIGN KEY (resume_id) REFERENCES resumes (id) ON DELETE SET NULL,
  CONSTRAINT fk_email_records_campaign FOREIGN KEY (campaign_id) REFERENCES campaigns (id) ON DELETE SET NULL,
  CONSTRAINT fk_email_records_parent FOREIGN KEY (parent_record_id) REFERENCES email_records (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE automation_rules (
  id INT NOT NULL AUTO_INCREMENT,
  rule_type VARCHAR(40) NOT NULL,
  scope VARCHAR(60) NOT NULL DEFAULT 'global',
  config JSON NOT NULL,
  enabled TINYINT NOT NULL DEFAULT 1,
  created_at DATETIME DEFAULT NULL,
  updated_at DATETIME DEFAULT NULL,
  PRIMARY KEY (id),
  KEY ix_automation_rules_rule_type (rule_type),
  KEY ix_automation_rules_scope (scope)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
