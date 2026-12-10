@echo off
setlocal
cd /d "%~dp0"

where npm >nul 2>nul
if errorlevel 1 (
  echo npm was not found. Please install Node.js and try again.
  pause
  exit /b 1
)

echo Building and starting Stammbaum locally...
echo Folder access works on http://127.0.0.1:4173
echo Close this window to stop the app.
echo.

call npm run app
if errorlevel 1 (
  echo.
  echo Failed to start. Make sure dependencies are installed: npm install
  pause
  exit /b 1
)

pause
