@echo off
setlocal
if not defined LABMATE_PYTHON set "LABMATE_PYTHON=D:\migra-ai\venv\Scripts\python.exe"
if not defined LABMATE_RUNS set "LABMATE_RUNS=D:\migra-ai\runs"
"%LABMATE_PYTHON%" -B -u "%~dp0preview.py" %*
exit /b %errorlevel%
