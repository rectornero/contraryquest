@echo off
rem RPG Weaver: opens straight onto the game, no folder to pick. Close this window to stop it.
cd /d "%~dp0"
where py >nul 2>nul
if %errorlevel%==0 (
  py -3 weaver_server.py
) else (
  python weaver_server.py
)
pause
