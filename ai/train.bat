@echo off
setlocal
cd /d "%~dp0"
if not defined LABMATE_PYTHON set "LABMATE_PYTHON=D:\migra-ai\venv\Scripts\python.exe"
if not defined LABMATE_RUNS set "LABMATE_RUNS=D:\migra-ai\runs\labmate-v1"
if not exist "%LABMATE_PYTHON%" (
  echo Set LABMATE_PYTHON to the Python executable in the QLoRA environment.
  exit /b 1
)
if /i "%~1"=="check" (
  "%LABMATE_PYTHON%" -B -u build_data.py --tokens || exit /b 1
  "%LABMATE_PYTHON%" -B -u build_v2.py --tokens || exit /b 1
  "%LABMATE_PYTHON%" -B -m unittest discover -s . -p "test_*.py" -v || exit /b 1
  exit /b 0
)
"%LABMATE_PYTHON%" -B -u train.py %*
exit /b %errorlevel%
