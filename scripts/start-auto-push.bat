@echo off
cd /d "%~dp0\.."
echo Starting DairyFlow Auto-Push Watcher...
node scripts\auto-push.mjs --sync-on-start
pause
