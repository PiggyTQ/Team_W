@echo off
setlocal EnableExtensions
title Avemly - Local Web Preview
pushd "%~dp0" || exit /b 1

if not exist "node_modules\vite\bin\vite.js" (
  echo Project dependencies are missing. Run npm ci in this folder once.
  goto failed
)

echo Opening the full local website with DeepSeek. Keep this window open.
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "scripts\start-local-web.ps1" %*
if errorlevel 1 goto failed

popd
exit /b 0

:failed
echo The local preview could not start.
pause
popd
exit /b 1
