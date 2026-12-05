@echo off
title ApartLife - Backend + Frontend
setlocal

echo.
echo =======================================
echo  ApartLife - Jalankan Semua Layanan
echo =======================================
echo.

:: ---------- Cek prasyarat ----------
where go >nul 2>nul
if errorlevel 1 (
  echo [X] Go belum terpasang. Unduh di https://golang.org lalu jalankan lagi.
  pause & exit /b 1
)

where node >nul 2>nul
if errorlevel 1 (
  echo [X] Node.js belum terpasang. Unduh di https://nodejs.org lalu jalankan lagi.
  pause & exit /b 1
)

where docker >nul 2>nul
if errorlevel 1 (
  echo [!] Docker tidak ditemukan - lewati PostgreSQL via Docker.
  echo [!] Pastikan PostgreSQL sudah berjalan manual di port 8181.
) else (
  echo [i] Menjalankan PostgreSQL via Docker Compose...
  docker compose -f "%~dp0docker-compose.yml" up -d
  if errorlevel 1 (
    echo [X] Docker Compose gagal.
    pause & exit /b 1
  )
  echo [i] Menunggu PostgreSQL siap...
  timeout /t 5 /nobreak >nul
)

:: ---------- Migrasi database ----------
echo.
echo [i] Menjalankan migrasi database...
cd /d "%~dp0backend"
go run ./cmd/migrate
if errorlevel 1 (
  echo [!] Migrasi gagal atau sudah terpasang - lanjut...
)

:: ---------- Backend di jendela baru ----------
echo.
echo [i] Menjalankan backend Go di http://127.0.0.1:8080 ...
start "ApartLife Backend" cmd /k "cd /d "%~dp0backend" && go run ./cmd/api"

:: Tunggu backend siap
timeout /t 3 /nobreak >nul

:: ---------- Frontend ----------
echo [i] Memasang dependensi frontend jika perlu...
cd /d "%~dp0frontend"
if not exist node_modules (
  call npm install --no-audit --no-fund
  if errorlevel 1 (
    echo [X] npm install gagal.
    pause & exit /b 1
  )
)

echo.
echo [i] Menjalankan frontend di http://127.0.0.1:5173
echo [i] Tutup jendela ini untuk menghentikan frontend.
echo.
call npm run dev -- --open

pause
