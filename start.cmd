@echo off
cd /d "%~dp0"
title CarQueue
where node >nul 2>nul || (echo Node.js was not found. Please run install.cmd first. & pause & exit /b 1)
if not exist node_modules (echo Dependencies are missing. Please run install.cmd first. & pause & exit /b 1)
if "%PORT%"=="" set PORT=3000
start "" cmd /c "timeout /t 2 >nul & start http://localhost:%PORT%"
node server.js
pause
