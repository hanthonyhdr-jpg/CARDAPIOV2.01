@echo off
chcp 65001 >nul
setlocal enabledelayedexpansion

set "DIR=%~dp0"

:MENU
cls
echo.
echo  +=======================================================+
echo  ^|   GERADOR DE CARDAPIO DIGITAL MULTI-CLIENTES         ^|
echo  +=======================================================+
echo.
echo    [1] Iniciar Servidor Backend (Node.js + SQLite)
echo    [2] Abrir Painel Gerador no Navegador (Localhost)
echo    [3] Instalar / Atualizar Dependencias (npm install)
echo    [4] Sair
echo.
set "OPC="
set /p "OPC=   Escolha uma opcao: "

if "!OPC!"=="1" goto INICIAR
if "!OPC!"=="2" goto ABRIR
if "!OPC!"=="3" goto INSTALAR
if "!OPC!"=="4" goto SAIR

echo   [!] Opcao invalida.
timeout /t 2 /nobreak >nul
goto MENU

:INICIAR
cls
echo [*] Iniciando servidor Node.js...
echo [i] Pressione Ctrl+C para encerrar o servidor.
echo.
start "" http://localhost:3000
node "%DIR%src\server.js"
set "ERR=!errorlevel!"
if not "!ERR!"=="0" (
    echo.
    echo [ERRO] Falha ao executar o servidor.
    pause
)
goto MENU

:ABRIR
cls
echo [*] Abrindo painel no navegador...
start "" http://localhost:3000
timeout /t 2 /nobreak >nul
goto MENU

:INSTALAR
cls
echo [*] Instalando dependencias do projeto...
npm install
set "ERR=!errorlevel!"
if "!ERR!"=="0" (
    echo [OK] Dependencias instaladas com sucesso!
) else (
    echo [ERRO] Falha ao instalar dependencias via npm.
)
pause
goto MENU

:SAIR
echo Ate logo!
timeout /t 1 /nobreak >nul
endlocal
exit /b 0
