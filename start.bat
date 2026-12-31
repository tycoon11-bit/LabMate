@echo off
setlocal
cd /d "%~dp0"
if not defined APP_ENV if /i "%~1"=="demo" set "APP_ENV=demo"
if not "%APP_ENV%"=="demo" (
  echo Demo only. Use %~nx0 demo in a shell without staging or production settings.
  exit /b 1
)
if not exist "server\node_modules" (
  call npm --prefix server ci || exit /b 1
)
if not exist "client\node_modules" (
  call npm --prefix client ci || exit /b 1
)
call npm --prefix server run seed -- --if-new || exit /b 1
start "LabMate API" /D "%~dp0server" cmd /k npm start
start "LabMate Web" /D "%~dp0client" cmd /k npm run dev
timeout /t 5 /nobreak >nul
start "" http://localhost:5173
