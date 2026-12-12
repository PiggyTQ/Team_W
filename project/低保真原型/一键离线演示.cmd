@echo off
setlocal EnableExtensions
pushd "%~dp0" || exit /b 1
set "CAREER_API_PROXY="
set "VITE_AUTH_MODE=demo"
set "VITE_LOCAL_SOURCE_PREVIEW=1"
echo Offline demo only. AI answers are prerecorded.
node "node_modules\vite\bin\vite.js" --mode development --host 127.0.0.1 --port 5198 --no-strictPort --open /scripts/local-web-preview.html
popd
