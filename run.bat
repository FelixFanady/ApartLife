@echo off
title HunianHub Frontend
cd /d "%~dp0frontend"

where node >nul 2>nul
if errorlevel 1 (
  echo [X] Node.js belum terpasang. Unduh di https://nodejs.org lalu jalankan lagi.
  pause
  exit /b 1
)

if not exist node_modules (
  echo [i] Memasang dependensi pertama kali, tunggu sebentar...
  call npm install --no-audit --no-fund
  if errorlevel 1 (
    echo [X] npm install gagal.
    pause
    exit /b 1
  )
)

echo.
echo [i] Menjalankan HunianHub di http://127.0.0.1:5173
echo [i] Browser akan terbuka otomatis. Tutup jendela ini untuk menghentikan.
echo.
call npm run dev -- --open

pause
