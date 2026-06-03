@echo off
title Port ^& Process Manager Launcher
echo ===================================================
echo        Port ^& Process Manager launcher
echo ===================================================
echo.

:: Check Node.js installation
where node >nul 2>nul
if %errorlevel% neq 0 (
    echo [ERROR] Node.js is not installed or not in PATH.
    echo Please install Node.js from https://nodejs.org to run this tool.
    pause
    exit /b 1
)

:: Install dependencies if not already done
if not exist node_modules (
    echo [INFO] Installing root dependencies...
    call npm install
)

if not exist frontend\node_modules (
    echo [INFO] Installing frontend dependencies...
    call npm --prefix frontend install
)

:: Build frontend if dist doesn't exist
if not exist frontend\dist (
    echo [INFO] Building frontend production bundle...
    call npm run build
)

echo [INFO] Starting server and opening dashboard...
:: Wait 1 second before opening browser so Express has time to bind to the port
start "" "http://localhost:3001"
call npm start

pause
