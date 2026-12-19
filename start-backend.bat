@echo off
cd /d "%~dp0backend"
if not exist .venv python -m venv .venv
call .venv\Scripts\activate.bat
pip install -q -r requirements.txt
if not exist .env copy .env.example .env
echo Backend on http://127.0.0.1:8000  (API docs: /docs)
uvicorn app.main:app --reload --port 8000
pause
