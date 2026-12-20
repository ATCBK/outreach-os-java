#!/usr/bin/env bash
# 启程 Outreach OS - 前端启动脚本 (macOS / Linux / Git Bash)
set -euo pipefail
cd "$(dirname "$0")/../frontend"

export NEXT_PUBLIC_API_URL="${NEXT_PUBLIC_API_URL:-http://127.0.0.1:8001}"
if [ ! -d node_modules ]; then
  echo "[1/2] 安装前端依赖 ..."
  npm install
fi
echo "[2/2] 启动前端 http://127.0.0.1:${PORT:-3000} ..."
npx next dev -p "${PORT:-3000}"
