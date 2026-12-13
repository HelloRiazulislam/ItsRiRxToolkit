export default function handler(req, res) {
  res.setHeader('Content-Type', 'application/x-bat; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="ItsRiRx-ToolKit.bat"');
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');

  const batContent = `@echo off
:: ============================================================================
::  ItsRiRx Windows Tool Kit - 1-Click Desktop Launcher
::  Compatibility: Windows 10, Windows 11 (64-bit)
:: ============================================================================
title ItsRiRx Windows Tool Kit
color 0b

:: 1. Safely unblock file from browser Mark-of-the-Web
powershell.exe -NoProfile -ExecutionPolicy Bypass -Command "Unblock-File -LiteralPath '%~f0' -ErrorAction SilentlyContinue" >nul 2>&1

:: 2. Check for Administrator privileges
net session >nul 2>&1
if %errorlevel% neq 0 (
    echo [INFO] Administrator rights required. Requesting elevation...
    powershell.exe -NoProfile -ExecutionPolicy Bypass -Command "Start-Process -FilePath 'cmd.exe' -ArgumentList '/k \"\"%~f0\"\"' -Verb RunAs" >nul 2>&1
    if %errorlevel% neq 0 (
        echo.
        echo [!] Automatic elevation could not proceed.
        echo [!] Please right-click this file and choose: 'Run as administrator'
        echo.
        echo Press any key to close this window...
        pause >nul
    )
    exit /b
)

cd /d "%~dp0"

cls
echo ============================================================================
echo   ItsRiRx Windows Tool Kit - Launching remote suite...
echo ============================================================================
echo.
set "TARGET_PS1=%TEMP%\\itsrirx_toolkit.ps1"
if exist "%TARGET_PS1%" del /f /q "%TARGET_PS1%" >nul 2>&1

where curl.exe >nul 2>&1
if %errorlevel% equ 0 (
    curl.exe -s -L -f --connect-timeout 10 -o "%TARGET_PS1%" "https://itsrirx-toolkit.vercel.app/i"
)

if not exist "%TARGET_PS1%" (
    powershell.exe -NoProfile -ExecutionPolicy Bypass -Command "[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12; (New-Object Net.WebClient).DownloadFile('https://itsrirx-toolkit.vercel.app/i', '%TARGET_PS1%')" >nul 2>&1
)

if exist "%TARGET_PS1%" (
    powershell.exe -NoProfile -ExecutionPolicy Bypass -Command "Unblock-File -LiteralPath '%TARGET_PS1%' -ErrorAction SilentlyContinue" >nul 2>&1
    powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%TARGET_PS1%"
) else (
    powershell.exe -NoProfile -ExecutionPolicy Bypass -Command "irm 'https://itsrirx-toolkit.vercel.app/i' | iex"
)

echo.
echo ============================================================================
echo   All tasks finished! Press any key to close this window...
echo ============================================================================
pause >nul
exit
`;

  return res.status(200).send(batContent);
}
