# ALEX

Site pour créer du lien entre particuliers, inspiré des « amis à l'heure » au Japon :
rencontrer quelqu'un une heure (café, promenade, discussion…), en personne ou en ligne.

Le temps passé avec quelqu'un peut être payé : toute personne inscrite peut être
« accompagnateur » (prestataire, payé à l'heure) et/ou « accompagnant » (client).

Pour mettre en relation, l'utilisateur pourra alors chercher directement des profils en fonction de plusieurs critères. 
Mais aussi l'utilisateur pourra émettre une annonce soit pour donner ses disponibilités (réponse à une demande) ou proposant une activité (appel d'offre). 

# MARCHÉ

--TODO-- il faut créer un sondage en ligne et le partager à un panel conséquent (300 à 400) et faire une étude de marché. 

# SITE

--TODO--Ceci sera un saas.

Voici la stack : 
- Backend: Acrhitecture Microservices en ASP.NET core avec EntityFramework comme ORM (code first)/connecté à une bdd PostgresSQL. Pour les calls asynchrone nous utiliserons une couche kafka. chaque service créera un topic spécific par evenement. Et pour les requetes direct (get) entre service en grpc. Chaque service est déployable via Kubernetes. 

- UI: React/Typescript/vite/Playwright. 

Le design reste à définir tout comme le logo. Mais le principe est un site "santé/bienveillance", donc un visuel simple comme celui d'Alan.




