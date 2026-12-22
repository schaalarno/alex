# ALEX

Site pour créer du lien entre particuliers, inspiré des « amis à l'heure » au Japon :
rencontrer quelqu'un une heure (café, promenade, discussion…), en personne ou en ligne.

Le temps passé avec quelqu'un peut être payé : toute personne inscrite peut être
« accompagnateur » (prestataire, payé à l'heure) et/ou « accompagnant » (client).

Pour mettre en relation, l'utilisateur pourra alors chercher directement des profils en fonction de plusieurs critères. 
Mais aussi l'utilisateur pourra émettre une annonce soit pour donner ses disponibilités (réponse à une demande) ou proposant une activité (appel d'offre). 

# MARCHÉ

Le kit d'étude de marché est prêt dans `market-research/` (questionnaire 13 questions, script d'analyse, plan de diffusion). À faire :

- [ ] Créer le formulaire Google Forms depuis `market-research/questionnaire.md`, en suivant `market-research/consignes-google-forms.md`
- [ ] Le tester soi-même (desktop + mobile), puis activer la collecte
- [ ] Diffuser la vague 1 selon `market-research/diffusion.md` : inviter ~300–400 personnes, objectif ≥ 150 réponses (suivi : `market-research/data/suivi-vague1.md`)
- [ ] Exporter les réponses dans `market-research/data/reponses.csv`, puis analyser via WSL (pas de Python natif sur ce poste) :
  `wsl -d Ubuntu --cd /mnt/c/works/@alex/market-research python3 analyse.py data/reponses.csv data/rapport.md`
- [ ] Lire le rapport (`market-research/data/rapport.md`) et décider du MVP : activités, mode groupe, tarif horaire, critères de matching, confiance
- [ ] Go/no-go vague 2 : panel payant MIS Group (~250 € / 500 répondants) si les hypothèses tiennent mais que l'échantillon vague 1 est trop biaisé

# SITE

--TODO-- Ceci sera un SaaS. Le code ne démarre qu'une fois l'étude de marché validée (voir MARCHÉ).

- [ ] Décisions MVP issues du rapport d'enquête (activités, mode groupe, tarif horaire, critères de matching, confiance)
- [ ] Définir le design et le logo (visuel « santé/bienveillance », simple, à la Alan)

Voici la stack : 
- Backend: Acrhitecture Microservices en ASP.NET core avec EntityFramework comme ORM (code first)/connecté à une bdd PostgresSQL. Pour les calls asynchrone nous utiliserons une couche kafka. chaque service créera un topic spécific par evenement. Et pour les requetes direct (get) entre service en grpc. Chaque service est déployable via Kubernetes. 

- UI: React/Typescript/vite/Playwright. 

Le design reste à définir tout comme le logo. Mais le principe est un site "santé/bienveillance", donc un visuel simple comme celui d'Alan.




