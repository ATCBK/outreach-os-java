#!/usr/bin/env bash
# 启程 Outreach OS - 后端启动脚本 (macOS / Linux / Git Bash)
# 依赖: JDK 17+、Maven 3.9+、MySQL 8.0+
set -euo pipefail
cd "$(dirname "$0")/../backend"

export DB_URL="${DB_URL:-jdbc:mysql://127.0.0.1:3306/outreach_os?useUnicode=true&characterEncoding=utf8&serverTimezone=Asia/Shanghai&useSSL=false&allowPublicKeyRetrieval=true}"
export DB_USER="${DB_USER:-root}"
export DB_PASSWORD="${DB_PASSWORD:-}"

JAR="target/outreach-os-backend-1.0.0.jar"
if [ ! -f "$JAR" ]; then
  echo "[1/2] 构建后端 ..."
  mvn -DskipTests package
fi

echo "[2/2] 启动后端 http://127.0.0.1:8001 ..."
java -jar "$JAR" --server.port="${PORT:-8001}"
