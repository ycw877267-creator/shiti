@echo off
cd /d "%~dp0"
if not exist .deps\pypdfium2 python -m pip install -r requirements.txt --target .deps
python phone.py
pause
