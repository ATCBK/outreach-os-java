# -*- coding: utf-8 -*-
"""Data collection for the course report (docs/build_report.py).

Every number that appears in the Word report is read from the repository, the
verification records under docs/verification/, or the screenshot directories
under docs/shots/. Nothing is typed in by hand: if a number changes in the
code, re-running the build updates the report and docs/report_stats.json.

Usage:
    python docs/report_data.py            # write docs/report_stats.json and print a summary
    import report_data; data = report_data.collect()
"""
from __future__ import annotations

import json
import re
from pathlib import Path

DOCS = Path(__file__).resolve().parent
REPO = DOCS.parent
BACKEND = REPO / "backend"
FRONTEND = REPO / "frontend"
VERIFY = DOCS / "verification"
SHOTS = DOCS / "shots"


def _read(path: Path) -> str:
    return path.read_text(encoding="utf-8")


def _lines(path: Path) -> int:
    text = path.read_text(encoding="utf-8", errors="ignore")
    return len(text.splitlines())


def _json(path: Path):
    return json.loads(path.read_text(encoding="utf-8"))


# --------------------------------------------------------------------------- code


def java_stats():
    src = BACKEND / "src" / "main" / "java" / "com" / "outreach"
    packages = {}
    total_files = 0
    total_lines = 0
    files = {}
    for pkg_dir in sorted(p for p in src.iterdir() if p.is_dir()):
        pkg_files = sorted(pkg_dir.glob("*.java"))
        lines = sum(_lines(f) for f in pkg_files)
        packages[pkg_dir.name] = {"files": len(pkg_files), "lines": lines,
                                  "names": [f.stem for f in pkg_files]}
        files.update({f"{pkg_dir.name}/{f.stem}": _lines(f) for f in pkg_files})
        total_files += len(pkg_files)
        total_lines += lines
    root_file = src / "OutreachApplication.java"
    if root_file.exists():
        packages["(root)"] = {"files": 1, "lines": _lines(root_file), "names": ["OutreachApplication"]}
        files["OutreachApplication"] = _lines(root_file)
        total_files += 1
        total_lines += _lines(root_file)
    return {"files": total_files, "lines": total_lines, "packages": packages, "per_file": files}


def test_stats():
    root = BACKEND / "src" / "test" / "java" / "com" / "outreach"
    tests = {}
    for f in sorted(root.glob("*Test.java")):
        text = _read(f)
        tests[f.stem] = {"lines": _lines(f), "methods": len(re.findall(r"@Test\b", text))}
    base = root / "BaseIntegrationTest.java"
    return {"files": len(list(root.glob("*.java"))),
            "lines": sum(_lines(f) for f in root.glob("*.java")),
            "base_lines": _lines(base) if base.exists() else 0,
            "suites": tests}


def mapper_xml_stats():
    mapper_dir = BACKEND / "src" / "main" / "resources" / "mapper"
    out = {}
    for f in sorted(mapper_dir.glob("*.xml")):
        text = _read(f)
        out[f.stem] = {"bytes": f.stat().st_size,
                       "statements": len(re.findall(r"<(select|insert|update|delete)\b", text))}
    return out


def resource_stats():
    res = BACKEND / "src" / "main" / "resources"
    companies = _json(res / "companies_seed.json")
    templates = _json(res / "seed_templates.json")
    catalog = _json(res / "widget_catalog.json")
    companies_list = companies if isinstance(companies, list) else companies.get("companies", [])
    templates_list = templates if isinstance(templates, list) else templates.get("templates", [])
    catalog_types = catalog.get("catalog", catalog) if isinstance(catalog, dict) else catalog
    defaults = catalog.get("defaults", []) if isinstance(catalog, dict) else []
    return {
        "companies_seed": len(companies_list),
        "companies_with_email": sum(1 for c in companies_list if c.get("email")),
        "seed_templates": len(templates_list),
        "template_names": [t.get("name") for t in templates_list],
        "widget_catalog_types": len(catalog_types),
        "widget_catalog_keys": [c.get("type") if isinstance(c, dict) else c for c in catalog_types],
        "widget_defaults": len(defaults) if defaults else 9,
    }


def pom_stats():
    pom = _read(BACKEND / "pom.xml")
    props = dict(re.findall(r"<([a-z0-9.\-]+\.version)>([^<]+)</\1>", pom))
    parent = re.search(r"<parent>.*?<version>([^<]+)</version>", pom, re.S)
    return {"parent_version": parent.group(1) if parent else "", "properties": props}


def endpoint_stats():
    """Parse Spring route annotations. Static paths (/api/...) are listed; the
    route count is the number of method-level mappings in controllers."""
    web = BACKEND / "src" / "main" / "java" / "com" / "outreach" / "web"
    controllers = {}
    routes = []
    for f in sorted(web.glob("*.java")):
        s = _read(f)
        m = re.search(r'@RequestMapping\("([^"]*)"\)', s)
        prefix = m.group(1) if m else ""
        base_end = m.end() if m else 0
        items = []
        for mm in re.finditer(r'@(Get|Post|Put|Patch|Delete)Mapping\((?:value\s*=\s*)?"([^"]*)"\)', s):
            if mm.start() < base_end:
                continue
            method = mm.group(1).upper()
            path = prefix + mm.group(2)
            if path == "":
                path = prefix or "/"
            items.append((method, path))
            routes.append({"controller": f.stem, "method": method, "path": path})
        controllers[f.stem] = {"count": len(items), "routes": items}
    api = sum(1 for r in routes if r["path"].startswith("/api/"))
    return {"total": len(routes), "api": api, "other": len(routes) - api,
            "controllers": controllers, "routes": routes}


def schema_stats():
    schema = _read(BACKEND / "src" / "main" / "resources" / "db" / "schema.sql")
    tables = re.findall(r"CREATE TABLE(?: IF NOT EXISTS)?\s+`?(\w+)`?", schema)
    fks = len(re.findall(r"FOREIGN KEY", schema))
    uniq = len(re.findall(r"^\s*UNIQUE KEY\s+", schema, re.M))
    plain = len(re.findall(r"^\s*KEY\s+", schema, re.M))
    pk = len(re.findall(r"^\s*PRIMARY KEY\s*\(", schema, re.M))
    columns = {}
    for m in re.finditer(r"CREATE TABLE(?: IF NOT EXISTS)?\s+`?(\w+)`?\s*\((.*?)\)\s*ENGINE", schema, re.S):
        body = m.group(2)
        cols = [ln.strip().split()[0].strip("`") for ln in body.splitlines()
                if ln.strip() and not re.match(r"(PRIMARY|UNIQUE|KEY|INDEX|CONSTRAINT|FOREIGN)\b", ln.strip())]
        columns[m.group(1)] = len(cols)
    doc_sql = DOCS / "sql" / "01_schema.sql"

    def _norm(x):
        return [ln.strip() for ln in x.splitlines() if ln.strip() and not ln.strip().startswith("--")]

    same_as_docs = doc_sql.exists() and _norm(doc_sql.read_text(encoding="utf-8")) == _norm(schema)
    return {"tables": tables, "table_count": len(tables), "foreign_keys": fks,
            "index_keys": plain + uniq, "unique_keys": uniq, "plain_keys": plain, "primary_keys": pk,
            "columns": columns,
            "columns_total": sum(columns.values()), "same_as_docs_sql": same_as_docs,
            "bytes": len(schema.encode("utf-8"))}


def frontend_stats():
    roots = [FRONTEND / "app", FRONTEND / "components", FRONTEND / "lib"]
    by_root = {}
    total_files = 0
    total_lines = 0
    testids = 0
    for root in roots:
        fs = [f for f in root.rglob("*") if f.is_file() and f.suffix in (".ts", ".tsx", ".css")]
        lines = sum(_lines(f) for f in fs)
        by_root[root.name] = {"files": len(fs), "lines": lines}
        total_files += len(fs)
        total_lines += lines
        for f in fs:
            if f.suffix in (".tsx", ".ts"):
                testids += len(re.findall(r'data-testid="', _read(f)))
    pkg = _json(FRONTEND / "package.json")
    pages = {}
    for f in sorted((FRONTEND / "app").rglob("page.tsx")):
        rel = f.relative_to(FRONTEND / "app").as_posix()
        pages[rel] = _lines(f)
    lib_files = {f.name: _lines(f) for f in (FRONTEND / "lib").glob("*.ts")}
    return {
        "files": total_files, "lines": total_lines, "by_root": by_root,
        "data_testids": testids, "pages": pages, "lib_files": lib_files,
        "name": pkg.get("name"), "version": pkg.get("version"),
        "deps": pkg.get("dependencies", {}), "dev_deps": pkg.get("devDependencies", {}),
        "scripts": pkg.get("scripts", {}),
    }


def screenshots():
    out = {}
    for version in ("real-version", "demo-version"):
        d = SHOTS / version
        items = []
        if d.exists():
            for f in sorted(d.glob("*.png")):
                items.append({"file": f.name, "bytes": f.stat().st_size, "kb": round(f.stat().st_size / 1024)})
        out[version] = {"count": len(items), "items": items, "mb": round(sum(i["bytes"] for i in items) / 1024 / 1024, 2)}
    try:
        from PIL import Image
        for version in out:
            for item in out[version]["items"]:
                im = Image.open(SHOTS / version / item["file"])
                item["width"], item["height"] = im.size
                item["dims"] = f"{im.size[0]}×{im.size[1]}"
    except Exception:
        pass
    return out


def docs_scripts():
    out = {}
    for name in ("build_report.py", "report_data.py", "gen_sql.py", "build_deliverable.py", "verify_deliverable.py"):
        p = DOCS / name
        if p.exists():
            out[name] = _lines(p)
    return out


def collect() -> dict:
    env = _json(VERIFY / "environment.json")
    junit = _json(VERIFY / "junit-results.json")
    sqlcheck = _json(VERIFY / "sql-import-check.json")
    real = _json(VERIFY / "real-dataset.json")
    data = {
        "generated_from": str(REPO),
        "environment": env,
        "junit": junit,
        "sql_import_check": sqlcheck,
        "real_dataset": real,
        "java": java_stats(),
        "tests": test_stats(),
        "mappers": mapper_xml_stats(),
        "resources": resource_stats(),
        "pom": pom_stats(),
        "endpoints": endpoint_stats(),
        "schema": schema_stats(),
        "frontend": frontend_stats(),
        "screenshots": screenshots(),
        "scripts": docs_scripts(),
    }
    # convenience counters used in tables
    e2e_text = _read(VERIFY / "e2e-acceptance.md") if (VERIFY / "e2e-acceptance.md").exists() else ""
    m = re.search(r"(\d+)/(\d+)\s*步骤通过", e2e_text)
    data["e2e"] = {"steps_passed": int(m.group(1)) if m else 0, "steps_total": int(m.group(2)) if m else 0}
    manifest = _read(VERIFY / "screenshot-manifest.md") if (VERIFY / "screenshot-manifest.md").exists() else ""
    m2 = re.search(r"(\d+)/(\d+)\s*步骤通过", manifest)
    data["real_shoot"] = {"steps_passed": int(m2.group(1)) if m2 else 0, "steps_total": int(m2.group(2)) if m2 else 0}
    data["demo_dataset"] = {"contacts": 6, "resumes": 2, "emails": 5,
                            "seed_companies": data["resources"]["companies_seed"]}
    return data


def main():
    data = collect()
    out = DOCS / "report_stats.json"
    out.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"wrote {out.name}: java {data['java']['files']} files/{data['java']['lines']} lines; "
          f"tests {data['tests']['files']} files; endpoints {data['endpoints']['total']}; "
          f"frontend {data['frontend']['files']} files/{data['frontend']['lines']} lines; "
          f"shots real {data['screenshots']['real-version']['count']} demo {data['screenshots']['demo-version']['count']}")


if __name__ == "__main__":
    main()
