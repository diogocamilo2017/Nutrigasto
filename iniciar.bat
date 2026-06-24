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

:: Verificar se o Node.js está instalado
where node >nul 2>&1
if %errorlevel% neq 0 (
    echo [ERRO] Node.js nao encontrado!
    echo Por favor instale o Node.js em: https://nodejs.org
    echo.
    pause
    exit /b 1
)

:: Navegar para o diretório do aplicativo
cd /d "%~dp0"

:: Verificar se a pasta node_modules existe
if not exist "node_modules" (
    echo [INFO] Instalando dependencias pela primeira vez...
    echo Aguarde, isso pode levar alguns minutos...
    echo.
    call npm install
    if %errorlevel% neq 0 (
        echo [ERRO] Falha ao instalar dependencias!
        pause
        exit /b 1
    )
)

:: Verificar arquivo .env
if not exist ".env" (
    echo [AVISO] Arquivo .env nao encontrado!
    echo Criando .env a partir do .env.example...
    copy ".env.example" ".env" >nul
    echo [OK] .env criado. Configure a GEMINI_API_KEY antes de usar analise por imagem.
    echo.
)

echo [OK] Dependencias verificadas.
echo [OK] Banco de dados: nutrigasto.db (SQLite)
echo.
echo  Iniciando o servidor...
echo  O aplicativo sera aberto automaticamente no seu navegador.
echo  Caso nao abra, acesse: http://localhost:3000
echo.
echo  [Para encerrar, feche esta janela ou pressione Ctrl+C]
echo.

:: Abre o navegador automaticamente após o servidor subir (aguarda ~3 segundos)
start /b cmd /c "ping 127.0.0.1 -n 4 >nul && start http://localhost:3000"

:: Inicia o servidor do app
call npm run dev

echo.
echo Servidor encerrado.
pause
