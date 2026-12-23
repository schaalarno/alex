/*
 * Petit serveur statique pour le dashboard ALEX — zéro dépendance (Node standard).
 *
 * Le navigateur refuse de lire data/reponses.csv en file:// : il faut servir le
 * dossier market-research en HTTP. Ce script remplace l'ancien « python3 -m
 * http.server » qui passait par WSL.
 *
 * Usage :  node serveur.js [port]        (défaut : 8000)
 * Puis :   http://localhost:8000/dashboard.html
 *
 * Écoute uniquement sur 127.0.0.1 (local), comme l'ancien serveur.
 */
"use strict";

const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");

const PORT = Number(process.argv[2]) || 8000;
const RACINE = __dirname;

const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".csv": "text/csv; charset=utf-8",
  ".md": "text/markdown; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".ico": "image/x-icon",
};

const serveur = http.createServer((req, reponse) => {
  let chemin;
  try {
    chemin = decodeURIComponent(new URL(req.url, "http://localhost").pathname);
  } catch {
    reponse.writeHead(400, { "Content-Type": "text/plain; charset=utf-8" });
    reponse.end("400 — URL invalide\n");
    return;
  }
  if (chemin === "/" || chemin === "/index.html") chemin = "/dashboard.html"; // entrée du kit

  const cible = path.resolve(path.join(RACINE, chemin));
  // Refuser toute sortie du dossier market-research (../…)
  if (cible !== RACINE && !cible.startsWith(RACINE + path.sep)) {
    reponse.writeHead(403, { "Content-Type": "text/plain; charset=utf-8" });
    reponse.end("403 — accès refusé\n");
    return;
  }

  fs.stat(cible, (err, stats) => {
    if (err || !stats.isFile()) {
      reponse.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      reponse.end("404 — introuvable\n");
      return;
    }
    reponse.writeHead(200, {
      "Content-Type": TYPES[path.extname(cible).toLowerCase()] || "application/octet-stream",
      "Cache-Control": "no-store",
    });
    fs.createReadStream(cible).pipe(reponse);
  });
});

serveur.on("error", (err) => {
  if (err.code === "EADDRINUSE") {
    console.error(`Erreur : le port ${PORT} est déjà pris (fermer l'autre serveur, ou lancer : node serveur.js 8001).`);
  } else {
    console.error(err);
  }
  process.exit(1);
});

serveur.listen(PORT, "127.0.0.1", () => {
  console.log(`Dashboard ALEX servi sur http://localhost:${PORT}/dashboard.html`);
  console.log("Ctrl+C pour arrêter (ou fermer la fenêtre du serveur).");
});
