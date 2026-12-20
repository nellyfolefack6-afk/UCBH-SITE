# UCBH : site institutionnel et La Centrale UCBH

Site bilingue (FR / EN) de l'Unité Communautaire pour le Bien-être Holistique (London, Ontario), avec l'espace professionnel **La Centrale UCBH**.

« Soutenir pour intégrer. Inclure pour s'épanouir. »

## Contenu du dépôt

| Dossier | Rôle |
|---|---|
| `frontend/` | Site public et La Centrale (React). Les images sont dans `frontend/public/images/` et le logo dans `frontend/public/brand/`. |
| `backend/` | API (FastAPI + MongoDB) : formulaires, ateliers, dons Stripe, dossiers, notes confidentielles, journal des accès. |
| `netlify.toml` | Configuration Netlify pour le site (frontend). |

### Images (ressources du projet)

Toutes les images sont dans le dépôt. Aucune ne dépend d'un lien externe ou temporaire.

- `accueil-mains.jpg` (accueil), `sias-accueil.jpg` (SIAS)
- `parentalis.jpg`, `parentalis-reperes-parents.jpg` (PARENTALIS)
- `prevention-justice.jpg` (Prévention sociale et juridique)
- `dici-ailleurs-groupe.jpg`, `cafe-des-generations.jpg`, `maya-jardin.jpg` (D'ici & D'Ailleurs)
- `passerelle-pont.jpg`, `passerelle-trois-parcours.jpg`, `entrepreneuriat-interculturel.jpg` (PASSERELLE)
- `silfa.jpg`, `clic-et-vie.jpg` (dispositifs du SIAS)
- `ucbh-rencontre.jpg` (Qui sommes-nous), `partners/` (logos des bailleurs de fonds)

## Déploiement

Le site va sur **Netlify**, et le serveur (formulaires, La Centrale, dons) sur **Google Cloud Run**, avec MongoDB Atlas. Le guide complet, avec les variables, les comptes et les coûts, se trouve dans **[DEPLOIEMENT.md](DEPLOIEMENT.md)**.

## Développement local

```
cd backend && pip install -r requirements.txt && uvicorn server:app --reload --port 8001
cd frontend && yarn install && yarn start
```

## Sécurité

- Aucun fichier `.env`, aucune clé secrète, aucun mot de passe et aucune donnée de bénéficiaire ne se trouvent dans ce dépôt.
- Les règles d'accès aux dossiers sont appliquées par le serveur (`backend/centrale.py`) : services rattachés, trois niveaux de notes, partage avec consentement, réattribution, suspension et journal.
