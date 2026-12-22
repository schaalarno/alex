# Configuration Google Forms — checklist

Objectif : maximiser le taux de complétion (cible 40–55 %, vs ~22 % par défaut).

## Création

1. https://forms.google.com → **Nouveau formulaire**
2. Titre et description : copier depuis `questionnaire.md`
3. Ajouter les 13 questions dans l'ordre, en copiant les textes et les options

## Réglages essentiels

| Réglage | Valeur | Pourquoi |
|---|---|---|
| Réponse obligatoire | **Toutes les questions** (sauf l'option « Autre » des Q6/Q7/Q11) | Évite les réponses partielles non exploitables |
| Barre de progression | **Activée** (Settings → Show progress bar) | Réduit l'abandon en milieu de formulaire |
| Logique conditionnelle | Q5 = « Non » → **sauter Q6, Q7, Q8 et Q9** | Ne pas faire répondre au tarif à qui refuse de rencontrer |
| Mélanges aléatoires | **Désactivés** | Ordre des questions pensé (entonnoir besoin de lien → ouverture → prix → offre → confiance) |
| Multi-réponses Q6/Q7/Q11 | Cases à cocher | Déjà en multi dans le texte |
| Q13 | Échelle linéaire 1–5, extrémités « pas du tout » / « complètement » | Le plus simple à remplir sur mobile |

## Validation avant diffusion

- [ ] Remplir le formulaire soi-même 2 fois (desktop + mobile)
- [ ] Vérifier le saut conditionnel Q5=Non
- [ ] Export de test : Settings → Responses → exporter pour vérifier les en-têtes de colonnes
- [ ] Limite : pas de compte Google requis pour répondre (réglage « Répondre sans connexion »)

## Collecte

- Onglet **Réponses** → lien vers un Sheet automatique pour le suivi temps réel
- Export pour analyse : **Mise en forme → Microsoft Excel (télécharger .xlsx)** ou exporter en CSV
  → déposer le fichier dans `market-research/data/reponses.csv` (le script d'analyse l'accepte en CSV)