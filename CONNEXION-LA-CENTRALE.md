# Raccordement du site public à La Centrale UCBH existante

Source vérifiée : dépôt `nellyfolefack6-afk/ucbh-connect`, branche `la-centrale-ucbh`, `backend/routes_inbox.py` (lecture seule).
Rien n'a été modifié dans ce dépôt, dans Atlas ni sur Cloud Run.

## 1. Principe retenu : une seule Centrale
- **La Centrale existante reste la seule gestion** des demandes, des bénéficiaires, du personnel, des permissions et des statistiques.
- Le site public envoie ses formulaires à `POST /api/public/requests` de La Centrale (jeton obtenu par `GET /api/public/requests/form`).
- L'espace « La Centrale » intégré à ce site ne doit **pas** être utilisé en production (sinon : demandes, comptes et statistiques en double).
- Les routes internes (`/api/inbox`, `/api/inbox-stats`, etc.) restent protégées : vérifié, elles répondent 401 sans connexion.

## 2. Activation (aucun changement de code)
Dans Netlify > Site configuration > Environment variables :
```
REACT_APP_CENTRALE_URL = https://<adresse de votre service Cloud Run La Centrale>
```
Puis redéployer le site. Sans cette variable, le site garde son fonctionnement actuel (utile pour les tests).

## 3. Correspondance des formulaires (testée contre votre code réel, sur une base de test temporaire)
| Formulaire du site | `type` Centrale | `program` | Destination | Résultat du test |
|---|---|---|---|---|
| Rendez-vous (selon le service) | `rendez_vous` | PAR / DEP / TREM / SILFA ou vide | SIAS | OK |
| Inscription à un atelier | `inscription` | vide | SIAS | OK (atelier et séance dans le message, date dans `preferred_date`) |
| Bénévolat | `benevolat` | vide | RH | OK |
| Partenariat | `partenariat` | vide | Partenaires | OK |
| DÉCLIC | `inscription` | TEVA | SIAS | OK (« Programme : DÉCLIC (TEVA) ») |
| JEEX | `accompagnement` | TEVA | SIAS | OK |
| RELAIS | `accompagnement` | TEVA | SIAS | OK (établissement dans `organization`; infos élève seulement si consentement confirmé) |

Chaque formulaire comporte maintenant la case de consentement exigée par La Centrale. Le nom complet est séparé en prénom / nom.
Le jeton anti-robot est demandé à l'ouverture du formulaire et l'envoi attend au moins 3,5 s (règle de La Centrale).

## 4. Incompatibilités restantes (décisions à prendre)
1. **CORS (bloquant)** : La Centrale refuse aujourd'hui l'origine `https://ucbh-london.ca` (test : 400). Il faudra ajouter
   `https://ucbh-london.ca,https://www.ucbh-london.ca` à la variable `CORS_ORIGINS` du service Cloud Run existant. C'est un simple
   changement de variable, sans remplacement du serveur, à faire seulement après votre validation.
2. **Codes programmes** : La Centrale ne connaît pas DÉCLIC, JEEX, RELAIS, PEI, PASSERELLE (espace « passerelles ») ni Clic & Vie.
   En attendant, DÉCLIC / JEEX / RELAIS → TEVA avec la précision dans le message ; Clic & Vie et PEI → sans code.
   Harmonisation complète = ajouter ces codes dans `backend/catalog.py` (SERVICES et PROGRAMS) de La Centrale : à valider.
3. **Places, liste d'attente et rappels** : La Centrale gère déjà les activités avec capacité (`/api/activities`) et des rappels
   (`/api/cron/reminders`). Mais elle n'a pas de route publique pour lister les séances ni pour inscrire directement à une activité :
   une inscription arrive dans la boîte de réception et l'équipe ajoute la personne à l'activité. Pour éviter un double système,
   il faudrait ajouter dans La Centrale une route publique en lecture des activités ouvertes (et éventuellement une inscription directe).
4. **Contenus publics** (ateliers, événements, offres d'emploi, galerie photos, listes de documents, dons) : servis aujourd'hui par le
   serveur de ce site. Deux options : (a) les déplacer dans La Centrale (nouvelles routes publiques), ou (b) garder un petit service
   « contenu public » séparé, sans bénéficiaires ni comptes. Les dons peuvent aussi passer par des liens de paiement Stripe, sans serveur.
5. **Accusés de réception** : La Centrale n'envoie aucun courriel tant qu'elle n'est pas en clés Clerk `pk_live_` (mode démo),
   ni pour les adresses `@example.com`. Les tests restent donc sans courriel réel.
6. **Anti-doublon** : La Centrale limite à 6 demandes par jour pour un même courriel ou téléphone, et fusionne les doublons exacts.

## 5. Sauvegarde avant toute mise en production
Votre dépôt contient déjà `scripts/backup.sh` / `scripts/restore.sh` (voir `docs/BACKUP_RESTORE.md`, restauration dans une base
`<DB_NAME>_restore`, jamais par-dessus). Ici : `deploy/backup_atlas.py` (lecture seule) et `deploy/restore_backup.py` (refuse une base non vide).
Ordre : instantané Atlas, puis copie hors ligne, puis restauration d'essai, puis seulement le changement CORS.
