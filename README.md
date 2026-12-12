# Akwaba Logis (nom provisoire)

Site de location et de gestion de maisons, avec trois espaces : client, propriétaire et admin.
HTML, CSS et JavaScript, sans étape de compilation.

```
site/          le site à mettre en ligne
supabase/      le script de la base de données
netlify.toml   réglages Netlify
```

## Essayer en mode démo

```
cd site
python3 -m http.server 8000
```

Ouvrez http://localhost:8000. Sur la page « Se connecter », trois boutons ouvrent les espaces
client, propriétaire et admin sans mot de passe. Les maisons et les personnes sont fictives ;
les changements restent dans le navigateur.

## Ce que fait le site

| Espace | Fonctions |
| --- | --- |
| Visiteur | recherche et filtres, fiche du bien avec le total à payer à l'entrée, favoris, demande de visite, signalement |
| Client | tableau de bord, recherches enregistrées, suivi des visites en 4 étapes, messages, favoris |
| Propriétaire | publication d'annonce avec photos, demandes de visite, messages, contrats, loyers et reçus |
| Admin | validation des annonces, comptes, signalements, communes, export du rapport |

Une annonce n'apparaît qu'après validation par un admin. Si le propriétaire change le titre, la
description, les photos, le type, le lieu ou le loyer, elle repasse en validation.

## Passer en vrai avec Supabase

1. Créez un projet Supabase neuf.
2. SQL Editor : collez tout `supabase/schema.sql` et exécutez-le.
3. Dans `site/assets/config.js`, renseignez `SUPABASE_URL` et `SUPABASE_ANON_KEY`
   (clé publique, **jamais** la clé `service_role`).
4. Authentication > URL Configuration : mettez l'adresse du site dans « Site URL »
   (lien de confirmation envoyé par e-mail).
5. Créez votre compte depuis le site, puis dans SQL Editor, avec votre adresse :
   `update public.profils set role = 'admin' where id = (select id from auth.users where email = 'vous@exemple.com');`

La base démarre sans annonce (la liste des communes est déjà remplie).

## Mettre en ligne sur Netlify

- Le plus rapide : glissez le dossier `site` dans Netlify (déploiement manuel).
- Avec GitHub : importez le dépôt, `netlify.toml` indique déjà le dossier à publier.

## Réglages (`site/assets/config.js`)

| Réglage | Rôle |
| --- | --- |
| `NOM` | nom affiché |
| `TELEPHONE`, `WHATSAPP`, `EMAIL` | vos coordonnées (page Contact) |
| `GARANTIES` | les quatre engagements affichés sur l'accueil |
| `JOUR_ECHEANCE` | jour après lequel le loyer du mois est en retard |
| `AVANCE_COUVRE_PREMIERS_MOIS` | `true` si l'avance paie les premiers mois du contrat |

## Avant d'ouvrir au public

- Ne gardez dans `GARANTIES` que ce que vous assurez vraiment (« Assistance 24/7 » par exemple).
- Faites valider les textes « Conditions » et « Confidentialité », qui sont provisoires.
- Déclarez le traitement des données personnelles à l'ARTCI (loi n° 2013-450).
- Remplacez les photos d'exemple : elles sont générées, ce ne sont pas des logements réels.

## Limites

- Pas de paiement en ligne : le propriétaire saisit les loyers reçus.
- Pas d'alerte par e-mail ni SMS : les notifications se voient dans l'espace.
- Les recherches enregistrées restent sur l'appareil.
- Une photo retirée d'une annonce reste dans le stockage Supabase.
- Les formulaires publics n'ont qu'une protection anti-spam simple ; ajoutez un captcha si besoin.
- Un projet Supabase gratuit peut être mis en pause après une période d'inactivité.
