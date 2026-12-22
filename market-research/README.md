# Étude de marché — ALEX

Kit complet pour valider le produit avant de coder.

## Fichiers

| Fichier | Rôle |
|---|---|
| `questionnaire.md` | Les 13 questions, prêtes à copier dans Google Forms |
| `consignes-google-forms.md` | Checklist de configuration du formulaire (taux de complétion) |
| `diffusion.md` | Messages de diffusion + plan de vague 1 (réseau, 0 €) |
| `analyse.py` | Script d'analyse de l'export CSV → rapport markdown |
| `dashboard.html` + `dashboard.css` + `dashboard.js` | Dashboard dans le navigateur : lit `data/reponses.csv` en direct (logique identique à `analyse.py` : mêmes questions, mêmes croisements) |
| `lancer-dashboard.bat` | Démarre un serveur local (WSL) et ouvre le dashboard |
| `data/` | `suivi-vague1.md` (tracking) + `gen_test_csv.py` (jeu de données synthétique pour tester l'analyse) + `reponses.csv` (à créer : export des réponses) |

## Workflow

1. Créer le formulaire (Google Forms) en suivant `consignes-google-forms.md`
2. Tester soi-même (desktop + mobile), puis activer la collecte
3. Diffuser la vague 1 selon `diffusion.md` (objectif : ≥ 150 réponses)
4. Exporter les réponses en CSV → `data/reponses.csv`
5. Analyser :
   ```powershell
   cd market-research
   python analyse.py data/reponses.csv data/rapport.md
   ```
   > Ce poste n'a pas de Python natif (juste un stub Microsoft Store) : passer par WSL —
   > `wsl -d Ubuntu --cd /mnt/c/works/@alex/market-research python3 analyse.py data/reponses.csv data/rapport.md`
   > (ou installer Python d'abord : `winget install Python.Python.3.13`).
6. Visualiser dans le navigateur : double-clicker `lancer-dashboard.bat`
   (démarre un serveur local via WSL) → http://localhost:8000/dashboard.html
   Le dashboard lit `data/reponses.csv` en direct ; tant qu'il n'existe pas,
   il propose de charger le jeu de test (`data/reponses_test.csv`).
7. Lire le rapport → décisions MVP (activités, mode groupe, tarif horaire, critères de matching, confiance)
8. Go/no-go vague 2 : panel représentatif MIS Group (~250 € HT / 500 répondants / 24 h) si les hypothèses tiennent mais que l'échantillon vague 1 est trop biaisé

## Hypothèses à valider

1. **Besoin** : les gens manquent de lien et se sentent isolés (qui ? quelle tranche d'âge ?)
2. **Ouverture** : prêts à rencontrer un inconnu juste pour une heure, et à payer ? (tarif horaire)
3. **Offre** : prêts à se faire payer pour passer du temps avec quelqu'un ? (volumétrie, conditions)
4. **Confiance et format** : quoi les rassure (vérification, lieu public…), en personne ou en ligne ?
