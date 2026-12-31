@echo off
setlocal
cd /d "%~dp0"
if not defined APP_ENV if /i "%~1"=="demo" set "APP_ENV=demo"
if not "%APP_ENV%"=="demo" (
  echo Demo only. Use %~nx0 demo in a shell without staging or production settings.
  exit /b 1
)
call npm --prefix server run seed
exit /b %errorlevel%
