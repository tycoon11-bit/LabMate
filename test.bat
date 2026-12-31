@echo off
rem Chay toan bo test (unit + integration) bang Vitest.
cd /d "%~dp0server"
if not exist "node_modules" call npm install
call npm test
