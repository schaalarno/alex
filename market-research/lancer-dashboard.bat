@echo off
rem ============================================================
rem  Dashboard ALEX - petit serveur local + navigateur
rem
rem  Le navigateur refuse de lire data/reponses.csv en file://,
rem  il faut donc servir le dossier market-research en HTTP.
rem  Le serveur est lance par Node (serveur.js, zero dependance).
rem ============================================================
setlocal
where node >nul 2>nul
if errorlevel 1 (
  echo  Node.js est requis mais absent du PATH.
  echo  Installer : winget install OpenJS.NodeJS.LTS  (ou https://nodejs.org)
  pause
  exit /b 1
)
start "serveur-dashboard-ALEX" /min node "%~dp0serveur.js"
timeout /t 3 /nobreak >nul
start "" "http://localhost:8000/dashboard.html"

echo.
echo  Dashboard : http://localhost:8000/dashboard.html
echo  Pour stopper le serveur : fermer la fenetre minimisee "serveur-dashboard-ALEX".
echo.
pause
