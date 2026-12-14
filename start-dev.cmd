@echo off
rem Start the Ideas App dev server with the crash watchdog.
rem Double-click after a reboot, or put a shortcut to this file in
rem shell:startup to have it come up automatically at login.
cd /d "%~dp0"
call npm run dev:keep
