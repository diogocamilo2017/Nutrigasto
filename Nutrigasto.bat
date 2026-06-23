@echo off
title Nutrigasto - Analisador de Cupons Fiscais
color 0A
cls

echo.
echo  ================================================
echo    _   _       _        _                 _
echo   ^| ^\ ^| ^|_   _^| ^|_ _ __^(_) __ _  __ _ ___^| ^|_ ___
echo   ^|  \^| ^| ^| ^| ^| __^| '__^| ^|/ _` ^|/ _` / __^| __/ _ \
echo   ^| ^|\  ^| ^|_^| ^| ^|_^| ^|  ^| ^| (_^| ^| (_^| \__ \ ^|_  __/
echo   ^|_^| \_^|\__,_^|\__^|_^|  ^|_^|\__, ^|\__,_^|___/\__^|\___^|
echo                             ^|___/
echo  ================================================
echo   Analisador Nutricional de Compras com IA
echo  ================================================
echo.

:: Check Node.js
where node >nul 2>&1
if %errorlevel% neq 0 (
    echo [ERRO] Node.js nao encontrado!
    echo Por favor instale o Node.js em: https://nodejs.org
    echo.
    pause
    exit /b 1
)

:: Go to app directory
cd /d "%~dp0"

:: Check if node_modules exists
if not exist "node_modules" (
    echo [INFO] Instalando dependencias pela primeira vez...
    echo Aguarde, isso pode levar alguns minutos...
    echo.
    npm install
    if %errorlevel% neq 0 (
        echo [ERRO] Falha ao instalar dependencias!
        pause
        exit /b 1
    )
)

:: Check .env
if not exist ".env" (
    echo [AVISO] Arquivo .env nao encontrado!
    echo Criando .env a partir do .env.example...
    copy ".env.example" ".env" >nul
    echo [OK] .env criado. Configure a GEMINI_API_KEY antes de usar analise por imagem.
    echo.
)

echo [OK] Dependencias verificadas
echo [OK] Banco de dados: nutrigasto.db (SQLite)
echo.
echo  Iniciando servidor...
echo  Acesse em: http://localhost:3000
echo.
echo  [Para encerrar, feche esta janela ou pressione Ctrl+C]
echo.

npm run dev

echo.
echo  Servidor encerrado.
pause
