@echo off
rem 启程 Outreach OS - 后端启动脚本 (Windows)
rem 依赖: JDK 17+ (本项目用 JDK 24 编译/运行), Maven 3.9+, MySQL 8.0+
rem 用法: 先按 docs/README.md 初始化数据库, 再双击或在命令行运行本脚本
setlocal
chcp 65001 >nul
cd /d "%~dp0\..\backend"

if "%DB_URL%"=="" set DB_URL=jdbc:mysql://127.0.0.1:3306/outreach_os?useUnicode=true&characterEncoding=utf8&serverTimezone=Asia/Shanghai&useSSL=false&allowPublicKeyRetrieval=true
if "%DB_USER%"=="" set DB_USER=root
if "%DB_PASSWORD%"=="" set DB_PASSWORD=

set JAR=target\outreach-os-backend-1.0.0.jar
if not exist "%JAR%" (
  echo [1/2] 构建后端 ...
  call mvn -DskipTests package
  if errorlevel 1 exit /b 1
)

echo [2/2] 启动后端 http://127.0.0.1:8001 ...
java -jar %JAR% --server.port=8001
endlocal
