@echo off
title ApartLife / HunianHub - Local Dev (Go + Vite)
setlocal

echo.
echo =================================================
echo   HunianHub - Local Backend ^& Frontend (No Docker)
echo =================================================
echo.

where go >nul 2>nul
if errorlevel 1 (
  echo [X] Go belum terpasang. Unduh di https://golang.org lalu coba lagi.
  pause & exit /b 1
)

where node >nul 2>nul
if errorlevel 1 (
  echo [X] Node.js belum terpasang. Unduh di https://nodejs.org lalu coba lagi.
  pause & exit /b 1
)

echo [1/3] Menjalankan migrasi database backend...
cd /d "%~dp0backend"
go run ./cmd/migrate
if errorlevel 1 (
  echo [!] Migrasi gagal atau database belum siap. Pastikan DATABASE_URL di backend\.env benar.
  pause & exit /b 1
)

echo.
echo [2/3] Menyalakan backend Go di http://127.0.0.1:8080 ...
start "HunianHub Backend (Go)" cmd /k "cd /d "%~dp0backend" && go run ./cmd/api"

timeout /t 3 /nobreak >nul

echo.
echo [3/3] Menyiapkan dan menyalakan frontend Vite di http://127.0.0.1:5173 ...
cd /d "%~dp0frontend"
if not exist node_modules (
  echo [i] Menginstal dependensi frontend...
  call npm install --no-audit --no-fund
  if errorlevel 1 (
    echo [X] npm install gagal.
    pause & exit /b 1
  )
)

call npm run dev -- --open
pause
