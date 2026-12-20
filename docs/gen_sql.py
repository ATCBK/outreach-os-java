# -*- coding: utf-8 -*-
"""Generate the delivery SQL scripts from the real, seeded databases.

Outputs (docs/sql/):
  01_schema.sql     - DDL for the 10 tables (copied from backend/src/main/resources/db/schema.sql)
  02_init_data.sql  - default rows seeded by the application on first start:
                      profile(1), widgets(9), email_templates(7), automation_rules(4),
                      app_settings(3 placeholders), companies(228 from seed JSON)
  README.md         - how to import

The seeded rows are read back from outreach_os_demo (created by the Java app's own
StartupSeeder), so the SQL is exactly what the application would insert.
No secrets are exported: SMTP password / AI key are empty placeholders and
api_token is the literal placeholder '__GENERATE_ON_FIRST_START__' which the
application replaces with a random 32-byte token on startup (ApiTokenService).
"""
from __future__ import annotations

import json
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "docs" / "sql"
MYSQL = ["mysql", "-h127.0.0.1", "-P3307", "-uroot", "-N", "-B", "-r", "--default-character-set=utf8mb4"]
DEMO_DB = "outreach_os_demo"


def q(sql: str, db: str = DEMO_DB) -> str:
    out = subprocess.run(MYSQL + [db, "-e", sql], capture_output=True)
    if out.returncode != 0:
        raise RuntimeError(out.stderr.decode("utf-8", "replace"))
    return out.stdout.decode("utf-8", "replace")


def unescape(v: str) -> str:
    out, i = [], 0
    while i < len(v):
        c = v[i]
        if c == chr(92) and i + 1 < len(v):
            n = v[i + 1]
            if n == "n":
                out.append("\n"); i += 2; continue
            if n == "t":
                out.append("\t"); i += 2; continue
            if n == "r":
                out.append("\r"); i += 2; continue
            if n == "0":
                out.append("\0"); i += 2; continue
            if n == chr(92):
                out.append(chr(92)); i += 2; continue
            out.append(n); i += 2; continue
        out.append(c); i += 1
    return "".join(out)


def rows(sql: str):
    raw = q(sql)
    return [[unescape(p) for p in ln.split("\t")] for ln in raw.splitlines() if ln]


def esc(s):
    if s is None:
        return "NULL"
    s = str(s).replace(chr(92), chr(92) * 2).replace("'", "''")
    return "'" + s + "'"


def sqlv(v):
    if v is None:
        return "NULL"
    return esc(v)


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    # 1. schema
    schema = (ROOT / "backend" / "src" / "main" / "resources" / "db" / "schema.sql").read_text(encoding="utf-8")
    header = (
        "-- 启程 Outreach OS — 01 建表脚本（MySQL 8.0+ / 9.0 实测）\n"
        "-- 用法：mysql -u root -p < 01_schema.sql   （或先 CREATE DATABASE outreach_os DEFAULT CHARSET utf8mb4;）\n"
        "-- 说明：本文件与 backend/src/main/resources/db/schema.sql 内容一致；\n"
        "--       应用启动时若检测到 profile 表不存在，也会自动执行同一份脚本。\n\n"
    )
    (OUT / "01_schema.sql").write_text(header + schema, encoding="utf-8")

    L = []
    a = L.append
    a("-- 启程 Outreach OS — 02 基础初始化数据（MySQL 8.0+ / 9.0 实测）")
    a("-- 用法：先导入 01_schema.sql，再导入本文件；随后启动后端，应用会在首次启动时")
    a("--       补齐缺失的种子数据并生成随机 api_token。本文件中的行与后端 StartupSeeder")
    a("--       首次启动时写入的数据一致（从已初始化的 outreach_os_demo 库回读生成）。")
    a("-- 安全说明：不包含任何真实 SMTP 授权码 / AI Key；api_token 为占位符，首次启动自动替换。")
    a("")
    a("SET NAMES utf8mb4;")
    a("START TRANSACTION;")
    a("")

    # profile
    a("-- 1) 个人档案（id=1，单用户）")
    pj = json.loads(q("select json_object('id', id, 'full_name', full_name, 'headline', headline, 'email', email, 'phone', phone, 'school', school, 'major', major, 'graduation_year', graduation_year, 'github_url', github_url, 'portfolio_url', portfolio_url, 'signature', signature, 'created_at', date_format(created_at, '%Y-%m-%d %H:%i:%s'), 'updated_at', date_format(updated_at, '%Y-%m-%d %H:%i:%s')) from profile where id=1", DEMO_DB))
    p = [str(pj['id']), pj['full_name'], pj['headline'], pj['email'], pj['phone'], pj['school'], pj['major'], pj['graduation_year'], pj['github_url'], pj['portfolio_url'], pj['signature'], pj['created_at'], pj['updated_at']]
    p[3] = ""  # email: leave to first-run env seeding (CANDIDATE_EMAIL) or user edit
    p[4] = ""
    a("INSERT INTO profile (id, full_name, headline, email, phone, school, major, graduation_year, github_url, portfolio_url, signature, created_at, updated_at) VALUES")
    a("  (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s);" % (
        p[0], esc(p[1]), esc(p[2]), esc(p[3]), esc(p[4]), esc(p[5]), esc(p[6]), esc(p[7]), esc(p[8]), esc(p[9]), esc(p[10]), esc(p[11]), esc(p[12])))
    a("")

    # templates
    a("-- 2) 邮件模板：A–F 六种策略初始模板 + 自动跟进占位模板")
    # Read templates as JSON so embedded newlines/quotes survive (batch TSV escaping is lossy).
    tpls = json.loads(q("select json_arrayagg(json_object('id', id, 'name', name, 'description', description, 'strategy_type', strategy_type, 'template_type', template_type, 'subject_template', subject_template, 'body_template', body_template, 'variables', variables, 'is_active', is_active, 'created_at', date_format(created_at, '%Y-%m-%d %H:%i:%s'), 'updated_at', date_format(updated_at, '%Y-%m-%d %H:%i:%s'))) from email_templates order by id", DEMO_DB))
    tpls = [[str(t['id']), t['name'], t['description'], t['strategy_type'] if t['strategy_type'] is not None else 'NULL', t['template_type'], t['subject_template'], t['body_template'], t['variables'], t['is_active'], t['created_at'], t['updated_at']] for t in tpls]
    assert len(tpls) == 7, len(tpls)
    a("INSERT INTO email_templates (id, name, description, strategy_type, template_type, subject_template, body_template, variables, usage_count, success_rate, is_active, created_at, updated_at) VALUES")
    vals = []
    for t in tpls:
        vals.append("  (%s, %s, %s, %s, %s, %s, %s, %s, 0, 0, %s, %s, %s)" % (
            t[0], esc(t[1]), esc(t[2]), sqlv(None if t[3] == "NULL" else t[3]), esc(t[4]), esc(t[5]), esc(t[6]), esc(t[7]), esc(t[8]), esc(t[9]), esc(t[10])))
    a(",\n".join(vals) + ";")
    a("")

    # widgets
    a("-- 3) 工作台默认模块（9 个）")
    ws = [[str(w['id']), w['widget_type'], w['title'], w['subtitle'] if w['subtitle'] is not None else 'NULL', json.dumps(w['config'], ensure_ascii=False), str(w['position']), str(w['span']), str(w['visible']), w['created_at'], w['updated_at']] for w in json.loads(q("select json_arrayagg(json_object('id', id, 'widget_type', widget_type, 'title', title, 'subtitle', subtitle, 'config', config, 'position', position, 'span', span, 'visible', visible, 'created_at', date_format(created_at, '%Y-%m-%d %H:%i:%s'), 'updated_at', date_format(updated_at, '%Y-%m-%d %H:%i:%s'))) from widgets order by position", DEMO_DB))]
    assert len(ws) == 9, len(ws)
    a("INSERT INTO widgets (id, widget_type, title, subtitle, config, position, span, visible, created_at, updated_at) VALUES")
    vals = []
    for w in ws:
        vals.append("  (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s)" % (
            w[0], esc(w[1]), esc(w[2]), sqlv(None if w[3] == "NULL" else w[3]), esc(w[4]), w[5], w[6], w[7], esc(w[8]), esc(w[9])))
    a(",\n".join(vals) + ";")
    a("")

    # automation rules
    a("-- 4) 自动化规则默认值（全局作用域）：跟进提醒 / 发送时段 / 每日上限 / A-B 显著性")
    rs = [[str(r['id']), r['rule_type'], r['scope'], json.dumps(r['config'], ensure_ascii=False), str(r['enabled']), r['created_at'], r['updated_at']] for r in json.loads(q("select json_arrayagg(json_object('id', id, 'rule_type', rule_type, 'scope', scope, 'config', config, 'enabled', enabled, 'created_at', date_format(created_at, '%Y-%m-%d %H:%i:%s'), 'updated_at', date_format(updated_at, '%Y-%m-%d %H:%i:%s'))) from automation_rules order by id", DEMO_DB))]
    assert len(rs) == 4, len(rs)
    a("INSERT INTO automation_rules (id, rule_type, scope, config, enabled, created_at, updated_at) VALUES")
    vals = []
    for r in rs:
        vals.append("  (%s, %s, %s, %s, %s, %s, %s)" % (r[0], esc(r[1]), esc(r[2]), esc(r[3]), r[4], esc(r[5]), esc(r[6])))
    a(",\n".join(vals) + ";")
    a("")

    # app_settings
    a("-- 5) 应用设置占位（不含任何密钥；首次启动由环境变量 / 设置页写入并 AES-GCM 加密）")
    smtp = json.dumps({"sender": "", "password": "", "host": "smtp.qq.com", "port": 465, "security": "ssl",
                       "from_name": "", "daily_limit": 20, "interval_seconds": 45}, ensure_ascii=False)
    ai = json.dumps({"api_key": "", "base_url": "", "model": ""}, ensure_ascii=False)
    now = rs[0][5]
    a("INSERT INTO app_settings (`key`, value, updated_at) VALUES")
    a("  ('smtp', %s, %s)," % (esc(smtp), esc(now)))
    a("  ('ai', %s, %s)," % (esc(ai), esc(now)))
    a("  ('api_token', '__GENERATE_ON_FIRST_START__', %s);" % esc(now))
    a("")

    # companies
    a("-- 6) 公司线索种子（228 家，来源：backend/src/main/resources/companies_seed.json）")
    comps = json.loads((ROOT / "backend" / "src" / "main" / "resources" / "companies_seed.json").read_text(encoding="utf-8"))
    dbnames = [x[0] for x in rows("select name from companies where is_demo=0 order by id")]
    assert dbnames == [c["name"] for c in comps], "company seed order differs from DB"
    a("INSERT INTO companies (name, website, email, city, description, funding_stage, company_size, priority, notes, source, is_demo, created_at, updated_at) VALUES")
    vals = []
    for c in comps:
        def s(k):
            v = c.get(k)
            if v is None or (isinstance(v, str) and v.strip() == ""):
                return None
            return v
        email = s("email")
        if email:
            email = str(email).strip().lower()
        pr = c.get("priority")
        vals.append("  (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, 0, %s, %s)" % (
            esc(c["name"].strip()), sqlv(s("website")), sqlv(email), sqlv(s("city")), sqlv(s("description")),
            sqlv(s("funding_stage")), sqlv(s("company_size")), "NULL" if pr in (None, "") else str(int(pr)),
            sqlv(s("notes")), esc(str(c.get("source") or "seed")), esc(now), esc(now)))
    a(",\n".join(vals) + ";")
    a("")
    a("COMMIT;")
    a("")
    (OUT / "02_init_data.sql").write_text("\n".join(L), encoding="utf-8")
    print(json.dumps({"schema_bytes": len(schema), "init_lines": len(L), "templates": len(tpls), "widgets": len(ws),
                      "rules": len(rs), "companies": len(comps)}, ensure_ascii=False))


if __name__ == "__main__":
    main()
