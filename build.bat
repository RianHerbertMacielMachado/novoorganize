@echo off
:: ============================================================
::  FiveM Map Organizer — Build Script (Windows)
::  Gera FiveMMapOrganizer.exe na pasta dist/
:: ============================================================
title FiveM Map Organizer - Build

echo.
echo  ================================================
echo    FiveM Map Organizer - Build para Windows
echo  ================================================
echo.

:: ── 1. Verifica Python ──────────────────────────────────────
python --version >nul 2>&1
if errorlevel 1 (
    echo  [ERRO] Python nao encontrado no PATH.
    echo         Instale Python 3.10+ em https://www.python.org
    pause
    exit /b 1
)
python --version

:: ── 2. Instala / atualiza dependencias ──────────────────────
echo.
echo  [1/3] Instalando dependencias...
python -m pip install --upgrade pip --quiet
python -m pip install -r requirements.txt --quiet
if errorlevel 1 (
    echo  [ERRO] Falha ao instalar dependencias.
    pause
    exit /b 1
)
echo  OK - customtkinter + pyinstaller instalados

:: ── 3. Limpa build anterior ─────────────────────────────────
echo.
echo  [2/3] Limpando build anterior...
if exist "dist\FiveMMapOrganizer.exe" del /f /q "dist\FiveMMapOrganizer.exe"
if exist "build" rmdir /s /q "build"
echo  OK

:: ── 4. Compila o .exe ───────────────────────────────────────
echo.
echo  [3/3] Compilando FiveMMapOrganizer.exe ...
echo        (pode demorar 1-3 minutos na primeira vez)
echo.
pyinstaller FiveMMapOrganizer.spec --clean --noconfirm
if errorlevel 1 (
    echo.
    echo  [ERRO] Compilacao falhou. Verifique o log acima.
    pause
    exit /b 1
)

:: ── 5. Resultado ────────────────────────────────────────────
echo.
echo  ================================================
echo    BUILD CONCLUIDO COM SUCESSO!
echo  ================================================
echo.
echo  Executavel gerado em:
echo    dist\FiveMMapOrganizer.exe
echo.
echo  Tamanho:
dir "dist\FiveMMapOrganizer.exe" | findstr "FiveMMapOrganizer"
echo.

:: Pergunta se quer abrir a pasta dist/
set /p OPEN="  Abrir pasta dist/ agora? (S/N): "
if /i "%OPEN%"=="S" explorer dist

echo.
pause
