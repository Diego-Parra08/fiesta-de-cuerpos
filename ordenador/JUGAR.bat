@echo off
rem  Fiesta de Cuerpos en tu ordenador: doble clic y a jugar.
rem  Lo que hace esta en juego\ordenador\encender.js
title Fiesta de Cuerpos
chcp 65001 >nul 2>nul
if not exist "%~dp0juego\ordenador\encender.js" goto sinjuego
cd /d "%~dp0juego"

rem  --- Node.js es el programa que hace funcionar el juego ---
set "NODE=%~dp0juego\node\node.exe"
if exist "%NODE%" goto encender
where node >nul 2>nul
if errorlevel 1 goto descargar
node -e "process.exit(parseInt(process.versions.node)>=18?0:1)" >nul 2>nul
if errorlevel 1 goto descargar
set "NODE=node"
goto encender

:descargar
echo.
echo   Primera vez: descargo Node.js, el programa que hace funcionar el juego.
echo   Son unos 85 MB de su web oficial (nodejs.org). Solo se hace una vez.
echo.
if not exist node mkdir node
curl.exe -fL --progress-bar -o "node\descarga.tmp" "https://nodejs.org/dist/v22.24.0/win-x64/node.exe"
if errorlevel 1 goto sininternet
rem  Se comprueba que es exactamente el archivo oficial
set "HUELLA="
for /f "skip=1 delims=" %%h in ('certutil -hashfile node\descarga.tmp SHA256') do if not defined HUELLA set "HUELLA=%%h"
if /i not "%HUELLA: =%"=="f691be7921d1e32d13307f3ed4ef16958d2ea36b69586c5a51043cbd220ca825" goto estropeado
move /y "node\descarga.tmp" "node\node.exe" >nul

:encender
"%NODE%" ordenador\encender.js
echo.
pause
exit /b

:sininternet
echo.
echo   No se ha podido descargar. Mira que tengas internet y vuelve a hacer doble clic.
echo.
pause
exit /b 1

:estropeado
del "node\descarga.tmp" >nul 2>nul
echo.
echo   La descarga ha llegado mal y la he borrado. Vuelve a hacer doble clic.
echo.
pause
exit /b 1

:sinjuego
echo.
echo   No encuentro la carpeta "juego". Tiene que estar al lado de este archivo.
echo.
pause
exit /b 1
