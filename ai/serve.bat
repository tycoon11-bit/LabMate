@echo off
rem Mo LLM local cho FR-07 (Qwen2.5-3B-Instruct 4-bit) tai http://127.0.0.1:8001/v1
cd /d "%~dp0"
D:\migra-ai\venv\Scripts\python.exe serve.py %*
