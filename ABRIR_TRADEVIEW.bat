@echo off
title TradeView Pro Hybrid
cd /d "%~dp0"

if not exist "node_modules" (
  echo Instalando dependencias pela primeira vez...
  call npm install
)

echo Iniciando TradeView Pro Hybrid em http://localhost:5173 ...
start "" cmd /c "timeout /t 2 /nobreak >nul && start http://localhost:5173"
call npm run dev
pause
