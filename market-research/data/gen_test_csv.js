/*
 * Génère un CSV synthétique au format Google Forms pour tester analyse.js.
 *
 * Couvre les 13 questions de questionnaire.md, textes et options confondus :
 * - choix unique (Q1, Q2, Q3, Q4, Q5, Q8, Q9, Q10, Q12) : une colonne, une valeur par ligne ;
 * - multi-réponses (Q6, Q7, Q11) : une colonne par option, préfixée par le texte de la
 *   question ; la cellule contient « Oui » si l'option est cochée, sinon vide
 *   (analyse.js ne lit que le fait que la cellule soit vide ou non) ;
 * - échelle (Q13) : entier 1 à 5.
 *
 * Reproductible (PRNG seeded — mulberry32, graine 42 ; les chiffres diffèrent
 * donc de l'ancien générateur Python, mais la reproductibilité est conservée).
 * Sortie écrite en utf-8 avec BOM, comme les exports Google Forms (CRLF,
 * guillemets minimaux). Usage :
 *     node data/gen_test_csv.js
 */
"use strict";

const fs = require("node:fs");
const path = require("node:path");

// PRNG mulberry32 (deterministe à partir d'une graine entière).
function mulberry32(graine) {
  let a = graine >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const rnd = mulberry32(42);

function tirage(tab) {
  return tab[Math.floor(rnd() * tab.length)];
}

// Tirage pondéré (équivalent de random.choices avec des poids).
function tiragePondere(tab, poids) {
  const total = poids.reduce((s, w) => s + w, 0);
  let x = rnd() * total;
  for (let i = 0; i < tab.length; i++) {
    x -= poids[i];
    if (x < 0) return tab[i];
  }
  return tab[tab.length - 1]; // arrondi flottant : dernier élément
}

// Tir sans remise de k éléments (équivalent de random.sample).
function echantillon(tab, k) {
  const copie = tab.slice();
  for (let i = 0; i < k; i++) {
    const j = i + Math.floor(rnd() * (copie.length - i));
    [copie[i], copie[j]] = [copie[j], copie[i]];
  }
  return copie.slice(0, k);
}

function entier(a, b) {
  return a + Math.floor(rnd() * (b - a + 1));
}

const N_ROWS = 120;

// Options exactement comme dans questionnaire.md.
const AGE = [
  "Moins de 18 ans",
  "18 – 29 ans",
  "30 – 44 ans",
  "45 – 59 ans",
  "60 – 74 ans",
  "75 ans ou plus",
];
const PROCHES = ["Aucune", "1 à 2", "3 à 5", "6 ou plus"];
const IMPORTANCE = [
  "Très importants",
  "Importants",
  "Moyennement importants",
  "Peu importants",
  "Pas importants du tout",
];
const ISOLE = ["Oui, souvent", "Oui, parfois", "Rarement", "Non, jamais"];
const RENCONTRE = ["Oui", "Oui, sous certaines conditions", "Non", "Je ne sais pas"];
const ACTIVITES = [
  "Café ou thé (causement simple)",
  "Promenade ou sortie (parc, ville…)",
  "Sport (marche, jogging, yoga…)",
  "Discussion, écoute (parler de soi, se confier…)",
  "Visite culturelle (musée, expo, cinéma…)",
  "Autre",
];
const GROUPE = [
  "Football, basket ou autre sport",
  "Jeux de réalité augmentée (chasse au trésor, zombie…)",
  "Jeux de société, jeux de fête, quiz",
  "Randonnées, vélos ou autres sorties en groupe",
  "Aucune, je préfère éviter les activités en groupe avec des inconnus",
  "Autre",
];
const PAYER = ["Oui, tout à fait", "Probablement oui", "Non", "Je ne sais pas"];
const TARIF = ["0 € (gratuit uniquement)", "Jusqu'à 10 €", "10 à 20 €", "Plus de 20 €", "Je ne sais pas"];
const SE_PAYER = ["Oui, sans condition", "Oui, sous certaines conditions", "Non", "Je ne sais pas"];
const RASSURER = [
  "Identité vérifiée (pièce d'identité, selfie)",
  "Avis d'autres utilisateurs du site",
  "Personne du même âge ou proche",
  "Rencontre dans un lieu public uniquement",
  "Paiement après la rencontre (jamais avant)",
  "Autre",
];
const FORMAT = ["En personne uniquement", "En ligne, ça convient aussi", "Les deux, selon les besoins", "Je ne sais pas"];

// En-têtes des questions (tels que dans questionnaire.md, numéros compris).
const Q1 = "1. Quel est votre tranche d'âge ?";
const Q2 = "2. Combien de personnes considérez-vous comme vos proches (amis, famille), à qui vous pouvez vous confier ?";
const Q3 = "3. Les liens avec les autres sont-ils importants dans votre vie ?";
const Q4 = "4. Vous sentez-vous parfois isolé(e) ou seul(e) ?";
const Q5 = "5. Seriez-vous prêt(e) à rencontrer quelqu'un que vous ne connaissez pas, juste pour une heure ?";
const Q6 = "6. Quelles activités imagineriez-vous pour cette heure ? (plusieurs réponses possibles)";
const Q7 = "7. Seriez-vous prêt(e) à participer — ou même à rassembler — des activités en groupe avec des personnes que vous ne connaissez pas ? (plusieurs réponses possibles)";
const Q8 = "8. Seriez-vous prêt(e) à payer pour ce temps passé avec quelqu'un ?";
const Q9 = "9. Quel tarif horaire accepteriez-vous de payer ?";
const Q10 = "10. Seriez-vous prêt(e) à être payé(e) pour passer du temps avec quelqu'un ?";
const Q11 = "11. Qu'est-ce qui vous rassurerait pour rencontrer cette personne ? (plusieurs réponses possibles)";
const Q12 = "12. Préférez-vous rencontrer la personne en personne, en ligne, ou les deux ?";
const Q13 = "13. À quel point vous confiez-vous à des personnes que vous ne connaissez pas ?";

// Format Google Forms : une colonne par option pour les multi-réponses,
// en-tête = « texte de la question + option ».
const entetes = ["Horodatage", Q1, Q2, Q3, Q4, Q5];
for (const opt of ACTIVITES) entetes.push(`${Q6} ${opt}`);
for (const opt of GROUPE) entetes.push(`${Q7} ${opt}`);
entetes.push(Q8, Q9, Q10);
for (const opt of RASSURER) entetes.push(`${Q11} ${opt}`);
entetes.push(Q12, Q13);

// Corrélations légères pour que le rapport et les croisements montrent du signal :
// - qui se sent isolé → peu de proches, lien important ;
// - peu de proches / isolement → plus ouvert à rencontrer (Q5) ;
// - ouvert à rencontrer → accepte des activités en groupe (Q7) et prêt à payer (Q8), tarif > 0 (Q9) ;
// - sport en groupe (Q7) → sport en individuel (Q6) ;
// - prêt à être payé (Q10) → activités cochées (Q6).
const lignes = [];
for (let i = 0; i < N_ROWS; i++) {
  const ligne = {};
  ligne["Horodatage"] = `01/01/2026 ${String(i).padStart(4, "0")}`;
  ligne[Q1] = tirage(AGE);
  const isolement = tirage(ISOLE);
  ligne[Q4] = isolement;
  // Peu de proches si isolation, sinon répartition normale.
  if (isolement === "Oui, souvent" || isolement === "Oui, parfois") {
    ligne[Q2] = tiragePondere(PROCHES.slice(0, 3), [5, 4, 2]);
  } else {
    ligne[Q2] = tiragePondere(PROCHES, [2, 3, 3, 2]);
  }
  // Importance du lien : renforcée si isolement.
  if (isolement === "Oui, souvent" || isolement === "Oui, parfois") {
    ligne[Q3] = tiragePondere(IMPORTANCE.slice(0, 3), [4, 3, 1]);
  } else {
    ligne[Q3] = tiragePondere(IMPORTANCE, [3, 3, 2, 1, 1]);
  }
  // Ouverture à rencontrer : renforcée si peu de proches ou isolement.
  const poids = (ligne[Q2] === "Aucune" || ligne[Q2] === "1 à 2" || isolement !== "Non, jamais")
    ? [4, 3, 2, 1]
    : [2, 2, 4, 1];
  const rencontre = tiragePondere(RENCONTRE, poids);
  ligne[Q5] = rencontre;
  // Activités en groupe (Q7) : suit l'ouverture à rencontrer.
  let sportGroupe = false;
  if (rencontre === "Oui") {
    for (const opt of echantillon(GROUPE.slice(0, 4), entier(1, 3))) ligne[`${Q7} ${opt}`] = "Oui";
    sportGroupe = true;
  } else if (rencontre === "Oui, sous certaines conditions") {
    for (const opt of echantillon(GROUPE.slice(0, 4), entier(1, 2))) ligne[`${Q7} ${opt}`] = "Oui";
    sportGroupe = true;
  } else if (rencontre === "Je ne sais pas") {
    if (rnd() < 0.3) {
      for (const opt of echantillon(GROUPE.slice(0, 4), entier(1, 2))) ligne[`${Q7} ${opt}`] = "Oui";
      sportGroupe = true;
    } else if (rnd() < 0.5) {
      ligne[`${Q7} ${GROUPE[4]}`] = "Oui"; // « Aucune, je préfère éviter… »
    }
  } else { // Non
    if (rnd() < 0.6) ligne[`${Q7} ${GROUPE[4]}`] = "Oui";
  }
  // Activités (Q6) : au moins une si ouvert à rencontrer ; sport individuel
  // renforcé si le sport en groupe est accepté.
  if (rencontre.startsWith("Oui")) {
    const opts = echantillon(ACTIVITES.slice(0, 5), entier(1, 3));
    if (sportGroupe && !opts.includes(ACTIVITES[2])) opts.push(ACTIVITES[2]);
    for (const opt of opts) ligne[`${Q6} ${opt}`] = "Oui";
  } else if (rencontre === "Je ne sais pas" && rnd() < 0.5) {
    for (const opt of echantillon(ACTIVITES, entier(1, 2))) ligne[`${Q6} ${opt}`] = "Oui";
  }
  // Prêt à payer : suit l'ouverture à rencontrer.
  if (rencontre.startsWith("Oui")) {
    ligne[Q8] = tiragePondere(PAYER, [3, 4, 1, 1]);
  } else {
    ligne[Q8] = tiragePondere(PAYER, [1, 1, 5, 2]);
  }
  // Tarif horaire : si prêt à payer → > 0 € ; sinon 0 € ou « je ne sais pas ».
  if (ligne[Q8] === "Oui, tout à fait" || ligne[Q8] === "Probablement oui") {
    ligne[Q9] = tiragePondere([...TARIF.slice(1, 4), TARIF[4]], [4, 3, 2, 1]);
  } else {
    ligne[Q9] = tiragePondere([TARIF[0], TARIF[4]], [3, 1]);
  }
  // Offre : indépendantes du côté client, un peu corrélées aux activités cochées.
  const sePaye = tiragePondere(SE_PAYER, [2, 4, 3, 1]);
  ligne[Q10] = sePaye;
  if (sePaye.startsWith("Oui") && !ACTIVITES.some((opt) => ligne[`${Q6} ${opt}`])) {
    ligne[`${Q6} ${ACTIVITES[0]}`] = "Oui";
  }
  // Critères de réassurance : 1 à 2 cochés pour tous.
  for (const opt of echantillon(RASSURER, entier(1, 2))) ligne[`${Q11} ${opt}`] = "Oui";
  ligne[Q12] = tiragePondere(FORMAT, [5, 2, 2, 1]);
  // Confiance : légèrement liée à la rencontre (qui dit oui est un peu plus confiant).
  let base = entier(1, 5);
  if (rencontre.startsWith("Oui")) base = Math.min(5, base + tirage([0, 1, 1]));
  ligne[Q13] = String(base);
  lignes.push(ligne);
}

// Écriture CSV : BOM + CRLF + guillemets minimaux (comme les exports Google Forms).
function champCsv(valeur) {
  return /[",\r\n]/.test(valeur) ? `"${valeur.replace(/"/g, '""')}"` : valeur;
}

const enteteLigne = entetes.map(champCsv).join(",");
const corpsLignes = lignes
  .map((ligne) => entetes.map((h) => champCsv(ligne[h] || "")).join(","))
  .join("\r\n");
const corps = enteteLigne + "\r\n" + corpsLignes + "\r\n";

const cible = path.join(__dirname, "reponses_test.csv");
fs.writeFileSync(cible, "\ufeff" + corps, "utf8");
console.log(`CSV test écrit : ${cible} (${lignes.length} lignes, ${entetes.length} colonnes)`);
