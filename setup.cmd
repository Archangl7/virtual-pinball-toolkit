@echo off
cd /d "%~dp0"
powershell -NoProfile -ExecutionPolicy Bypass -File "TableMaker\tools\setup.ps1" -Ask %*
pause
