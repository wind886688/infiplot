@echo off
setlocal
title InfiPlot Game Server
cd /d "F:\AI\AIstory"

echo ========================================
echo   InfiPlot - Starting game server
echo ========================================
echo.

where node >nul 2>nul
if errorlevel 1 (
  echo [ERROR] Node.js was not found. Please install Node.js 22 or newer.
  pause
  exit /b 1
)

if not exist "F:\AI\AIstory\node_modules\next\package.json" (
  echo [INFO] Dependencies are missing. Running pnpm install ...
  call pnpm install
  if errorlevel 1 (
    echo [ERROR] pnpm install failed. Check the internet connection and try again.
    pause
    exit /b 1
  )
)

rem --- If the server is already running, just open the browser ---
netstat -ano | findstr /R /C:"LISTENING" | findstr ":3000 " >nul 2>&1
if not errorlevel 1 (
  echo [INFO] Game server is already running. Opening browser ...
  start "" "http://localhost:3000"
  timeout /t 3 >nul
  exit /b 0
)

rem --- Local text model (basalt, port 47631) is required to generate stories ---
netstat -ano | findstr /R /C:"LISTENING" | findstr ":47631 " >nul 2>&1
if errorlevel 1 (
  echo [INFO] Local text model is not running. Starting it in a separate window ...
  echo        It takes about 45-60 seconds to load. Please wait before starting a story.
  if exist "F:\basalt\start_basalt.bat" (
    start "" "F:\basalt\start_basalt.bat"
  ) else (
    echo [WARN] F:\basalt\start_basalt.bat not found. Start the text model manually.
  )
  echo.
)

echo [INFO] Starting Next.js dev server in webpack mode ...
start "" powershell -NoProfile -WindowStyle Hidden -Command "for($i=0;$i -lt 180;$i++){ if(Get-NetTCPConnection -LocalPort 3000 -State Listen -ErrorAction SilentlyContinue){ Start-Process 'http://localhost:3000'; break }; Start-Sleep -Seconds 1 }"
call pnpm exec next dev --webpack

echo.
echo [INFO] Game server stopped.
pause
