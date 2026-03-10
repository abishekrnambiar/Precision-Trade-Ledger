@echo off
setlocal

cd /d "%~dp0"

for /f "tokens=5" %%P in ('netstat -ano ^| findstr /r /c:":8000 .*LISTENING"') do (
    taskkill /PID %%P /F >nul 2>nul
)

where py >nul 2>nul
if %errorlevel%==0 (
    start "Trading Calendar Server" cmd /k py -3 server.py
) else (
    where python >nul 2>nul
    if %errorlevel%==0 (
        start "Trading Calendar Server" cmd /k python server.py
    ) else (
        echo Python was not found in PATH.
        echo Install Python 3 and try again.
        pause
        exit /b 1
    )
)

timeout /t 2 /nobreak >nul
start "" http://127.0.0.1:8000

echo Trading project started.
echo Server is running in a separate window.
exit /b 0
