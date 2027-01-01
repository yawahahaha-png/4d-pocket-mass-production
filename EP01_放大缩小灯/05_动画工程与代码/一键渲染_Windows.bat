@echo off
setlocal
title ScaleLight Pro EP01 render
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 goto nonode
if exist "node_modules\playwright-core\package.json" goto deps_ok
call npm install --omit=dev --no-audit --no-fund
if errorlevel 1 goto fail
:deps_ok
if exist "dist\index.html" goto check
call npm install --no-audit --no-fund
if errorlevel 1 goto fail
call npm run build
if errorlevel 1 goto fail
:check
node scripts\render.mjs --check
if errorlevel 1 goto fail
echo.
echo Rendering 1080x1920 @ 60fps. Safe to close: run this file again to resume.
node scripts\render.mjs %*
if errorlevel 1 goto fail
echo.
echo DONE. See folder 06.
pause
exit /b 0
:nonode
echo [ERROR] Node.js not found. Install Node.js 22 LTS from https://nodejs.org and run again.
pause
exit /b 1
:fail
echo.
echo [ERROR] Stopped. Read the message above, fix it, then run this file again to resume.
pause
exit /b 1
