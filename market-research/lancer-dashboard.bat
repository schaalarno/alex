@echo off
rem ============================================================
rem  Dashboard ALEX - petit serveur local + navigateur
rem
rem  Le navigateur refuse de lire data/reponses.csv en file://,
rem  il faut donc servir le dossier market-research en HTTP.
rem  Le serveur est lance via WSL (ce poste n'a pas de Python natif).
rem ============================================================
setlocal
set "DIR=%~dp0"
set "DIR=%DIR:~0,-1%"
set "DIR=%DIR:\=/%"
set "DIR=%DIR:C:/=/mnt/c/%"

rem Serveur dans une fenetre minimisee, puis le navigateur apres 3 s.
start "serveur-dashboard-ALEX" /min wsl -d Ubuntu --cd "%DIR%" python3 -m http.server 8000 --bind 127.0.0.1
timeout /t 3 /nobreak >nul
start "" "http://localhost:8000/dashboard.html"

echo.
echo  Dashboard : http://localhost:8000/dashboard.html
echo  Pour stopper le serveur : fermer la fenetre minimisee "serveur-dashboard-ALEX".
echo  (Si le port 8000 est deja pris ou WSL absent : installer Python puis remplacer
echo   la ligne "start ... wsl ..." par  python -m http.server 8000 --bind 127.0.0.1)
echo.
pause