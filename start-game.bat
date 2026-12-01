@echo off
cd /d "%~dp0"
where node >nul 2>nul
if %errorlevel%==0 (
    node server.mjs
) else if exist "%LOCALAPPDATA%\Programs\Qoder\Qoder.exe" (
    set ELECTRON_RUN_AS_NODE=1
    "%LOCALAPPDATA%\Programs\Qoder\Qoder.exe" server.mjs
) else (
    echo Node.js was not found. Install Node.js or run this project with npm start.
)
pause
