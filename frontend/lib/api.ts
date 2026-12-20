import type {
  AISettings,
  AIProvidersResponse,
  AutomationRule,
  AutomationRulesResponse,
  BootstrapResponse,
  Campaign,
  CampaignPrepareResult,
  Company,
  CompanyAnalysis,
  CompanyImportResult,
  CompanyStats,
  Contact,
  ContactImportResult,
  ContactStats,
  DashboardSnapshot,
  DashboardStats,
  DuplicatesResponse,
  EmailRecord,
  EmailRecordDetail,
  EmailRecordListItem,
  EmailSettings,
  EmailStats,
  EmailTemplate,
  EmailTemplateSummary,
  ExportType,
  GeneratedEmail,
  MergeResult,
  Paginated,
  Profile,
  Resume,
  ResumeListItem,
  RuleConfig,
  RuleType,
  SignificanceResult,
  StrategyRecommendation,
  StrategyType,
  TemplateType,
  WidgetCatalogItem,
  WidgetInstance,
} from "./types";

export const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8001";

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

async function parseError(response: Response): Promise<string> {
  try {
    const data = await response.json();
    if (typeof data?.detail === "string") return data.detail;
    if (Array.isArray(data?.detail)) {
      return data.detail
        .map((item: { msg?: string }) => item?.msg)
        .filter(Boolean)
        .join("；");
    }
    return `请求失败（${response.status}）`;
  } catch {
    return `请求失败（${response.status}）`;
  }
}

// The backend requires X-Api-Token on every state-changing request. The
// token is issued by GET /api/bootstrap (GET is open so the page can boot).
let apiToken: string | null = null;
let tokenRequest: Promise<string> | null = null;

export async function ensureApiToken(): Promise<string> {
  if (apiToken !== null) return apiToken;
  if (!tokenRequest) {
    tokenRequest = fetch(`${API_BASE_URL}/api/bootstrap`)
      .then((response) => (response.ok ? response.json() : null))
      .then((data) => {
        apiToken = typeof data?.api_token === "string" ? data.api_token : "";
        return apiToken as string;
      })
      .catch(() => {
        apiToken = "";
        return "";
      })
      .finally(() => {
        tokenRequest = null;
      });
  }
  return tokenRequest;
}

const UNSAFE_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);

async function request<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const isFormData =
    typeof FormData !== "undefined" && options.body instanceof FormData;
  const method = (options.method || "GET").toUpperCase();
  const token = UNSAFE_METHODS.has(method) ? await ensureApiToken() : null;
  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers: {
      ...(isFormData ? {} : { "Content-Type": "application/json" }),
      ...(token ? { "X-Api-Token": token } : {}),
      ...(options.headers || {}),
    },
  });

  // A stale token (DB reset) is recovered once by refetching bootstrap.
  if (response.status === 401 && UNSAFE_METHODS.has(method)) {
    apiToken = null;
    const fresh = await ensureApiToken();
    const retry = await fetch(`${API_BASE_URL}${path}`, {
      ...options,
      headers: {
        ...(isFormData ? {} : { "Content-Type": "application/json" }),
        ...(fresh ? { "X-Api-Token": fresh } : {}),
        ...(options.headers || {}),
      },
    });
    if (!retry.ok) throw new ApiError(await parseError(retry), retry.status);
    if (retry.status === 204) return undefined as T;
    return (await retry.json()) as T;
  }

  if (!response.ok) {
    throw new ApiError(await parseError(response), response.status);
  }
  if (response.status === 204) {
    return undefined as T;
  }
  return (await response.json()) as T;
}

function query(params?: Record<string, string | number | boolean | undefined>) {
  if (!params) return "";
  const search = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== "" && value !== null) {
      search.set(key, String(value));
    }
  });
  const text = search.toString();
  return text ? `?${text}` : "";
}

export const api = {
  health: () => request<{ status: string }>("/health"),

  bootstrap: async (): Promise<BootstrapResponse> => {
    const response = await fetch(`${API_BASE_URL}/api/bootstrap`);
    if (!response.ok) throw new ApiError(await parseError(response), response.status);
    const data = (await response.json()) as BootstrapResponse;
    if (typeof data?.api_token === "string") apiToken = data.api_token;
    return data;
  },

  /** Browser download via an authenticated request (token is required). */
  download: async (
    exportType: ExportType,
    format: "csv" | "json" = "csv",
    includeDemo = false,
  ) => {
    const response = await fetch(
      `${API_BASE_URL}/api/export/${exportType}${query({ format, include_demo: includeDemo })}`,
    );
    if (!response.ok) throw new ApiError(await parseError(response), response.status);
    const blob = await response.blob();
    const disposition = response.headers.get("Content-Disposition") || "";
    const utf8 = /filename\*=UTF-8''([^;]+)/i.exec(disposition);
    const plain = /filename="([^"]+)"/i.exec(disposition);
    const filename = utf8
      ? decodeURIComponent(utf8[1])
      : plain
        ? plain[1]
        : `export-${exportType}.${format}`;
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = filename;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
    return filename;
  },

  automationRules: {
    list: () => request<AutomationRulesResponse>("/api/automation-rules"),
    upsert: (payload: {
      rule_type: RuleType;
      scope: string;
      config: RuleConfig;
      enabled: boolean;
    }) =>
      request<AutomationRule>("/api/automation-rules", {
        method: "PUT",
        body: JSON.stringify(payload),
      }),
    remove: (id: number) =>
      request<void>(`/api/automation-rules/${id}`, { method: "DELETE" }),
  },

  profile: {
    get: () => request<Profile>("/api/profile"),
    update: (data: Partial<Profile>) =>
      request<Profile>("/api/profile", {
        method: "PUT",
        body: JSON.stringify(data),
      }),
  },

  resumes: {
    list: (limit = 100) =>
      request<ResumeListItem[]>(`/api/resumes${query({ limit })}`),
    get: (id: number) => request<Resume>(`/api/resumes/${id}`),
    upload: async (file: File, onProgress?: (percent: number) => void) => {
      // fetch has no upload progress; keep the hook for UI compatibility.
      onProgress?.(10);
      const formData = new FormData();
      formData.append("file", file);
      onProgress?.(35);
      const result = await request<Resume>("/api/resumes", {
        method: "POST",
        body: formData,
      });
      onProgress?.(100);
      return result;
    },
    update: (id: number, data: Partial<Resume>) =>
      request<Resume>(`/api/resumes/${id}`, {
        method: "PUT",
        body: JSON.stringify(data),
      }),
    reparse: (id: number, useAi = true) =>
      request<Resume>(
        `/api/resumes/${id}/reparse${query({ use_ai: useAi })}`,
        { method: "POST" },
      ),
    delete: (id: number) =>
      request<void>(`/api/resumes/${id}`, { method: "DELETE" }),
  },

  contacts: {
    list: (params?: {
      page?: number;
      page_size?: number;
      search?: string;
      category?: string;
    }) => request<Paginated<Contact>>(`/api/contacts${query(params)}`),
    get: (id: number) => request<Contact>(`/api/contacts/${id}`),
    create: (data: {
      name: string;
      email: string;
      title?: string;
      phone?: string;
      company?: string;
      company_website?: string;
      linkedin_url?: string;
      category?: string;
      tags?: string;
      notes?: string;
    }) =>
      request<Contact>("/api/contacts", {
        method: "POST",
        body: JSON.stringify(data),
      }),
    update: (id: number, data: Partial<Contact>) =>
      request<Contact>(`/api/contacts/${id}`, {
        method: "PUT",
        body: JSON.stringify(data),
      }),
    delete: (id: number) =>
      request<void>(`/api/contacts/${id}`, { method: "DELETE" }),
    stats: () => request<ContactStats>("/api/contacts/stats/summary"),
    duplicates: () => request<DuplicatesResponse>("/api/contacts/duplicates"),
    merge: (keepId: number, mergeIds: number[]) =>
      request<MergeResult>("/api/contacts/merge", {
        method: "POST",
        body: JSON.stringify({ keep_id: keepId, merge_ids: mergeIds }),
      }),
    importFile: async (file: File) => {
      const formData = new FormData();
      formData.append("file", file);
      return request<ContactImportResult>("/api/contacts/import", {
        method: "POST",
        body: formData,
      });
    },
  },

  templates: {
    list: (params?: {
      template_type?: TemplateType | "all";
      is_active?: boolean;
      strategy_type?: StrategyType;
    }) =>
      request<EmailTemplateSummary[]>(`/api/templates${query(params)}`),
    get: (id: number) => request<EmailTemplate>(`/api/templates/${id}`),
    create: (data: {
      name: string;
      strategy_type: StrategyType;
      template_type?: TemplateType;
      subject_template: string;
      body_template: string;
      description?: string;
      variables?: string;
      is_active?: boolean;
    }) =>
      request<EmailTemplate>("/api/templates", {
        method: "POST",
        body: JSON.stringify(data),
      }),
    update: (id: number, data: Partial<EmailTemplate>) =>
      request<EmailTemplate>(`/api/templates/${id}`, {
        method: "PUT",
        body: JSON.stringify(data),
      }),
    delete: (id: number) =>
      request<void>(`/api/templates/${id}`, { method: "DELETE" }),
    initDefaults: () =>
      request<{ message: string; count: number }>("/api/templates/init-defaults", {
        method: "POST",
      }),
  },

  emails: {
    generate: (payload: {
      contact_id: number;
      template_id?: number;
      resume_id?: number;
      strategy_type?: StrategyType;
      custom_variables?: Record<string, string>;
      use_ai_enhancement?: boolean;
    }) =>
      request<GeneratedEmail>("/api/emails/generate", {
        method: "POST",
        body: JSON.stringify({
          use_ai_enhancement: false,
          ...payload,
        }),
      }),
    records: (params?: {
      page?: number;
      page_size?: number;
      status?: string;
      contact_id?: number;
      campaign_id?: number;
      q?: string;
      delivery?: "delivered" | "undelivered" | "unchecked";
      reply?: "replied" | "interview" | "rejected" | "none";
      include_demo?: boolean;
    }) => request<Paginated<EmailRecordListItem>>(`/api/emails/records${query(params)}`),
    record: (id: number) => request<EmailRecordDetail>(`/api/emails/records/${id}`),
    updateDelivery: (
      id: number,
      status: "delivered" | "undelivered" | "clear",
    ) =>
      request<EmailRecordListItem>(
        `/api/emails/records/${id}/delivery`,
        { method: "PATCH", body: JSON.stringify({ status }) },
      ),
    updateReply: (
      id: number,
      status: "replied" | "interview" | "rejected" | "none",
    ) =>
      request<EmailRecordListItem>(`/api/emails/records/${id}/reply`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      }),
    createRecord: (payload: {
      contact_id: number;
      template_id?: number;
      resume_id?: number;
      subject: string;
      body: string;
      notes?: string;
    }) =>
      request<EmailRecord>("/api/emails/records", {
        method: "POST",
        body: JSON.stringify(payload),
      }),
    updateRecord: (
      id: number,
      payload: {
        status?: string;
        subject?: string;
        body?: string;
        notes?: string;
        feedback_score?: number;
        sent_at?: string;
        reply_received_at?: string;
      },
    ) =>
      request<EmailRecord>(`/api/emails/records/${id}`, {
        method: "PUT",
        body: JSON.stringify(payload),
      }),
    markSent: (id: number) =>
      request<EmailRecord>(`/api/emails/records/${id}/mark-sent`, {
        method: "POST",
      }),
    markFollowedUp: (id: number) =>
      request<EmailRecord>(`/api/emails/records/${id}/mark-followed-up`, {
        method: "POST",
      }),
    deleteRecord: (id: number) =>
      request<void>(`/api/emails/records/${id}`, { method: "DELETE" }),
    stats: () => request<EmailStats>("/api/emails/stats/summary"),
  },

  ai: {
    recommendStrategy: (contactId: number) =>
      request<StrategyRecommendation>("/api/ai/recommend-strategy", {
        method: "POST",
        body: JSON.stringify({ contact_id: contactId }),
      }),
    providers: () => request<AIProvidersResponse>("/api/ai/providers"),
  },

  dashboard: {
    snapshot: () => request<DashboardSnapshot>("/api/dashboard/snapshot"),
    stats: () => request<DashboardStats>("/api/dashboard/stats"),
  },

  widgets: {
    list: () =>
      request<{ items: WidgetInstance[] }>("/api/widgets"),
    catalog: () =>
      request<{ items: WidgetCatalogItem[] }>("/api/widgets/catalog"),
    create: (payload: {
      widget_type: string;
      title?: string;
      span?: number;
      config?: Record<string, unknown>;
    }) =>
      request<WidgetInstance>("/api/widgets", {
        method: "POST",
        body: JSON.stringify(payload),
      }),
    update: (
      id: number,
      payload: {
        title?: string;
        span?: number;
        subtitle?: string;
        config?: Record<string, unknown>;
        visible?: boolean;
      },
    ) =>
      request<WidgetInstance>(`/api/widgets/${id}`, {
        method: "PUT",
        body: JSON.stringify(payload),
      }),
    remove: (id: number) =>
      request<void>(`/api/widgets/${id}`, { method: "DELETE" }),
    reorder: (ids: number[]) =>
      request<{ items: WidgetInstance[] }>("/api/widgets/reorder", {
        method: "PUT",
        body: JSON.stringify({ ids }),
      }),
  },


  companies: {
    list: (params?: {
      page?: number;
      page_size?: number;
      search?: string;
      city?: string;
      priority?: number;
      has_email?: boolean;
    }) => request<Paginated<Company>>(`/api/companies${query(params)}`),
    stats: () => request<CompanyStats>("/api/companies/stats"),
    create: (data: {
      name: string;
      email?: string;
      website?: string;
      city?: string;
      description?: string;
      funding_stage?: string;
      company_size?: string;
      priority?: number;
      notes?: string;
    }) =>
      request<Company>("/api/companies", {
        method: "POST",
        body: JSON.stringify(data),
      }),
    update: (id: number, data: Partial<Company>) =>
      request<Company>(`/api/companies/${id}`, {
        method: "PUT",
        body: JSON.stringify(data),
      }),
    remove: (id: number) =>
      request<void>(`/api/companies/${id}`, { method: "DELETE" }),
    importFile: async (file: File) => {
      const formData = new FormData();
      formData.append("file", file);
      return request<CompanyImportResult>("/api/companies/import", {
        method: "POST",
        body: formData,
      });
    },
    analyze: (id: number) =>
      request<{ company: Company; analysis: CompanyAnalysis }>(
        `/api/companies/${id}/analyze`,
        { method: "POST" },
      ),
  },

  campaigns: {
    list: () => request<Campaign[]>("/api/campaigns"),
    get: (id: number) => request<Campaign>(`/api/campaigns/${id}`),
    create: (data: {
      name: string;
      company_ids: number[];
      template_ids: number[];
      ab_mode: string;
      daily_limit: number;
      interval_seconds: number;
      dry_run: boolean;
      resume_id?: number;
    }) =>
      request<Campaign>("/api/campaigns", {
        method: "POST",
        body: JSON.stringify(data),
      }),
    update: (id: number, data: Partial<Campaign>) =>
      request<Campaign>(`/api/campaigns/${id}`, {
        method: "PUT",
        body: JSON.stringify(data),
      }),
    remove: (id: number) =>
      request<void>(`/api/campaigns/${id}`, { method: "DELETE" }),
    prepare: (id: number) =>
      request<CampaignPrepareResult>(`/api/campaigns/${id}/prepare`, {
        method: "POST",
      }),
    start: (id: number) =>
      request<Campaign>(`/api/campaigns/${id}/start`, { method: "POST" }),
    pause: (id: number) =>
      request<Campaign>(`/api/campaigns/${id}/pause`, { method: "POST" }),
    resume: (id: number) =>
      request<Campaign>(`/api/campaigns/${id}/resume`, { method: "POST" }),
    retryFailed: (id: number) =>
      request<Campaign>(`/api/campaigns/${id}/retry-failed`, {
        method: "POST",
      }),
    significance: (id: number) =>
      request<SignificanceResult>(`/api/campaigns/${id}/significance`, {
        method: "POST",
      }),
    records: (
      id: number,
      params?: { page?: number; page_size?: number; status?: string },
    ) =>
      request<Paginated<EmailRecordListItem>>(
        `/api/campaigns/${id}/records${query(params)}`,
      ),
  },

  settings: {
    email: {
      get: () => request<EmailSettings>("/api/settings/email"),
      update: (data: Partial<EmailSettings> & { password?: string }) =>
        request<EmailSettings>("/api/settings/email", {
          method: "PUT",
          body: JSON.stringify(data),
        }),
      test: () =>
        request<{ ok: boolean; message: string }>("/api/settings/email/test", {
          method: "POST",
        }),
      testSend: () =>
        request<{ ok: boolean; message: string }>(
          "/api/settings/email/test-send",
          { method: "POST" },
        ),
    },
    ai: {
      get: () => request<AISettings>("/api/settings/ai"),
      update: (data: Partial<AISettings> & { api_key?: string }) =>
        request<AISettings>("/api/settings/ai", {
          method: "PUT",
          body: JSON.stringify(data),
        }),
    },
  },

  dev: {
    seedDemo: () =>
      request<{ message: string; counts?: Record<string, number> }>(
        "/api/dev/seed-demo",
        { method: "POST" },
      ),
    clearDemo: () =>
      request<{ message: string; deleted?: Record<string, number> }>(
        "/api/dev/demo-data",
        { method: "DELETE" },
      ),
  },
};

export type Api = typeof api;
