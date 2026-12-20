# -*- coding: utf-8 -*-
"""Populate the "real business" version of the Java backend demo database.

Calls the running backend (http://127.0.0.1:8001) through its public API only,
using realistic (non-demo) records: a real uploaded resume PDF, four real
contacts, real email records generated from templates + AI enhancement,
a dry-run campaign and company analyses.

Usage: python docs/real-data/populate_real.py [--api http://127.0.0.1:8001]
"""
from __future__ import annotations

import argparse
import json
import mimetypes
import sys
import urllib.request
import urllib.error
import uuid
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
FIXTURES = Path(__file__).resolve().parent


def multipart(fields: dict, files: dict):
    boundary = "----outreach" + uuid.uuid4().hex
    parts = []
    for name, value in fields.items():
        parts.append(f"--{boundary}\r\nContent-Disposition: form-data; name=\"{name}\"\r\n\r\n{value}\r\n".encode("utf-8"))
    for name, (filename, content, ctype) in files.items():
        parts.append(
            (f"--{boundary}\r\nContent-Disposition: form-data; name=\"{name}\"; filename=\"{filename}\"\r\n"
             f"Content-Type: {ctype}\r\n\r\n").encode("utf-8") + content + b"\r\n")
    parts.append(f"--{boundary}--\r\n".encode("utf-8"))
    return b"".join(parts), f"multipart/form-data; boundary={boundary}"


def call(api, method, path, token=None, body=None, files=None):
    headers = {}
    data = None
    if token:
        headers["X-Api-Token"] = token
    if files is not None:
        data, ctype = multipart({}, files)
        headers["Content-Type"] = ctype
    elif body is not None:
        data = json.dumps(body, ensure_ascii=False).encode("utf-8")
        headers["Content-Type"] = "application/json; charset=utf-8"
    req = urllib.request.Request(api + path, data=data, headers=headers, method=method)
    try:
        with urllib.request.urlopen(req, timeout=90) as resp:
            raw = resp.read()
            return resp.status, (json.loads(raw) if raw else None)
    except urllib.error.HTTPError as exc:
        raw = exc.read()
        print(f"!! {method} {path} -> {exc.code}: {raw[:300]!r}")
        return exc.code, None


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--api", default="http://127.0.0.1:8001")
    ap.add_argument("--resume", default=str(FIXTURES / "resume.pdf"))
    args = ap.parse_args()
    api = args.api.rstrip("/")

    status, boot = call(api, "GET", "/api/bootstrap")
    token = boot["api_token"]

    # 1. Upload the resume PDF (real file on disk, parsed by PDFBox)
    resume_path = Path(args.resume)
    content = resume_path.read_bytes()
    status, resume = call(api, "POST", "/api/resumes", token,
                          files={"file": ("滕昌保-简历.pdf", content, "application/pdf")})
    print("resume", status, resume.get("id") if resume else None, resume.get("full_name") if resume else None)

    # 2. Contacts (from fixtures)
    contacts = json.loads((FIXTURES / "contacts.json").read_text(encoding="utf-8"))
    status, imported = call(api, "POST", "/api/contacts/import", token,
                            files={"file": ("contacts.json", json.dumps(contacts, ensure_ascii=False).encode("utf-8"), "application/json")})
    print("contacts import", status, imported)
    status, contact_page = call(api, "GET", "/api/contacts?page_size=100&include_demo=false")
    by_email = {c["email"].lower(): c for c in contact_page["items"]}
    contact_ids = [by_email[c["email"].lower()]["id"] for c in contacts if c["email"].lower() in by_email]
    print("contact ids", contact_ids)

    # 3. Templates and real email records
    status, templates = call(api, "GET", "/api/templates?template_type=initial")
    template_by_strategy = {t["strategy_type"]: t["id"] for t in templates}
    status, records_page = call(api, "GET", "/api/emails/records?page_size=100")
    existing_subjects = {r["subject"] for r in records_page["items"]}

    plan = [
        (0, "A", "AI Agent 研发实习咨询｜2028届", None),
        (1, "B", "关于 AI Agent 研发方向，想向您请教", None),
        (2, "C", "关于 Agent 工程实践，想向您请教",
         {"specific_article": "《Kimi 长上下文中的工具调用实践》", "specific_view": "多工具调用下的幂等与超时控制",
          "specific_question": "在长上下文场景下，Agent 执行链路如何做超时与幂等控制？"}),
        (3, "B", "关于 AI Agent 研发方向，想向您请教", None),
    ]
    created_record_ids = {}
    for idx, strategy, subject, variables in plan:
        cid = contact_ids[idx]
        payload = {"contact_id": cid, "template_id": template_by_strategy[strategy], "resume_id": resume["id"],
                   "strategy_type": strategy, "use_ai_enhancement": True,
                   "custom_variables": variables or {}}
        status, gen = call(api, "POST", "/api/emails/generate", token, body=payload)
        if status != 200:
            continue
        print("generate", idx, strategy, "ai_enhanced=", gen.get("ai_enhanced"), gen.get("ai_provider"))
        if gen["subject"] in existing_subjects:
            continue
        status, rec = call(api, "POST", "/api/emails/records", token, body={
            "contact_id": cid, "template_id": template_by_strategy[strategy], "resume_id": resume["id"],
            "subject": gen["subject"], "body": gen["body"], "notes": "真实业务记录：模板生成 + AI 润色"})
        if rec:
            created_record_ids[idx] = rec["id"]
            existing_subjects.add(gen["subject"])

    # 4. Advance states with the manual checkbox endpoints
    if 0 in created_record_ids:
        call(api, "POST", f"/api/emails/records/{created_record_ids[0]}/mark-sent", token)
        call(api, "PATCH", f"/api/emails/records/{created_record_ids[0]}/delivery", token, body={"status": "delivered"})
    if 2 in created_record_ids:
        call(api, "POST", f"/api/emails/records/{created_record_ids[2]}/mark-sent", token)
        call(api, "PATCH", f"/api/emails/records/{created_record_ids[2]}/delivery", token, body={"status": "delivered"})
        call(api, "PATCH", f"/api/emails/records/{created_record_ids[2]}/reply", token, body={"status": "replied"})
    if 3 in created_record_ids:
        call(api, "POST", f"/api/emails/records/{created_record_ids[3]}/mark-sent", token)
        call(api, "PATCH", f"/api/emails/records/{created_record_ids[3]}/delivery", token, body={"status": "delivered"})
        call(api, "PATCH", f"/api/emails/records/{created_record_ids[3]}/reply", token, body={"status": "interview"})

    # 5. Company analysis (rule fallback or AI)
    status, companies = call(api, "GET", "/api/companies?page_size=500")
    for want in ("商汤科技", "智谱AI", "月之暗面", "阶跃星辰"):
        match = [c for c in companies["items"] if c["name"].startswith(want)]
        if match and not match[0].get("analysis"):
            status, res = call(api, "POST", f"/api/companies/{match[0]['id']}/analyze", token)
            if res:
                print("analyzed", match[0]["name"], res["analysis"].get("match_level"), res["analysis"].get("ai_used"))

    # 6. Dry-run campaign over two companies + two templates
    status, campaigns = call(api, "GET", "/api/campaigns")
    if not campaigns:
        a = template_by_strategy.get("A")
        b = template_by_strategy.get("B")
        chosen = [c["id"] for c in companies["items"] if c["name"] in ("智谱AI", "商汤科技")]
        status, camp = call(api, "POST", "/api/campaigns", token, body={
            "name": "AI Agent 实习 · 首轮触达（dry-run）", "company_ids": chosen, "template_ids": [a, b],
            "ab_mode": "round_robin", "daily_limit": 5, "interval_seconds": 45, "dry_run": True, "resume_id": resume["id"]})
        if camp:
            call(api, "POST", f"/api/campaigns/{camp['id']}/prepare", token)
            call(api, "POST", f"/api/campaigns/{camp['id']}/start", token)
            print("campaign", camp["id"], "created")

    # 7. A note widget with a real weekly goal (visible on workspace)
    status, widgets = call(api, "GET", "/api/widgets")
    if not any(w["widget_type"] == "note" and (w.get("config") or {}).get("content") for w in widgets["items"]):
        note = next((w for w in widgets["items"] if w["widget_type"] == "note"), None)
        if note:
            call(api, "PUT", f"/api/widgets/{note['id']}", token, body={
                "title": "本周计划", "config": {"content": "本周目标：投递 10 家 AI 公司；优先跟进已回复的岗位；周末复盘 A/B 模板回复率。"}})
    print("done")


if __name__ == "__main__":
    main()
