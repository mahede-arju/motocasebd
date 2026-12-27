@echo off
cd /d "%~dp0"
title MotocaseBD - keep this window open
echo Keep this window open while you use the store.
start "" /b cmd /c "timeout /t 2 /nobreak >nul & start http://localhost:3000"
node server.js
pause
