@echo off
setlocal
set "PYTHON_EXE=C:\Program Files\WindowsApps\OpenAI.CodexPrimaryRuntime.v26-1209-1414-0_26.1209.1414.0_x64__3k8sg7r9htsxt\dependencies\python\python.exe"

if not exist "%PYTHON_EXE%" (
  where py >nul 2>nul
  if not errorlevel 1 (
    set "PYTHON_EXE=py"
  ) else (
    where python >nul 2>nul
    if errorlevel 1 (
      echo 找不到 Python。請安裝 Python，或使用 README.md 的其他啟動方式。
      pause
      exit /b 1
    )
    set "PYTHON_EXE=python"
  )
)

set "PROJECT_DIR=%~dp0."
start "說走就走本機預覽伺服器" /D "%PROJECT_DIR%" "%PYTHON_EXE%" -m http.server 4173 --bind 127.0.0.1
timeout /t 2 /nobreak >nul
start "" "http://127.0.0.1:4173"
endlocal
