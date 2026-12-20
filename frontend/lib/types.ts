// Shared domain types. Mirrors backend schemas 1:1. IDs are integers.

export type StrategyType = "A" | "B" | "C" | "D" | "E" | "F";

export type ContactCategory =
  | "recruiter"
  | "hiring_manager"
  | "referral"
  | "general";

export type EmailStatus =
  | "draft"
  | "generated"
  | "queued"
  | "sending"
  | "sent"
  | "delivered"
  | "undelivered"
  | "replied"  | "interview"
  | "bounced"
  | "rejected"
  | "failed";

export interface Profile {
  full_name: string;
  headline: string;
  email: string;
  phone: string;
  school: string;
  major: string;
  graduation_year: string;
  github_url: string;
  portfolio_url: string;
  signature: string;
  updated_at?: string | null;
}

export interface Resume {
  id: number;
  filename: string;
  file_path: string;
  file_size?: number | null;
  parsed_data?: Record<string, unknown> | null;
  full_name?: string | null;
  email?: string | null;
  phone?: string | null;
  summary?: string | null;
  skills?: string[] | null;
  experience?: Array<Record<string, unknown>> | null;
  education?: Array<Record<string, unknown>> | null;
  created_at: string;
  updated_at?: string | null;
}

export interface ResumeListItem {
  id: number;
  filename: string;
  full_name?: string | null;
  email?: string | null;
  created_at: string;
}

export interface Contact {
  id: number;
  name: string;
  title?: string | null;
  email: string;
  phone?: string | null;
  company?: string | null;
  company_website?: string | null;
  linkedin_url?: string | null;
  category: ContactCategory;
  tags?: string | null;
  notes?: string | null;
  is_demo?: boolean;
  created_at: string;
  updated_at?: string | null;
}

export interface ContactStats {
  total: number;
  by_category: Record<string, number>;
  top_companies: Array<{ company: string; count: number }>;
  companies?: number;
}

export interface EmailTemplateSummary {
  id: number;
  name: string;
  strategy_type: StrategyType;
  usage_count: number;
  success_rate: number;
  is_active: boolean;
  bulk_ready?: boolean;
  template_type?: TemplateType;
}

export interface EmailTemplate extends EmailTemplateSummary {
  description?: string | null;
  subject_template: string;
  body_template: string;
  variables?: string | null;
  created_at: string;
  updated_at?: string | null;
}

export interface EmailRecord {
  id: number;
  contact_id: number;
  campaign_id?: number | null;
  send_error?: string | null;
  template_id?: number | null;
  resume_id?: number | null;
  subject: string;
  body: string;
  notes?: string | null;
  status: EmailStatus;
  ai_enhanced: boolean;
  ai_provider?: string | null;
  ai_model?: string | null;
  sent_at?: string | null;
  reply_received_at?: string | null;
  followed_up_at?: string | null;
  feedback_score?: number | null;
  created_at: string;
  updated_at?: string | null;
}

export interface EmailRecordListItem extends RecordViews {
  id: number;
  contact_id: number;
  campaign_id?: number | null;
  send_error?: string | null;
  contact_name?: string | null;
  contact_company?: string | null;
  contact_email?: string | null;
  contact_title?: string | null;
  body?: string | null;
  template_id?: number | null;
  template_name?: string | null;
  template_strategy?: StrategyType | null;
  template_type?: TemplateType | null;
  subject: string;
  status: EmailStatus;
  ai_enhanced?: boolean;
  is_follow_up?: boolean;
  parent_record_id?: number | null;
  source?: string | null;
  is_demo?: boolean;
  delivery_checked_at?: string | null;
  reply_checked_at?: string | null;
  created_at: string;
  sent_at?: string | null;
  reply_received_at?: string | null;
  followed_up_at?: string | null;
  follow_up_due?: boolean;
}

export interface EmailRecordDetail extends EmailRecord, Partial<RecordViews> {
  contact_name?: string | null;
  contact_company?: string | null;
  contact_email?: string | null;
  template_name?: string | null;
  template_type?: TemplateType | null;
  is_follow_up?: boolean;
  parent_record_id?: number | null;
  source?: string | null;
  is_demo?: boolean;
  delivery_checked_at?: string | null;
  reply_checked_at?: string | null;
  follow_up_due?: boolean;
}

export interface EmailStats {
  total: number;
  by_status: Record<string, number>;
  ai_enhanced_count: number;
  ai_enhancement_rate: number;
  success_rate: number;
  positive_feedback_count: number;
  sent_ever: number;
  replied_ever: number;
  reply_rate: number;
}

export interface GeneratedEmail {
  subject: string;
  body: string;
  template_used?: string | null;
  ai_enhanced: boolean;
  ai_provider?: string | null;
}

export interface Paginated<T> {
  items: T[];
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
  has_next: boolean;
  has_prev: boolean;
}

export interface WidgetConfigField {
  key: string;
  label: string;
  type: "text" | "textarea" | "number" | "date" | "select" | "url";
  placeholder?: string;
  options?: Array<{ value: string; label: string }>;
  min?: number;
  max?: number;
}

export interface WidgetInstance {
  id: number;
  widget_type: string;
  title: string;
  subtitle?: string | null;
  config: Record<string, unknown>;
  position: number;
  span: number;
  visible: boolean;
  created_at: string;
  updated_at?: string | null;
}

export interface WidgetCatalogItem {
  type: string;
  name: string;
  description: string;
  category: "core" | "pipeline" | "diy";
  icon: string;
  default_title: string;
  default_span: number;
  default_config: Record<string, unknown>;
  config_fields: WidgetConfigField[];
}

export interface DashboardStats {
  resumes: number;
  contacts: number;
  emails_total: number;
  drafts: number;
  sent: number;
  replied: number;
  reply_rate: number;
  followups_due: number;
  companies: number;
  templates: number;
}

export interface ActivityItem {
  id: string;
  type:
    | "resume_upload"
    | "contact_added"
    | "email_created"
    | "email_sent"
    | "email_replied";
  description: string;
  timestamp: string;
}

export interface EmailSnapshotItem {
  id: number;
  contact_id: number;
  contact_name?: string | null;
  contact_company?: string | null;
  subject: string;
  status: EmailStatus;
  created_at: string;
  sent_at?: string | null;
  follow_up_due: boolean;
}

export interface ContactSnapshotItem {
  id: number;
  name: string;
  company?: string | null;
  title?: string | null;
  category: ContactCategory;
  created_at: string;
}

export interface ResumeSnapshotItem {
  id: number;
  filename: string;
  full_name?: string | null;
  created_at: string;
}

export interface WeeklyActivityPoint {
  date: string;
  label: string;
  created: number;
  sent: number;
}

export interface DashboardSnapshot {
  stats: DashboardStats;
  weekly_activity: WeeklyActivityPoint[];
  recent_activity: ActivityItem[];
  recent_emails: EmailSnapshotItem[];
  followups: EmailSnapshotItem[];
  strategy_mix: Array<{
    strategy: StrategyType | "unspecified";
    count: number;
  }>;
  recent_contacts: ContactSnapshotItem[];
  resumes: ResumeSnapshotItem[];
  generated_at: string;
}

export interface AIProvider {
  name: string;
  model: string;
  configured: boolean;
}

export interface AIProvidersResponse {
  providers: AIProvider[];
  default: string;
}

export interface StrategyRecommendation {
  strategy: StrategyType;
  confidence: number;
  reason: string;
}


// ---------------------------------------------------------------------------
// V4: company library, campaigns, A/B testing, sender settings
// ---------------------------------------------------------------------------

export interface Company {
  id: number;
  name: string;
  website?: string | null;
  email?: string | null;
  city?: string | null;
  description?: string | null;
  funding_stage?: string | null;
  company_size?: string | null;
  priority?: number | null;
  notes?: string | null;
  source?: string | null;
  analysis?: CompanyAnalysis | null;
  created_at: string;
  updated_at?: string | null;
}

export interface CompanyAnalysis {
  match_level?: "高" | "中" | "低" | string;
  reason?: string;
  highlights?: string[];
  angle?: string;
  ai_used?: boolean;
  analyzed_at?: string;
}

export interface CompanyStats {
  total: number;
  with_email: number;
  cities: Array<{ city: string; count: number }>;
  priorities: Array<{ priority: number; count: number }>;
}

export interface CompanyImportResult {
  imported: number;
  updated: number;
  skipped: number;
  total: number;
}

export type CampaignStatus =
  | "draft"
  | "prepared"
  | "running"
  | "paused"
  | "completed"
  | "failed"
  | "cancelled";

export type AbMode = "random" | "round_robin" | "weighted" | "explore";

export interface CampaignCounts {
  total: number;
  queued: number;
  sending: number;
  sent: number;
  replied: number;
  interview: number;
  failed: number;
  generated: number;
}

export interface CampaignVariant {
  template_id: number;
  name: string;
  strategy_type: StrategyType | null;
  sent: number;
  replied: number;
  interview: number;
  reply_rate: number;
  interview_rate: number;
}

export interface Campaign {
  id: number;
  name: string;
  status: CampaignStatus;
  template_ids: number[];
  company_ids: number[];
  ab_mode: AbMode;
  daily_limit: number;
  interval_seconds: number;
  dry_run: boolean;
  resume_id?: number | null;
  last_error?: string | null;
  created_at: string;
  started_at?: string | null;
  finished_at?: string | null;
  counts?: CampaignCounts;
  variants?: CampaignVariant[];
}

export interface EmailSettings {
  sender: string;
  host: string;
  port: number;
  security: "ssl" | "starttls";
  from_name: string;
  has_password: boolean;
  daily_limit: number;
  interval_seconds: number;
  configured: boolean;
}

export interface AISettings {
  base_url: string;
  model: string;
  has_api_key: boolean;
  provider: string;
}

export interface CampaignPrepareResult {
  prepared: number;
  skipped: number;
  failed: number;
  total: number;
}

// ---------------------------------------------------------------------------
// V6: derived views, automation rules, significance, duplicates, export
// ---------------------------------------------------------------------------

export type TemplateType = "initial" | "follow_up";

export type DeliveryView = "delivered" | "undelivered" | "unchecked" | "pending";
export type ReplyView = "interview" | "rejected" | "replied" | "none" | "pending";

export interface RecordViews {
  delivery_view: DeliveryView;
  reply_view: ReplyView;
  status_label: string;
}

export interface DuplicateContact {
  id: number;
  name: string;
  company?: string | null;
  category: ContactCategory;
  email?: string;
  is_demo?: boolean;
  created_at?: string;
}

export interface DuplicateGroup {
  email: string;
  count: number;
  contacts: DuplicateContact[];
}

export interface SimilarGroup {
  name: string;
  company?: string | null;
  reason: string;
  contacts: DuplicateContact[];
}

export interface DuplicatesResponse {
  by_email: DuplicateGroup[];
  similar: SimilarGroup[];
}

export interface ContactImportResult {
  created: number;
  updated: number;
  skipped: number;
  errors: Array<{ row: number; reason: string; email?: string }>;
  error_count: number;
}

export interface MergeResult {
  contact_id: number;
  merged_ids: number[];
  moved_records: number;
  contact: Contact;
}

export type RuleType = "follow_up" | "send_window" | "daily_limit" | "significance";

export interface RuleConfig {
  delay_days?: number;
  count_mode?: "natural" | "business";
  max_follow_ups?: number;
  template_id?: number | null;
  start?: string;
  end?: string;
  weekdays_only?: boolean;
  daily_limit?: number;
  alpha?: number;
  enabled?: boolean;
}

export interface AutomationRule {
  id: number;
  rule_type: RuleType;
  scope: string;
  config: RuleConfig;
  enabled: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface AutomationRulesResponse {
  rules: AutomationRule[];
  defaults: Record<RuleType, RuleConfig>;
  resolved: Record<RuleType, RuleConfig>;
}

export interface SignificanceVariant {
  template_id: number;
  name: string;
  sent: number;
  replied: number;
  reply_rate: number;
}

export interface SignificanceResult {
  alpha: number;
  total_sent: number;
  total_replied: number;
  variants: SignificanceVariant[];
  z: number | null;
  p_value: number | null;
  significant: boolean | null;
  leader: SignificanceVariant | null;
  message: string;
}

export type ExportType = "emails" | "contacts" | "companies" | "resumes";

export interface BootstrapResponse {
  api_token: string;
  schema_revision?: string;
  features?: Record<string, boolean>;
  rules?: Record<string, RuleConfig>;
}
