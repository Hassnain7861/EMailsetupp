@echo off
echo ============================================================
echo   Bulk Mailer - Local Dev Startup
echo ============================================================
echo.

REM Check Docker is running
docker ps >nul 2>&1
if errorlevel 1 (
    echo [!] Docker is not running. Opening Docker Desktop...
    start "" "C:\Program Files\Docker\Docker\Docker Desktop.exe"
    echo     Waiting 60 seconds for Docker to start...
    timeout /t 60 /nobreak >nul
    docker ps >nul 2>&1
    if errorlevel 1 (
        echo [ERROR] Docker still not ready. Please open Docker Desktop manually and wait
        echo         for it to show "Engine running", then run this script again.
        pause
        exit /b 1
    )
)

echo [OK] Docker is running.
echo.
echo [1/2] Starting database + API + frontend...
echo       This will build images on the first run (takes 3-5 minutes).
echo       Subsequent starts are fast.
echo.
docker compose up --build

echo.
echo [!] Stack stopped.
pause
