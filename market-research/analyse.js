#!/usr/bin/env node
/*
 * Analyse des réponses du sondage ALEX (export Google Forms en CSV).
 *
 * Usage :
 *     node analyse.js data/reponses.csv [rapport.md]
 *
 * Aucune dépendance externe (Node.js standard uniquement, pas de npm install).
 * Les en-têtes de colonnes du CSV sont les textes des questions (tel qu'exportés
 * par Google Forms : "Horodatage", puis une colonne par question, une colonne par
 * option pour les questions multi-réponses).
 */
"use strict";

const fs = require("node:fs");
const path = require("node:path");

// (id, sous-chaîne distinctive de l'en-tête de colonne, type)
// type : "single" = une valeur par ligne | "multi" = une colonne par option |
//        "scale"  = numérique 1..5
const QUESTIONS = [
  ["Q1", "tranche d'âge", "single"],
  ["Q2", "vos proches", "single"],
  ["Q3", "liens avec les autres", "single"],
  ["Q4", "isolé", "single"],
  ["Q5", "rencontrer quelqu'un", "single"],
  ["Q6", "quelles activités", "multi"],
  ["Q7", "activités en groupe", "multi"],
  ["Q8", "payer pour ce temps", "single"],
  ["Q9", "tarif horaire", "single"],
  ["Q10", "être payé", "single"],
  ["Q11", "rassurerait", "multi"],
  ["Q12", "en personne", "single"],
  ["Q13", "confiez-vous", "scale"],
];

// Charge le CSV (RFC 4180 : champs guillemés, guillemets doublés, CRLF/LF)
// en gérant le BOM UTF-8 des exports Google Forms.
function chargerCsv(chemin) {
  let texte = fs.readFileSync(chemin, "utf8");
  if (texte.charCodeAt(0) === 0xfeff) texte = texte.slice(1);
  const lignes = [];
  let champ = "", ligne = [], dansGuillemets = false, i = 0;
  while (i < texte.length) {
    const c = texte[i];
    if (dansGuillemets) {
      if (c === '"') {
        if (texte[i + 1] === '"') { champ += '"'; i += 2; continue; }
        dansGuillemets = false; i++; continue;
      }
      champ += c; i++; continue;
    }
    if (c === '"') { dansGuillemets = true; i++; continue; }
    if (c === ",") { ligne.push(champ); champ = ""; i++; continue; }
    if (c === "\r") { i++; continue; }
    if (c === "\n") { ligne.push(champ); champ = ""; lignes.push(ligne); ligne = []; i++; continue; }
    champ += c; i++;
  }
  // Dernière ligne (si le fichier ne se termine pas par un saut de ligne)
  if (champ !== "" || ligne.length > 0) { ligne.push(champ); lignes.push(ligne); }
  const entetes = lignes.shift() || [];
  const largeur = entetes.length;
  const donnees = lignes.map((r) => {
    const sortie = new Array(largeur).fill("");
    for (let j = 0; j < Math.min(r.length, largeur); j++) sortie[j] = r[j];
    return sortie;
  });
  return { entetes, lignes: donnees };
}

// Retourne les indexes des colonnes dont l'en-tête contient la question
// (insensible à la casse).
function trouverColonnes(entetes, aiguille) {
  const bas = aiguille.toLowerCase();
  const indexes = [];
  entetes.forEach((h, i) => { if (h.toLowerCase().includes(bas)) indexes.push(i); });
  return indexes;
}

// Distribution d'une question à choix unique (vides ignorées), triée par
// nombre décroissant ; ex-aequo : ordre d'apparition (comme Counter.most_common).
function analyserSimple(lignes, idx) {
  const comptes = new Map();
  for (const ligne of lignes) {
    const v = (ligne[idx] || "").trim();
    if (v !== "") comptes.set(v, (comptes.get(v) || 0) + 1);
  }
  const entrees = [...comptes.entries()].sort((a, b) => b[1] - a[1]); // tri stable
  return entrees.length ? entrees : null;
}

// Pour chaque option (une colonne par option dans l'export Google Forms) :
// une option est répondue si la cellule est non vide.
function analyserMulti(lignes, entetes, indexes) {
  const result = [];
  for (const idx of indexes) {
    const option = entetes[idx];
    let nombre = 0;
    for (const ligne of lignes) if ((ligne[idx] || "").trim() !== "") nombre++;
    if (nombre) result.push({ option, nombre });
  }
  return result.length ? result : null;
}

// Échelle 1..5 : moyenne + distribution.
function analyserEchelle(lignes, idx) {
  const valeurs = [];
  for (const ligne of lignes) {
    const brut = (ligne[idx] || "").trim();
    if (/^\d+$/.test(brut)) valeurs.push(parseInt(brut, 10));
  }
  if (valeurs.length === 0) return null;
  const distribution = new Map();
  for (const v of valeurs) distribution.set(v, (distribution.get(v) || 0) + 1);
  return {
    moyenne: Math.round((valeurs.reduce((s, x) => s + x, 0) / valeurs.length) * 100) / 100,
    distribution,
    n: valeurs.length,
  };
}

function pct(nombre, total) {
  return total ? `${(100 * nombre / total).toFixed(1)} %` : "—";
}

function fmtSimple(entrees, total, titre) {
  const sortie = [`### ${titre}`, "", "| Réponse | Nombre | % |", "|---|---:|---:|"];
  for (const [valeur, nombre] of entrees) {
    sortie.push(`| ${valeur || "(vide)"} | ${nombre} | ${pct(nombre, total)} |`);
  }
  return sortie.join("\n");
}

// Croisement : pour chaque valeur de la colonne A, distribution de la colonne B.
function croisement(lignes, entetes, idxA, idxB) {
  const nomA = entetes[idxA], nomB = entetes[idxB];
  const groupes = new Map();
  for (const ligne of lignes) {
    const a = (ligne[idxA] || "").trim();
    const b = (ligne[idxB] || "").trim();
    if (a !== "" && b !== "") {
      if (!groupes.has(a)) groupes.set(a, new Map());
      const g = groupes.get(a);
      g.set(b, (g.get(b) || 0) + 1);
    }
  }
  if (groupes.size === 0) return null;
  const toutesB = [...new Set([...groupes.values()].flatMap((g) => [...g.keys()]))].sort();
  const sortie = [`### Croisement : ${nomA} × ${nomB}`, ""];
  sortie.push("| " + nomA + " | " + toutesB.join(" | ") + " | Total |");
  sortie.push("|---".repeat(toutesB.length + 2) + "|");
  for (const a of [...groupes.keys()].sort()) {
    const comptes = groupes.get(a);
    const total = [...comptes.values()].reduce((s, x) => s + x, 0);
    sortie.push(`| ${a} | ${toutesB.map((b) => comptes.get(b) || 0).join(" | ")} | ${total} |`);
  }
  return sortie.join("\n");
}

function main() {
  const args = process.argv.slice(2);
  if (args.length < 1) {
    console.log("Usage : node analyse.js <export.csv> [rapport.md]");
    console.log("Exemple : node analyse.js data/reponses.csv data/rapport.md");
    process.exit(1);
  }
  const csvChemin = args[0];
  const rapportChemin = args.length > 1 ? args[1] : "rapport.md";

  if (!fs.existsSync(csvChemin)) {
    console.log(`Erreur : fichier introuvable : ${csvChemin}`);
    process.exit(1);
  }

  const { entetes, lignes } = chargerCsv(csvChemin);
  const total = lignes.length;
  console.log(`${total} réponses chargées depuis ${csvChemin}`);

  if (total === 0) {
    console.log("Aucune réponse à analyser.");
    process.exit(1);
  }

  const sections = [];
  sections.push(`# Rapport d'enquête — ALEX\n\nGénéré par \`analyse.js\`.\n\n**${total} réponses** analysées.\n`);

  const resolu = {};
  for (const [qId, aiguille, type] of QUESTIONS) {
    const indexes = trouverColonnes(entetes, aiguille);
    if (indexes.length === 0) {
      console.log(`⚠️  ${qId} : aucune colonne trouvée pour « ${aiguille} » — vérifier l'export CSV`);
      continue;
    }
    resolu[qId] = { indexes, type };

    const titre = `${qId} — ${aiguille}`;
    if (type === "single") {
      const entrees = analyserSimple(lignes, indexes[0]);
      if (entrees) sections.push(fmtSimple(entrees, total, titre));
    } else if (type === "multi") {
      const multi = analyserMulti(lignes, entetes, indexes);
      if (multi) {
        const sortie = [`### ${titre}`, "", "| Option | Nombre | % des répondants |", "|---|---:|---:|"];
        const tries = [...multi].sort((a, b) => b.nombre - a.nombre); // ex-aequo : ordre des colonnes
        for (const { option, nombre } of tries) {
          sortie.push(`| ${option} | ${nombre} | ${pct(nombre, total)} |`);
        }
        sections.push(sortie.join("\n"));
      }
    } else if (type === "scale") {
      const echelle = analyserEchelle(lignes, indexes[0]);
      if (echelle) {
        const sortie = [
          `### ${titre}`,
          "",
          `**Moyenne : ${echelle.moyenne} / 5** (n = ${echelle.n})`,
          "",
          "| Valeur | Nombre |",
          "|---|---:|",
        ];
        for (const valeur of [...echelle.distribution.keys()].sort((a, b) => a - b)) {
          sortie.push(`| ${valeur} | ${echelle.distribution.get(valeur)} |`);
        }
        sections.push(sortie.join("\n"));
      }
    }
  }

  // Croisements clés pour les décisions produit
  // Q2 (nombre de proches) × Q5 (ouverture à rencontrer un inconnu) :
  //   ceux qui manquent de lien sont-ils plus ouverts ?
  // Q4 (isolement) × Q8 (payer pour du temps) :
  //   les personnes isolées sont-elles plus ouvertes pour payer ?
  const q2 = resolu["Q2"], q5 = resolu["Q5"], q4 = resolu["Q4"], q8 = resolu["Q8"];
  if (q2 && q5) {
    const tab = croisement(lignes, entetes, q2.indexes[0], q5.indexes[0]);
    if (tab) sections.push(tab);
  }
  if (q4 && q8) {
    const tab = croisement(lignes, entetes, q4.indexes[0], q8.indexes[0]);
    if (tab) sections.push(tab);
  }

  fs.mkdirSync(path.dirname(rapportChemin), { recursive: true });
  fs.writeFileSync(rapportChemin, sections.join("\n\n"), "utf8");
  console.log(`Rapport écrit : ${rapportChemin}`);

  // Résumé console des décisions clés
  console.log("\n--- Résumé pour les décisions produit ---");
  for (const [qId, aiguille] of [["Q4", "isolé"], ["Q5", "rencontrer quelqu'un"], ["Q8", "payer pour ce temps"],
                                  ["Q9", "tarif horaire"], ["Q10", "être payé"]]) {
    const entree = resolu[qId];
    if (!entree) continue;
    const entrees = entree.type === "single" ? analyserSimple(lignes, entree.indexes[0]) : null;
    if (entrees) {
      const [topValeur, topNombre] = entrees[0];
      console.log(`${qId} (${aiguille}) : majorité = « ${topValeur} » (${pct(topNombre, total)})`);
    }
  }
}

main();
