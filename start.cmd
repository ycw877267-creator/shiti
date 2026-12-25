@echo off
cd /d "%~dp0"
if not exist .deps\pypdfium2 python -m pip install -r requirements.txt --target .deps
python launch.py
if not errorlevel 1 exit /b
pause
