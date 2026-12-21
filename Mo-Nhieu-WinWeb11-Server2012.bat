@echo off
chcp 65001 >nul
setlocal EnableExtensions EnableDelayedExpansion

cd /d "%~dp0"
set "EXE_NAME=WinWeb11-Server2012-Portable.exe"
set "PROFILES_DIR=%~dp0Profiles_Server2012"

if not exist "%EXE_NAME%" (
    echo [LOI] Khong tim thay file "%EXE_NAME%" trong thu muc:
    echo %~dp0
    echo.
    echo Hay chep file .bat nay vao cung thu muc voi "%EXE_NAME%" roi chay lai.
    pause
    exit /b 1
)

echo =======================================================
echo   KHOI CHAY NHIEU CUA SO WINWEB 11 (SERVER 2012)
echo =======================================================
echo.
set "COUNT=2"
set /p "COUNT=Nhap so cua so muon mo (mac dinh 2): "

echo(!COUNT!| findstr /r "^[1-9][0-9]*$" >nul
if errorlevel 1 (
    echo [LOI] Vui long nhap mot so nguyen duong hop le (vd: 2, 3, 4).
    pause
    exit /b 1
)

if not exist "%PROFILES_DIR%" mkdir "%PROFILES_DIR%"

echo.
echo Dang khoi chay !COUNT! cua so WinWeb 11 Server 2012 (du lieu tach biet)...
echo.

for /l %%i in (1,1,!COUNT!) do (
    set "DATA_DIR=%PROFILES_DIR%\MayAo_%%i"
    if not exist "!DATA_DIR!" mkdir "!DATA_DIR!"
    echo [%%i/!COUNT!] Dang mo MayAo_%%i...
    start "" "%EXE_NAME%" --user-data-dir="!DATA_DIR!"
    if %%i LSS !COUNT! timeout /t 2 /nobreak >nul
)

echo.
echo Da gui lenh mo !COUNT! cua so. Moi cua so se tu hien trong vai giay!
pause
