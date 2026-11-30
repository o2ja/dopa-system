@echo off
rem Dopa print bridge setup for the Windows POS PC. Safe to run again.
cd /d "%~dp0"
where node >nul 2>nul || goto :nonode
node -e "const [a,b]=process.versions.node.split('.').map(Number);process.exit(a>20||(a===20&&b>=12)?0:1)" || goto :nonode

rem Use the node_modules copied on the flash drive if it works here, otherwise install (needs internet).
node -e "import('@napi-rs/canvas').catch(()=>process.exit(1))" 2>nul || call npm ci --omit=dev || goto :failed
if not exist .env copy .env.example .env >nul
node test-render.js || goto :failed

echo.
echo Setup OK. Next:
echo   1. Edit .env: API_BASE_URL, BRANCH_ID, BRIDGE_SECRET, then set DRY_RUN=false
echo   2. npm run test-printers -- --kick-drawer
echo   3. npm start   (24/7 auto-start: see WINDOWS_SETUP.md)
if /i not "%~1"=="/nopause" pause
exit /b 0

:nonode
echo Node.js 20.12 or newer is required. Install it from https://nodejs.org and run this again.
if /i not "%~1"=="/nopause" pause
exit /b 1

:failed
echo Setup failed, see the error above. (Installing packages needs an internet connection.)
if /i not "%~1"=="/nopause" pause
exit /b 1
