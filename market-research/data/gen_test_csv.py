# -*- coding: utf-8 -*-
"""Génère un CSV synthétique au format Google Forms pour tester analyse.py.

Couvre les 13 questions de questionnaire.md, textes et options confondus :
- choix unique (Q1, Q2, Q3, Q4, Q5, Q8, Q9, Q10, Q12) : une colonne, une valeur par ligne ;
- multi-réponses (Q6, Q7, Q11) : une colonne par option, préfixée par le texte de la
  question ; la cellule contient « Oui » si l'option est cochée, sinon vide
  (analyse.py ne lit que le fait que la cellule soit vide ou non) ;
- échelle (Q13) : entier 1 à 5.

Reproductible (random.seed). Sortie écrite en utf-8-sig (BOM), comme les
exports Google Forms. Usage :
    python data/gen_test_csv.py
"""
import csv
import random
from pathlib import Path

random.seed(42)
N_ROWS = 120

# Options exactement comme dans questionnaire.md.
AGE = [
    "Moins de 18 ans",
    "18 – 29 ans",
    "30 – 44 ans",
    "45 – 59 ans",
    "60 – 74 ans",
    "75 ans ou plus",
]
PROCHES = ["Aucune", "1 à 2", "3 à 5", "6 ou plus"]
IMPORTANCE = [
    "Très importants",
    "Importants",
    "Moyennement importants",
    "Peu importants",
    "Pas importants du tout",
]
ISOLE = ["Oui, souvent", "Oui, parfois", "Rarement", "Non, jamais"]
RENCONTRE = ["Oui", "Oui, sous certaines conditions", "Non", "Je ne sais pas"]
ACTIVITES = [
    "Café ou thé (causement simple)",
    "Promenade ou sortie (parc, ville…)",
    "Sport (marche, jogging, yoga…)",
    "Discussion, écoute (parler de soi, se confier…)",
    "Visite culturelle (musée, expo, cinéma…)",
    "Autre",
]
GROUPE = [
    "Football, basket ou autre sport",
    "Jeux de réalité augmentée (chasse au trésor, zombie…)",
    "Jeux de société, jeux de fête, quiz",
    "Randonnées, vélos ou autres sorties en groupe",
    "Aucune, je préfère éviter les activités en groupe avec des inconnus",
    "Autre",
]
PAYER = ["Oui, tout à fait", "Probablement oui", "Non", "Je ne sais pas"]
TARIF = ["0 € (gratuit uniquement)", "Jusqu'à 10 €", "10 à 20 €", "Plus de 20 €", "Je ne sais pas"]
SE_PAYER = ["Oui, sans condition", "Oui, sous certaines conditions", "Non", "Je ne sais pas"]
RASSURER = [
    "Identité vérifiée (pièce d'identité, selfie)",
    "Avis d'autres utilisateurs du site",
    "Personne du même âge ou proche",
    "Rencontre dans un lieu public uniquement",
    "Paiement après la rencontre (jamais avant)",
    "Autre",
]
FORMAT = ["En personne uniquement", "En ligne, ça convient aussi", "Les deux, selon les besoins", "Je ne sais pas"]

# En-têtes des questions (tels que dans questionnaire.md, numéros compris).
Q1 = "1. Quel est votre tranche d'âge ?"
Q2 = "2. Combien de personnes considérez-vous comme vos proches (amis, famille), à qui vous pouvez vous confier ?"
Q3 = "3. Les liens avec les autres sont-ils importants dans votre vie ?"
Q4 = "4. Vous sentez-vous parfois isolé(e) ou seul(e) ?"
Q5 = "5. Seriez-vous prêt(e) à rencontrer quelqu'un que vous ne connaissez pas, juste pour une heure ?"
Q6 = "6. Quelles activités imagineriez-vous pour cette heure ? (plusieurs réponses possibles)"
Q7 = "7. Seriez-vous prêt(e) à participer — ou même à rassembler — des activités en groupe avec des personnes que vous ne connaissez pas ? (plusieurs réponses possibles)"
Q8 = "8. Seriez-vous prêt(e) à payer pour ce temps passé avec quelqu'un ?"
Q9 = "9. Quel tarif horaire accepteriez-vous de payer ?"
Q10 = "10. Seriez-vous prêt(e) à être payé(e) pour passer du temps avec quelqu'un ?"
Q11 = "11. Qu'est-ce qui vous rassurerait pour rencontrer cette personne ? (plusieurs réponses possibles)"
Q12 = "12. Préférez-vous rencontrer la personne en personne, en ligne, ou les deux ?"
Q13 = "13. À quel point vous confiez-vous à des personnes que vous ne connaissez pas ?"

# Format Google Forms : une colonne par option pour les multi-réponses,
# en-tête = « texte de la question + option ».
headers = ["Horodatage", Q1, Q2, Q3, Q4, Q5]
headers += [f"{Q6} {opt}" for opt in ACTIVITES]
headers += [f"{Q7} {opt}" for opt in GROUPE]
headers += [Q8, Q9, Q10]
headers += [f"{Q11} {opt}" for opt in RASSURER]
headers += [Q12, Q13]

# Corrélations légères pour que le rapport et les croisements montrent du signal :
# - qui se sent isolé → peu de proches, lien important ;
# - peu de proches / isolement → plus ouvert à rencontrer (Q5) ;
# - ouvert à rencontrer → accepte des activités en groupe (Q7) et prêt à payer (Q8), tarif > 0 (Q9) ;
# - sport en groupe (Q7) → sport en individuel (Q6) ;
# - prêt à être payé (Q10) → activités cochées (Q6).
rows = []
for i in range(N_ROWS):
    row = {"Horodatage": f"01/01/2026 {i:04d}"}
    row[Q1] = random.choice(AGE)
    isolement = random.choice(ISOLE)
    row[Q4] = isolement
    # Peu de proches si isolation, sinon répartition normale.
    if isolement in ("Oui, souvent", "Oui, parfois"):
        row[Q2] = random.choices(PROCHES[:3], weights=[5, 4, 2])[0]
    else:
        row[Q2] = random.choices(PROCHES, weights=[2, 3, 3, 2])[0]
    # Importance du lien : renforcée si isolement.
    if isolement in ("Oui, souvent", "Oui, parfois"):
        row[Q3] = random.choices(IMPORTANCE[:3], weights=[4, 3, 1])[0]
    else:
        row[Q3] = random.choices(IMPORTANCE, weights=[3, 3, 2, 1, 1])[0]
    # Ouverture à rencontrer : renforcée si peu de proches ou isolement.
    poids = [4, 3, 2, 1] if (row[Q2] in ("Aucune", "1 à 2") or isolement != "Non, jamais") else [2, 2, 4, 1]
    rencontre = random.choices(RENCONTRE, weights=poids)[0]
    row[Q5] = rencontre
    # Activités en groupe (Q7) : suit l'ouverture à rencontrer.
    sport_groupe = False
    if rencontre == "Oui":
        for opt in random.sample(GROUPE[:4], random.randint(1, 3)):
            row[f"{Q7} {opt}"] = "Oui"
        sport_groupe = True
    elif rencontre == "Oui, sous certaines conditions":
        for opt in random.sample(GROUPE[:4], random.randint(1, 2)):
            row[f"{Q7} {opt}"] = "Oui"
        sport_groupe = True
    elif rencontre == "Je ne sais pas":
        if random.random() < 0.3:
            for opt in random.sample(GROUPE[:4], random.randint(1, 2)):
                row[f"{Q7} {opt}"] = "Oui"
            sport_groupe = True
        elif random.random() < 0.5:
            row[f"{Q7} {GROUPE[4]}"] = "Oui"  # « Aucune, je préfère éviter… »
    else:  # Non
        if random.random() < 0.6:
            row[f"{Q7} {GROUPE[4]}"] = "Oui"
    # Activités (Q6) : au moins une si ouvert à rencontrer ; sport individuel
    # renforcé si le sport en groupe est accepté.
    if rencontre.startswith("Oui"):
        opts = random.sample(ACTIVITES[:5], random.randint(1, 3))
        if sport_groupe and ACTIVITES[2] not in opts:
            opts.append(ACTIVITES[2])
        for opt in opts:
            row[f"{Q6} {opt}"] = "Oui"
    elif rencontre == "Je ne sais pas" and random.random() < 0.5:
        for opt in random.sample(ACTIVITES, random.randint(1, 2)):
            row[f"{Q6} {opt}"] = "Oui"
    # Prêt à payer : suit l'ouverture à rencontrer.
    if rencontre.startswith("Oui"):
        row[Q8] = random.choices(PAYER, weights=[3, 4, 1, 1])[0]
    else:
        row[Q8] = random.choices(PAYER, weights=[1, 1, 5, 2])[0]
    # Tarif horaire : si prêt à payer → > 0 € ; sinon 0 € ou « je ne sais pas ».
    if row[Q8] in ("Oui, tout à fait", "Probablement oui"):
        row[Q9] = random.choices(TARIF[1:4] + [TARIF[4]], weights=[4, 3, 2, 1])[0]
    else:
        row[Q9] = random.choices([TARIF[0], TARIF[4]], weights=[3, 1])[0]
    # Offre : indépendantes du côté client, un peu corrélées aux activités cochées.
    se_paye = random.choices(SE_PAYER, weights=[2, 4, 3, 1])[0]
    row[Q10] = se_paye
    if se_paye.startswith("Oui") and not any(row.get(f"{Q6} {opt}") for opt in ACTIVITES):
        row[f"{Q6} {ACTIVITES[0]}"] = "Oui"
    # Critères de réassurance : 1 à 2 cochés pour tous.
    for opt in random.sample(RASSURER, random.randint(1, 2)):
        row[f"{Q11} {opt}"] = "Oui"
    row[Q12] = random.choices(FORMAT, weights=[5, 2, 2, 1])[0]
    # Confiance : légèrement liée à la rencontre (qui dit oui est un peu plus confiant).
    base = random.randint(1, 5)
    if rencontre.startswith("Oui"):
        base = min(5, base + random.choice([0, 1, 1]))
    row[Q13] = str(base)
    rows.append(row)

p = Path(__file__).parent / "reponses_test.csv"
with open(p, "w", encoding="utf-8-sig", newline="") as f:
    w = csv.DictWriter(f, fieldnames=headers)
    w.writeheader()
    w.writerows(rows)
print(f"CSV test écrit : {p} ({len(rows)} lignes, {len(headers)} colonnes)")