@echo off
chcp 65001 >nul
cd /d "%~dp0"

echo ========================================
echo   InfiPlot - Stopping game server
echo ========================================
echo.

set FOUND=0

rem ---- 1) Kill whatever is listening on port 3000 ----
for /f "tokens=5" %%P in ('netstat -ano ^| findstr /R /C:"LISTENING" ^| findstr ":3000 "') do (
    if not "%%P"=="0" (
        echo Killing process on port 3000  PID=%%P
        taskkill /F /PID %%P >nul 2>&1
        set FOUND=1
    )
)

rem ---- 2) Kill leftover Next.js / pnpm / node workers ----
rem     (only ones running from this project folder)
taskkill /F /FI "WINDOWTITLE eq *InfiPlot*" >nul 2>&1

for /f "tokens=2 delims=," %%S in ('tasklist /FI "IMAGENAME eq node.exe" /FO CSV /NH 2^>nul') do (
    set NODE_PID=%%~S
)
wmic process where "name='node.exe'" get processid,commandline /format:csv 2>nul | findstr /I "AIstory" | for /f "tokens=* delims=" %%L in ('more') do (
    echo Found node.exe running from this project
)

rem ---- 3) Report ----
netstat -ano | findstr /R /C:"LISTENING" | findstr ":3000 " >nul 2>&1
if errorlevel 1 (
    echo.
    echo [OK] Port 3000 is free. Game server stopped.
) else (
    echo.
    echo [WARN] Port 3000 is still in use. Close the black window manually.
)

echo.
pause