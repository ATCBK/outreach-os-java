@echo off
rem 启程 Outreach OS - 前端启动脚本 (Windows)
rem 依赖: Node.js 20+ (本项目用 v24.13.0)
rem 后端默认 http://127.0.0.1:8001; 可通过 NEXT_PUBLIC_API_URL 覆盖
setlocal
chcp 65001 >nul
cd /d "%~dp0\..\frontend"

if "%NEXT_PUBLIC_API_URL%"=="" set NEXT_PUBLIC_API_URL=http://127.0.0.1:8001
if not exist node_modules (
  echo [1/2] 安装前端依赖 ...
  call npm install
  if errorlevel 1 exit /b 1
)

echo [2/2] 启动前端 http://127.0.0.1:3000 ...
call npx next dev -p 3000
endlocal
