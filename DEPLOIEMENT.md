# Déploiement autonome : Netlify + Google Cloud Run

Ce guide permet d'héberger le site et La Centrale UCBH sur **vos propres comptes**. Il ne dépend pas de l'hébergement Emergent et ne change pas le domaine `ucbh-london.ca`.

## 1. Architecture (un seul serveur, une seule base)

```
Visiteur ──► ucbh-london.ca (Netlify : pages, images)
                 │  /api/*  (relais Netlify, même domaine)
                 ▼
          Cloud Run « ucbh-api » (FastAPI)
           ├── formulaires (rendez-vous, ateliers, DÉCLIC, JEEX, RELAIS, bénévoles, partenaires)
           ├── La Centrale UCBH (dossiers, notes, plaintes, RH, écoles, galerie, journal)
           └── dons Stripe
                 │
                 ├── MongoDB Atlas (une seule base de données)
                 └── Google Cloud Storage (photos de la galerie, ZIP du code)
```

Les formulaires du site parlent **directement** au même serveur que La Centrale. Une demande envoyée par le site apparaît donc immédiatement dans La Centrale. Il n'y a ni serveur ni base de données en double.

## 2. Branches GitHub

- `main` : l'ancien site (index.html). Elle reste intacte comme archive.
- **`refonte-site-2026`** : la nouvelle version, à créer avec « Save to GitHub ».
- Dans Netlify, allez dans **Site configuration**, puis **Build & deploy**, puis **Branches**, et indiquez `refonte-site-2026` comme **Production branch**. Il n'y a rien à fusionner, et l'ancienne version reste disponible dans `main`.

## 3. Netlify (le site)

Le fichier `netlify.toml` fournit déjà le dossier `frontend`, la commande `yarn build`, le dossier de publication `build` et Node 20.

1. Dans `netlify.toml`, remplacez `https://VOTRE-SERVICE-CLOUD-RUN.a.run.app` par l'adresse de votre service Cloud Run (voir l'étape 4).
2. Dans **Site configuration**, puis **Environment variables**, ajoutez `REACT_APP_BACKEND_URL` avec la valeur `https://ucbh-london.ca`.
3. Le domaine ne change pas : il reste branché sur Netlify comme aujourd'hui.

## 4. Google Cloud Run (le serveur)

Région suggérée : `northamerica-northeast2` (Toronto).

```bash
gcloud artifacts repositories create ucbh --repository-format=docker --location=northamerica-northeast2
gcloud builds submit --config deploy/cloudrun/cloudbuild.yaml \
  --substitutions=_IMAGE=northamerica-northeast2-docker.pkg.dev/VOTRE_PROJET/ucbh/ucbh-api:latest .
gcloud run deploy ucbh-api \
  --image northamerica-northeast2-docker.pkg.dev/VOTRE_PROJET/ucbh/ucbh-api:latest \
  --region northamerica-northeast2 --allow-unauthenticated --min-instances 0 --max-instances 2 \
  --memory 512Mi --env-vars-file deploy/cloudrun/env.yaml
```

Créez `deploy/cloudrun/env.yaml` **sur votre ordinateur seulement, jamais dans GitHub**. Pour les clés, Secret Manager est encore plus sûr (`--set-secrets`).

| Variable | Valeur |
|---|---|
| `MONGO_URL` | Chaîne de connexion MongoDB Atlas |
| `DB_NAME` | `ucbh` |
| `CORS_ORIGINS` | `https://ucbh-london.ca` |
| `PUBLIC_SITE_URL` | `https://ucbh-london.ca` |
| `TEAM_EMAIL` | `ucbh.equipe@gmail.com` |
| `ADMIN_EMAIL` | Courriel du premier compte direction |
| `TRUSTED_CLIENT_IP_HEADER` | `x-nf-client-connection-ip` (adresse réelle du visiteur, transmise par Netlify) |
| `CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY` | Votre application Clerk (clés `pk_live_` et `sk_live_`) |
| `CLERK_PROXY_URL` | `https://ucbh-london.ca/api/__clerk` |
| `STRIPE_SECRET_KEY`, `STRIPE_PUBLISHABLE_KEY`, `STRIPE_WEBHOOK_SECRET` | Votre compte Stripe |
| `STRIPE_MODE` | `live` (ou `test` pour les essais) |
| `STRIPE_SYNC_CATALOG` | `1` au premier lancement en mode `live` (crée les montants de dons) |
| `RESEND_API_KEY`, `EMAIL_FROM` | Votre compte Resend, par exemple `EMAIL_FROM=equipe@ucbh-london.ca` |
| `GCS_BUCKET` | Nom du bucket Cloud Storage (le compte de service Cloud Run doit avoir le rôle *Storage Object Admin* sur ce bucket) |

### Comptes à créer (une fois)

1. **MongoDB Atlas** : choisissez un cluster M0 (gratuit), puis autorisez l'accès réseau depuis Cloud Run.
2. **Clerk** : créez une application, activez la connexion par courriel et Google, puis passez en mode Production. Dans **Domains**, choisissez **Proxy** et indiquez `https://ucbh-london.ca/api/__clerk`. Pour Google, utilisez vos propres identifiants OAuth Google Cloud (gratuits).
3. **Stripe** : ajoutez un webhook vers `https://ucbh-london.ca/api/stripe/webhook`, avec l'événement `checkout.session.completed`.
4. **Resend** : vérifiez le domaine `ucbh-london.ca`. Il faut seulement ajouter quelques enregistrements DNS (SPF et DKIM) : le domaine lui-même ne change pas.
5. **Cloud Storage** : créez un bucket **privé**. Les photos sont servies par le serveur, jamais en lien public direct.

## 5. Coûts estimés (petit organisme, trafic modéré)

| Service | Utilisation | Coût |
|---|---|---|
| Netlify | Site et images | Offre gratuite |
| Cloud Run | API et La Centrale (mise en veille à 0 instance) | Généralement 0 $, inclus dans le palier gratuit mensuel de Google |
| Artifact Registry / Cloud Build | Image du serveur | 0 $ à moins de 1 $ par mois |
| MongoDB Atlas M0 | Base de données (512 Mo) | Gratuit |
| Cloud Storage | Photos de la galerie | Quelques cents par Go et par mois |
| Clerk | Connexion de l'équipe | Gratuit pour une petite équipe |
| Resend | Courriels automatiques | Gratuit jusqu'à 3 000 courriels par mois |
| Stripe | Dons par carte | Aucun abonnement, seulement des frais par don (demandez le tarif réduit pour organismes à but non lucratif) |

Aucun abonnement payant n'est nécessaire. Vérifiez les limites des paliers gratuits dans chaque console, car elles peuvent changer. Le seul inconvénient de la mise en veille à 0 instance : la première visite après une période calme peut prendre quelques secondes.

## 6. Ce qui ne passe pas d'une plateforme à l'autre

- Les clés de l'environnement Emergent (connexion, paiements d'essai, courriels, stockage) ne sont **pas** réutilisables : il faut créer vos propres comptes, comme décrit ci-dessus.
- Au premier lancement, la nouvelle base est vide. Les ateliers, les événements et les listes de documents sont recréés automatiquement. Les comptes de l'équipe sont à recréer en vous inscrivant, puis en attribuant les rôles et les services dans « Équipe et accès ».
- Aucune donnée réelle de bénéficiaire ne se trouve dans GitHub ni dans le ZIP.
