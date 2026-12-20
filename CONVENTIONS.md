# Java 后端开发约定（供并行模块开发参照）

项目：`D:\Project_building\JavaClass\outreach-os-java\backend`
包名：`com.outreach`。技术栈：Spring Boot 3.2.5 + MyBatis XML + MySQL + Lombok + Jakarta Validation。

## 已存在的公共类与工具（直接复用，不要重复造）

- `com.outreach.common.ApiException`：`new ApiException(400, "detail")` / `ApiException.badRequest(msg)` / `notFound` / `conflict` / `unprocessable`。全局异常处理器会把 `ApiException` 转成 `{"detail": msg}`。
- `com.outreach.common.JsonUtil`（Spring Bean，注入使用）：`toJson(Object)`, `parse(String)`, `parseMap(String)`, `parseList(String)`, `parseIntList(String)`, `parseStringList(String)`, `mapper()`（ObjectMapper）。
- `com.outreach.common.Resp`：`Resp.of().put("k", v).map()` 生成保序 `LinkedHashMap`；`Resp.t(LocalDateTime)` 格式化时间为字符串（null-safe）。
- `com.outreach.common.PyTime`：`format(LocalDateTime)` -> 字符串（`yyyy-MM-dd'T'HH:mm:ss[.ffffff]`）。
- `com.outreach.common.Helpers`：`isValidEmail`, `normalizeEmail`, `pagination(items,total,page,pageSize)`（返回含 `items,total,page,page_size,total_pages,has_next,has_prev` 的 Map）, `sanitizeFilename`, `fileExtension`, `isValidPdf`, `parseTags`, `calculateSuccessRate`, `decodeUtf8(bytes)`（去 BOM）。
- `com.outreach.common.SecretCrypto`：AES-GCM 加解密（由 AppSettingsService 内部使用）。
- `com.outreach.config.OutreachProperties`（`@ConfigurationProperties(prefix="outreach")`）：`getMaxUploadSize()`, `getUploadDir()`, `getSmtp()`, `getAi()`（见源码）。
- `com.outreach.service.AutomationRulesService`：`snapshot()`, `resolve(rules, type, campaignId)`, `resolveFor(type, campaignId)`, `validate(ruleType, config)`, `validateScope(scope)`, `seedDefaults()`, `invalidate()`, 静态 `inWindow(cfg, now)`, `followUpReady(record, cfg, now)`, `parseHhmm`, `validHhmm`, `businessDaysBetween`, `toInt/toDouble/toBool`, 常量 `RULE_TYPES`。
- `com.outreach.service.AppSettingsService`：`getEmailConfig()`, `getAiConfig()`, `smtpConfigured(cfg)`, `aiConfigured(cfg)`, `smtpPublic(cfg)`, `aiPublic(cfg)`, `saveEmailConfig(Map updates)`, `saveAiConfig(Map updates)`, `seedAppSettings()`, `migratePlaintextSecrets()`。配置 Map 键：smtp `sender,password,host,port,security,from_name,daily_limit,interval_seconds`；ai `api_key,base_url,model`。
- `com.outreach.service.ApiTokenService`：`getOrCreateToken()`（键 `api_token` 存在 app_settings）。
- `com.outreach.service.EmailGeneratorService`：`generateEmail(subjectTpl, bodyTpl, variables, contactInfo, resumeData, profileInfo)` -> `Map{subject, body}`；静态 `isBulkReady(subject, body)`, `templateVariables`, `strategyForCategory(category)`；常量 `BULK_READY_VARS`, `FOLLOW_UP_SUBJECT`, `FOLLOW_UP_BODY`；`defaultTemplates()`。
- `com.outreach.service.EmailStatusService`：静态 `deliveryView(status)`, `replyView(status)`, `views(status)` -> `{delivery_view, reply_view, status_label}`, `applyDelivery(record, delivery, now)`（抛 `StatusTransitionException` → 应映射 HTTP 409）, `applyReply(record, reply, now)`。状态全部小写。
- `com.outreach.service.RecordSerializerService`：`item(EmailRecord)` -> 列表展示项 Map（含 contact_name 等 + 派生视图，status 小写）；`item(record, contact, template, now, followUpDays)`；`serializeMany(records, followUpDays)`；`snapshotItem(record, contact, now)`；`recordResponse(record)`（单条记录响应体）；`contactOf(id)`, `templateOf(id)`；静态 `isFollowUpDue(record, now, days)`。
- `com.outreach.service.SeedingService`：`ensureProfile()`, `profilePayload(profile)`, `seedDefaults()`, `seedCompanies()`。
- `com.outreach.service.WidgetCatalogService`：`catalog()`, `byType()`, `defaultWidgets()`, `seedWidgets()`。
- `com.outreach.security.GuardFilter`：已实现 Origin 校验 + `X-Api-Token` 校验（所有 POST/PUT/PATCH/DELETE 的 `/api/*` 请求需带 `X-Api-Token` 头，GET 不校验，`GET /api/bootstrap` 做 Origin 校验）。**Controller 不需要再处理 token/Origin。**
- `com.outreach.config.JacksonConfig`：LocalDateTime 序列化为 Python isoformat 风格。
- `com.outreach.config.SchemaInitializer`：启动时若 `profile` 表不存在则执行 `db/schema.sql`。
- Entity 类：`Profile, Widget, AppSetting, Resume, Company, Contact, EmailTemplate, EmailRecord, Campaign, AutomationRule`（Lombok `@Data`；字段驼峰；`EmailRecord.statusValue()` 返回小写状态；`Contact.categoryValue()` 返回小写）。
- Mapper 接口与 XML 位于 `com.outreach.mapper` 与 `resources/mapper/*.xml`。**如需新增查询，在对应 Mapper 接口和 XML 中追加方法**（注意 JSON 字段在 Entity 中是 `String`）。
- `resources/db/schema.sql` 是建表脚本。**如需改表结构，改 schema.sql 并同步告知。**
- `resources/companies_seed.json`、`resources/widget_catalog.json`、`resources/seed_templates.json` 为种子数据。

## 约定

1. **Controller 放 `com.outreach.web`**，类名 `XxxController`，`@RestController`，路由前缀与 Python FastAPI 完全一致（例如 `/api/contacts`）。所有接口路径、HTTP 方法、请求/响应 JSON 字段名必须与 Python 原实现**逐字段一致**（前端按此对接）。
2. **状态值一律小写**（`draft, generated, queued, sending, sent, delivered, undelivered, bounced, replied, interview, rejected, failed`；campaign 状态 `draft, prepared, running, paused, completed, failed, cancelled`；contact category `recruiter, hiring_manager, referral, general`；strategy `A..F`）。入参状态值大小写不敏感（用 `.toLowerCase()` 归一化）。落库统一小写。查询时数据库存的就是小写。
3. 时间字段输出用 `Resp.t(LocalDateTime)` / `PyTime.format(...)` 返回字符串或 null。
4. 错误：原 Python 的 `HTTPException(status_code, detail)` → `throw new ApiException(status, detail)`（中文文案原样保留）。
5. 分页：`Helpers.pagination(items, total, page, pageSize)`。
6. Java 方法不要声明受检异常；`@Transactional` 按需加在写操作 Service 方法上（`org.springframework.transaction.annotation.Transactional`）。
7. 不要修改其他模块的 Controller/Service 文件；如需协作改动公共类，在最终返回里说明。
8. 写完后报告：新增/修改了哪些文件，以及任何需要主线程知道的事项（例如新增的 Mapper 方法、schema 变更）。**不要运行 mvn 编译**（主线程统一编译）。
9. 原 Python 源码位置（只读参考）：`D:\Project_building\ai-job-outreach\backend\`（`api/*.py` + `services/*.py` + `models/*.py` + `schemas/*.py`）。
10. 前端契约位置（只读参考）：`D:\Project_building\ai-job-outreach\frontend\lib\api.ts`、`frontend\lib\types.ts`。
