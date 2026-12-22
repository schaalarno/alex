/*
 * Dashboard — enquête ALEX (étude de marché).
 *
 * Affiche les réponses du sondage (export CSV de Google Forms) dans le
 * navigateur : data/reponses.csv  (repli : data/reponses_test.csv, jeu
 * synthétique pour prévisualiser le tableau de bord).
 *
 * La logique est alignée sur analyse.py :
 *   - mêmes questions (table QUESTIONS ci-dessous), mêmes types
 *     ("single" = une valeur par ligne, "multi" = une colonne par option,
 *     "scale" = numérique 1..5) ;
 *   - mêmes croisements (Q2×Q5, Q4×Q8) ;
 *   - mêmes messages d'avertissement si une colonne est introuvable.
 *
 * Le navigateur bloque fetch() en file:// → il faut servir le dossier en HTTP :
 *   lancer-dashboard.bat
 *   ou : wsl -d Ubuntu --cd <dossier market-research> python3 -m http.server 8000
 *   puis : http://localhost:8000/dashboard.html
 *
 * Les fonctions pures (parseCSV, calculerStats…) sont exportées pour Node afin
 * de pouvoir être testées sans navigateur.
 */
"use strict";

const FICHIER_REAL = "data/reponses.csv";
const FICHIER_TEST = "data/reponses_test.csv";

// --- Définition du sondage ---------------------------------------------------
// À garder synchronisée avec la table QUESTIONS de analyse.py
// (id, sous-chaîne distinctive de l'en-tête CSV, type, titre court, question
// complète, ordre de lecture des valeurs — ordre du questionnaire).
const QUESTIONS = [
  {
    id: "Q1", needle: "tranche d'âge", type: "single",
    titre: "Tranche d'âge",
    question: "Quel est votre tranche d'âge ?",
    ordre: ["Moins de 18 ans", "18 – 29 ans", "30 – 44 ans", "45 – 59 ans", "60 – 74 ans", "75 ans ou plus"],
  },
  {
    id: "Q2", needle: "vos proches", type: "single",
    titre: "Relations actuelles",
    question: "Combien de personnes considérez-vous comme vos proches (amis, famille), à qui vous pouvez vous confier ?",
    ordre: ["Aucune", "1 à 2", "3 à 5", "6 ou plus"],
  },
  {
    id: "Q3", needle: "liens avec les autres", type: "single",
    titre: "Importance du lien",
    question: "Les liens avec les autres sont-ils importants dans votre vie ?",
    ordre: ["Très importants", "Importants", "Moyennement importants", "Peu importants", "Pas importants du tout"],
  },
  {
    id: "Q4", needle: "isolé", type: "single",
    titre: "Ressenti d'isolement",
    question: "Vous sentez-vous parfois isolé(e) ou seul(e) ?",
    ordre: ["Oui, souvent", "Oui, parfois", "Rarement", "Non, jamais"],
  },
  {
    id: "Q5", needle: "rencontrer quelqu'un", type: "single",
    titre: "Rencontrer quelqu'un pour une heure",
    question: "Seriez-vous prêt(e) à rencontrer quelqu'un que vous ne connaissez pas, juste pour une heure ?",
    ordre: ["Oui", "Oui, sous certaines conditions", "Non", "Je ne sais pas"],
  },
  {
    id: "Q6", needle: "quelles activités", type: "multi",
    titre: "Activités imaginées pour l'heure",
    question: "Quelles activités imagineriez-vous pour cette heure ? (plusieurs réponses possibles)",
  },
  {
    id: "Q7", needle: "activités en groupe", type: "multi",
    titre: "Activités en groupe avec des inconnus",
    question: "Seriez-vous prêt(e) à participer — ou même à rassembler — des activités en groupe avec des personnes que vous ne connaissez pas ? (plusieurs réponses possibles)",
  },
  {
    id: "Q8", needle: "payer pour ce temps", type: "single",
    titre: "Payer pour du temps",
    question: "Seriez-vous prêt(e) à payer pour ce temps passé avec quelqu'un ?",
    ordre: ["Oui, tout à fait", "Probablement oui", "Non", "Je ne sais pas"],
  },
  {
    id: "Q9", needle: "tarif horaire", type: "single",
    titre: "Tarif horaire",
    question: "Quel tarif horaire accepteriez-vous de payer ?",
    ordre: ["0 € (gratuit uniquement)", "Jusqu'à 10 €", "10 à 20 €", "Plus de 20 €", "Je ne sais pas"],
  },
  {
    id: "Q10", needle: "être payé", type: "single",
    titre: "Se faire payer",
    question: "Seriez-vous prêt(e) à être payé(e) pour passer du temps avec quelqu'un ?",
    ordre: ["Oui, sans condition", "Oui, sous certaines conditions", "Non", "Je ne sais pas"],
  },
  {
    id: "Q11", needle: "rassurerait", type: "multi",
    titre: "Critères de réassurance",
    question: "Qu'est-ce qui vous rassurerait pour rencontrer cette personne ? (plusieurs réponses possibles)",
  },
  {
    id: "Q12", needle: "en personne", type: "single",
    titre: "Format préféré",
    question: "Préférez-vous rencontrer la personne en personne, en ligne, ou les deux ?",
    ordre: ["En personne uniquement", "En ligne, ça convient aussi", "Les deux, selon les besoins", "Je ne sais pas"],
  },
  {
    id: "Q13", needle: "confiez-vous", type: "scale",
    titre: "Confiance envers les inconnus",
    question: "À quel point vous confiez-vous à des personnes que vous ne connaissez pas ?",
    note: "Échelle linéaire : 1 (pas du tout) → 5 (complètement)",
  },
];

// Indicateurs clés (KPI) — les mêmes décisions produit que le résumé console
// de analyse.py : ouverture, offre, demande, douleur, confiance.
const KPIS = [
  { indice: "Q5", titre: "Ouvert·e à rencontrer un·e inconnu·e", valeurs: ["Oui", "Oui, sous certaines conditions"], note: "« Oui » + « Oui, sous certaines conditions »" },
  { indice: "Q8", titre: "Prêt·e à payer", valeurs: ["Oui, tout à fait", "Probablement oui"], note: "« Oui, tout à fait » + « Probablement oui »" },
  { indice: "Q10", titre: "Prêt·e à se faire payer", valeurs: ["Oui, sans condition", "Oui, sous certaines conditions"], note: "« Oui, sans condition » + « Oui, sous certaines conditions »" },
  { indice: "Q4", titre: "Se sent isolé·e", valeurs: ["Oui, souvent", "Oui, parfois"], note: "« Oui, souvent » + « Oui, parfois »" },
  { indice: "Q13", titre: "Confiance moyenne", moyenne: true, note: "échelle 1 → 5" },
];

// Majorités à afficher (mêmes questions que le résumé console de analyse.py).
const SIGNAUX = [
  { indice: "Q4", titre: "Isolement" },
  { indice: "Q5", titre: "Ouverture à la rencontre" },
  { indice: "Q8", titre: "Payer pour du temps" },
  { indice: "Q9", titre: "Tarif horaire" },
  { indice: "Q10", titre: "Se faire payer" },
];

// Croisements clés pour les décisions produit (mêmes que dans analyse.py).
const CROISEMENTS = [
  { a: "Q2", b: "Q5", explication: "Les personnes qui manquent de lien sont-elles plus ouvertes à rencontrer un·e inconnu·e ?" },
  { a: "Q4", b: "Q8", explication: "Les personnes qui se sentent isolées sont-elles plus ouvertes pour payer ce temps ?" },
];

// --- Analyse CSV -------------------------------------------------------------

// Parseur CSV RFC 4180 : champs guillemés, guillemets doublés («  »),
// CRLF/LF, BOM (les exports Google Forms commencent par un BOM UTF-8).
function parseCSV(texte) {
  if (texte.charCodeAt(0) === 0xfeff) texte = texte.slice(1);
  const lignes = [];
  let champ = "", ligne = [], dansGuillemets = false;
  let i = 0;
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
  const entetes = lignes.shift();
  const largeur = entetes.length;
  const donnees = lignes.map(r => {
    const sortie = new Array(largeur).fill("");
    for (let j = 0; j < Math.min(r.length, largeur); j++) sortie[j] = r[j];
    return sortie;
  });
  return { entetes, lignes: donnees };
}

// Colonnes (par index) dont l'en-tête contient la question (insensible à la casse),
// exactement comme find_columns() de analyse.py.
function trouverColonnes(entetes, aiguille) {
  const bas = aiguille.toLowerCase();
  const indexes = [];
  entetes.forEach((h, i) => { if (h.toLowerCase().includes(bas)) indexes.push(i); });
  return indexes;
}

// Préfixe commun à une liste d'en-têtes (pour retirer le texte de la question
// aux libellés d'options des questions multi-réponses).
function prefixeCommun(liste) {
  if (liste.length === 0) return "";
  let prefixe = liste[0];
  for (const h of liste.slice(1)) {
    let k = 0;
    while (k < Math.min(prefixe.length, h.length) && prefixe[k] === h[k]) k++;
    prefixe = prefixe.slice(0, k);
  }
  return prefixe;
}

// Distribution d'une question à choix unique (vides ignorées), triée selon
// l'ordre du questionnaire puis l'ordre alphabétique pour les valeurs hors liste.
function statsSimple(lignes, idx, ordre, total) {
  const comptes = new Map();
  for (const ligne of lignes) {
    const v = (ligne[idx] || "").trim();
    if (v !== "") comptes.set(v, (comptes.get(v) || 0) + 1);
  }
  const vues = [...comptes.keys()];
  const dansOrdre = ordre.filter(v => comptes.has(v));
  const horsOrdre = vues.filter(v => !ordre.includes(v)).sort((a, b) => a.localeCompare(b, "fr"));
  const items = [...dansOrdre, ...horsOrdre].map(v => ({
    valeur: v,
    nombre: comptes.get(v),
    pourcentage: total ? (100 * comptes.get(v)) / total : 0,
  }));
  return items.length ? items : null;
}

// Questions multi-réponses : une colonne par option ; une option est cochée
// si la cellule est non vide (comme dans analyse.py). Les libellés sont les
// en-têtes moins le préfixe commun (= le texte de la question).
function statsMulti(lignes, indexes, entetes, total) {
  const enTetes = indexes.map(i => entetes[i]);
  const prefixe = prefixeCommun(enTetes);
  const items = [];
  indexes.forEach((idx, k) => {
    let libelle = enTetes[k].slice(prefixe.length).trim();
    if (libelle === "") libelle = enTetes[k];
    let nombre = 0;
    for (const ligne of lignes) if ((ligne[idx] || "").trim() !== "") nombre++;
    items.push({ valeur: libelle, nombre, pourcentage: total ? (100 * nombre) / total : 0 });
  });
  return items;
}

// Échelle 1..5 : moyenne + distribution (sur ceux qui ont répondu).
function statsEchelle(lignes, idx, total) {
  const valeurs = [];
  for (const ligne of lignes) {
    const brut = (ligne[idx] || "").trim();
    if (/^\d+$/.test(brut)) valeurs.push(parseInt(brut, 10));
  }
  if (valeurs.length === 0) return null;
  const distribution = [1, 2, 3, 4, 5].map(v => {
    const nombre = valeurs.filter(x => x === v).length;
    return { valeur: String(v), nombre, pourcentage: (100 * nombre) / valeurs.length };
  });
  const moyenne = valeurs.reduce((somme, x) => somme + x, 0) / valeurs.length;
  return { moyenne: Math.round(moyenne * 100) / 100, n: valeurs.length, distribution };
}

// Croisement : pour chaque valeur de la colonne A, distribution de la colonne B.
function statsCroisement(lignes, idxA, ordreA, idxB, ordreB) {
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
  const bVues = new Set();
  for (const g of groupes.values()) for (const b of g.keys()) bVues.add(b);
  const colonnes = [...ordreB.filter(b => bVues.has(b)), ...[...bVues].filter(b => !ordreB.includes(b)).sort((a, b) => a.localeCompare(b, "fr"))];
  const rangs = [...ordreA.filter(a => groupes.has(a)), ...[...groupes.keys()].filter(a => !ordreA.includes(a)).sort((a, b) => a.localeCompare(b, "fr"))];
  const lignesSorties = rangs.map(a => {
    const g = groupes.get(a);
    const total = [...g.values()].reduce((s, x) => s + x, 0);
    const cellules = colonnes.map(b => ({
      valeur: b,
      nombre: g.get(b) || 0,
      pourcentageLigne: total ? (100 * (g.get(b) || 0)) / total : 0,
    }));
    return { valeur: a, cellules, total };
  });
  return { colonnes, lignes: lignesSorties };
}

// Assemble toutes les statistiques (miroir de main() de analyse.py).
function calculerStats(entetes, lignes) {
  const total = lignes.length;
  const avertissements = [];
  const sections = [];
  const parId = {};

  for (const q of QUESTIONS) {
    const indexes = trouverColonnes(entetes, q.needle);
    if (indexes.length === 0) {
      avertissements.push(`${q.id} : aucune colonne trouvée pour « ${q.needle} » — vérifier l'export CSV`);
      continue;
    }
    parId[q.id] = { indexes };
    if (q.type === "single") {
      const items = statsSimple(lignes, indexes[0], q.ordre, total);
      if (items) {
        sections.push({ id: q.id, titre: q.titre, question: q.question, type: "single", items });
        parId[q.id].items = items;
      }
    } else if (q.type === "multi") {
      const items = statsMulti(lignes, indexes, entetes, total);
      if (items.length) {
        sections.push({ id: q.id, titre: q.titre, question: q.question, type: "multi", items, note: "réponses multiples — pourcentage des répondant·e·s" });
        parId[q.id].items = items;
      }
    } else if (q.type === "scale") {
      const echelle = statsEchelle(lignes, indexes[0], total);
      if (echelle) {
        sections.push({ id: q.id, titre: q.titre, question: q.question, type: "scale", echelle, note: q.note });
        parId[q.id].echelle = echelle;
      }
    }
  }

  const kpis = calculerKpis(parId, total);
  const signaux = calculerSignaux(parId);

  const croisements = [];
  for (const c of CROISEMENTS) {
    const qa = QUESTIONS.find(q => q.id === c.a);
    const qb = QUESTIONS.find(q => q.id === c.b);
    const ia = parId[c.a] && parId[c.a].indexes;
    const ib = parId[c.b] && parId[c.b].indexes;
    if (!ia || !ib || !qa || !qb) continue;
    const croise = statsCroisement(lignes, ia[0], qa.ordre || [], ib[0], qb.ordre || []);
    if (croise) croisements.push({ titre: `Croisement : ${c.a} × ${c.b}`, explication: c.explication, colonnes: croise.colonnes, lignes: croise.lignes });
  }

  return { total, avertissements, sections, kpis, signaux, croisements };
}

function calculerKpis(parId, total) {
  const sorties = [];
  for (const k of KPIS) {
    const entree = parId[k.indice];
    if (!entree) continue;
    if (k.moyenne) {
      const e = entree.echelle;
      if (!e) continue;
      sorties.push({ indice: k.indice, titre: k.titre, note: k.note, moyenne: e.moyenne, n: e.n });
    } else {
      const items = entree.items || [];
      let nombre = 0;
      for (const it of items) if (k.valeurs.includes(it.valeur)) nombre += it.nombre;
      sorties.push({ indice: k.indice, titre: k.titre, note: k.note, nombre, pourcentage: total ? (100 * nombre) / total : 0 });
    }
  }
  return sorties;
}

function calculerSignaux(parId) {
  const sorties = [];
  for (const s of SIGNAUX) {
    const entree = parId[s.indice];
    if (!entree || !entree.items) continue;
    const meilleur = entree.items.reduce((best, it) => (it.nombre > best.nombre ? it : best), entree.items[0]);
    sorties.push({ indice: s.indice, titre: s.titre, valeur: meilleur.valeur, nombre: meilleur.nombre, pourcentage: meilleur.pourcentage });
  }
  return sorties;
}

// --- Rendu -------------------------------------------------------------------

function echapper(s) {
  return String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

function fmtPourcentage(p) {
  return `${p.toFixed(1).replace(".", ",")} %`;
}

function fmtMoyenne(m) {
  return m.toFixed(2).replace(".", ",");
}

function ligneBarre(item) {
  return `<div class="ligne-barre">
    <span class="barre-label">${echapper(item.valeur)}</span>
    <span class="barre-track"><span class="barre-remplissage" data-cible="${item.pourcentage}"></span></span>
    <span class="barre-valeur">${item.nombre} · ${fmtPourcentage(item.pourcentage)}</span>
  </div>`;
}

function carteQuestion(section) {
  const entete = `<div class="question-entete">
    <h2><span class="badge">${echapper(section.id)}</span>${echapper(section.titre)}</h2>
    <p class="texte-question">${echapper(section.question)}</p>
    ${section.note ? `<p class="note-type">${echapper(section.note)}</p>` : ""}
  </div>`;
  const corps = section.type === "scale"
    ? `<div class="echelle-haut">
         <span class="badge-moyenne">${fmtMoyenne(section.echelle.moyenne)} / 5</span>
         <span class="note-type">n = ${section.echelle.n}</span>
       </div>
       <div class="lignes-barres">${section.echelle.distribution.map(ligneBarre).join("")}</div>`
    : `<div class="lignes-barres">${section.items.map(ligneBarre).join("")}</div>`;
  return `<section class="carte carte-question">${entete}${corps}</section>`;
}

function blocKpis(kpis) {
  const cartes = kpis.map(k => {
    const chiffre = k.moyenne !== undefined ? `${fmtMoyenne(k.moyenne)} / 5` : fmtPourcentage(k.pourcentage);
    const note = k.moyenne !== undefined ? `${k.indice} · ${k.note} · n = ${k.n}` : `${k.indice} · ${k.note}`;
    return `<div class="kpi">
      <span class="kpi-chiffre">${chiffre}</span>
      <span class="kpi-titre">${echapper(k.titre)}</span>
      <span class="kpi-note">${echapper(note)}</span>
    </div>`;
  }).join("");
  return `<section class="bloc"><h2>Indicateurs clés</h2><div class="kpi-grille">${cartes}</div></section>`;
}

function blocSignaux(signaux) {
  const puces = signaux.map(s => `<div class="signal">
    <span class="signal-indice">${echapper(s.indice)}</span>
    <span class="signal-texte"><strong>${echapper(s.titre)}</strong> — majorité : « ${echapper(s.valeur)} » (${fmtPourcentage(s.pourcentage)})</span>
  </div>`).join("");
  return `<section class="bloc"><h2>Réponses majoritaires</h2><div class="signal-grille">${puces}</div></section>`;
}

function carteCroisement(tab) {
  const entete = `<div class="question-entete">
    <h2><span class="badge">Croisement</span>${echapper(tab.titre.replace(/^Croisement : /, ""))}</h2>
    <p class="texte-question">${echapper(tab.explication)}</p>
  </div>`;
  const enteteColonnes = `<tr><th></th>${tab.colonnes.map(c => `<th>${echapper(c)}</th>`).join("")}<th>Total</th></tr>`;
  const lignes = tab.lignes.map(l => {
    const cellules = tab.colonnes.map((b, k) => {
      const c = l.cellules[k];
      const part = l.total ? c.nombre / l.total : 0;
      const alpha = c.nombre ? (0.08 + 0.6 * part).toFixed(3) : 0;
      const forte = Number(alpha) > 0.45 ? " chaleur-forte" : "";
      return `<td class="cellule-chaleur${forte}" style="background:rgba(15,118,110,${alpha})">${c.nombre}${c.nombre ? ` <small>(${fmtPourcentage(c.pourcentageLigne)})</small>` : ""}</td>`;
    }).join("");
    return `<tr><th scope="row">${echapper(l.valeur)}</th>${cellules}<td class="total">${l.total}</td></tr>`;
  }).join("");
  return `<section class="carte carte-croisement">${entete}<table class="croisement">${enteteColonnes}${lignes}</table></section>`;
}

function banniereAlerte(avertissements) {
  return `<div class="banniere alerte">
    <strong>⚠️ Export incomplet</strong>
    <ul>${avertissements.map(a => `<li>${echapper(a)}</li>`).join("")}</ul>
    <p>Les questions concernées sont absentes du dashboard. Vérifier l'export CSV, puis recharger.</p>
  </div>`;
}

function banniereTest() {
  return `<div class="banniere attention">
    <strong>Données de test synthétiques</strong> — jeu <code>${echapper(FICHIER_TEST)}</code> (120 lignes fictives) pour prévisualiser le tableau de bord. Ce ne sont pas les vraies réponses du sondage.
    <button class="btn" id="btn-retour">Revenir aux données réelles</button>
  </div>`;
}

function carteVide(stats) {
  return `<section class="carte etat">
    <h2>Aucune réponse pour l'instant</h2>
    <p>Le fichier <code>${echapper(stats.fichier)}</code> existe mais ne contient aucune ligne — diffuser d'abord le questionnaire (voir <code>diffusion.md</code>).</p>
  </section>`;
}

function rendu(stats) {
  const contenu = document.getElementById("contenu");
  const parties = [];
  if (stats.test) parties.push(banniereTest());
  if (stats.avertissements.length) parties.push(banniereAlerte(stats.avertissements));
  if (stats.kpis.length) parties.push(blocKpis(stats.kpis));
  if (stats.signaux.length) parties.push(blocSignaux(stats.signaux));
  if (stats.sections.length) {
    parties.push(`<section class="bloc"><h2>Résultats question par question</h2><div class="questions">${stats.sections.map(carteQuestion).join("")}</div></section>`);
  }
  if (stats.croisements.length) {
    parties.push(`<section class="bloc"><h2>Croisements</h2><div class="croisements">${stats.croisements.map(carteCroisement).join("")}</div></section>`);
  }
  if (parties.length === 0) parties.push(carteVide(stats));
  contenu.innerHTML = parties.join("\n");
  // Animation des barres : premier paint à 0 %, puis transition vers la cible.
  requestAnimationFrame(() => requestAnimationFrame(() => {
    contenu.querySelectorAll(".barre-remplissage[data-cible]").forEach(el => {
      el.style.width = `${el.dataset.cible}%`;
    });
  }));
  majMeta(stats);
}

function majMeta(stats) {
  const el = document.getElementById("meta");
  const heure = new Date().toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit", second: "2-digit" });
  el.textContent = `${stats.fichier} · ${stats.total} réponse${stats.total > 1 ? "s" : ""} · chargées à ${heure}`;
}

// --- Chargement des données --------------------------------------------------

let fichierCourant = FICHIER_REAL;

async function charger(fichier) {
  const reponse = await fetch(fichier, { cache: "no-store" });
  if (!reponse.ok) {
    const err = new Error(`HTTP ${reponse.status}`);
    err.statut = reponse.status;
    throw err;
  }
  const texte = await reponse.text();
  const { entetes, lignes } = parseCSV(texte);
  if (entetes.length === 0) throw new Error("fichier vide");
  if (lignes.length === 0) {
    return { total: 0, avertissements: [], sections: [], kpis: [], signaux: [], croisements: [], fichier };
  }
  const stats = calculerStats(entetes, lignes);
  stats.fichier = fichier;
  stats.test = fichier === FICHIER_TEST;
  return stats;
}

function attacherBoutons() {
  const btn = document.getElementById("btn-test");
  if (btn) btn.addEventListener("click", () => { fichierCourant = FICHIER_TEST; lancer(); });
  const retour = document.getElementById("btn-retour");
  if (retour) retour.addEventListener("click", () => { fichierCourant = FICHIER_REAL; lancer(); });
}

async function lancer() {
  document.getElementById("contenu").innerHTML = `<section class="carte etat">
    <h2>Chargement…</h2>
    <p>Lecture de <code>${echapper(fichierCourant)}</code>.</p>
  </section>`;
  try {
    const stats = await charger(fichierCourant);
    if (stats.total === 0) {
      renduVide(stats);
    } else {
      rendu(stats);
    }
    attacherBoutons();
  } catch (e) {
    if (e.statut === 404 || e.message === "fichier vide") renduIntrouvable();
    else renduErreur(e);
    attacherBoutons();
  }
}

function renduVide(stats) {
  document.getElementById("contenu").innerHTML = carteVide(stats);
  majMeta(stats);
}

function renduIntrouvable() {
  const existeTest = fichierCourant === FICHIER_REAL;
  document.getElementById("contenu").innerHTML = `<section class="carte etat">
    <h2><code>${echapper(fichierCourant)}</code> introuvable</h2>
    ${existeTest
      ? `<p>Exportez d'abord les réponses du Google Forms dans ce fichier (voir <code>consignes-google-forms.md</code> et <code>diffusion.md</code>).</p>
         <p>Vous pouvez prévisualiser le tableau de bord avec le jeu de test :</p>
         <button class="btn" id="btn-test">Charger les données de test</button>`
      : `<p>Vérifier le chemin du fichier dans <code>data/</code>.</p>`}
  </section>`;
}

function renduErreur(e) {
  document.getElementById("contenu").innerHTML = `<section class="carte etat">
    <h2>Échec du chargement</h2>
    <p>${echapper(e.message)} — réessayer avec le bouton « Recharger ».</p>
  </section>`;
}

function renduProtocoleFichier() {
  document.getElementById("contenu").innerHTML = `<section class="carte etat">
    <h2>Serveur local requis</h2>
    <p>La page <code>dashboard.html</code> a été ouverte directement depuis le disque : le navigateur bloque la lecture de <code>data/reponses.csv</code> en <code>file://</code>.</p>
    <p>Dans un terminal, depuis le dossier <code>market-research</code> :</p>
    <pre class="code"><code># le plus simple :
lancer-dashboard.bat

# ou à la main (WSL, ce poste n'a pas de Python natif) :
wsl -d Ubuntu --cd /mnt/c/works/@alex/market-research python3 -m http.server 8000 --bind 127.0.0.1</code></pre>
    <p>Puis ouvrir <a href="http://localhost:8000/dashboard.html">http://localhost:8000/dashboard.html</a>.</p>
  </section>`;
}

function init() {
  document.getElementById("btn-recharger").addEventListener("click", lancer);
  if (location.protocol === "file:") {
    renduProtocoleFichier();
    return;
  }
  lancer();
}

// --- Exports pour les tests Node (sans navigateur) ---------------------------
if (typeof module !== "undefined" && module.exports) {
  module.exports = { QUESTIONS, parseCSV, trouverColonnes, calculerStats, fmtPourcentage, fmtMoyenne, charger, lancer, rendu };
}
if (typeof document !== "undefined" && typeof location !== "undefined") {
  document.addEventListener("DOMContentLoaded", init);
}