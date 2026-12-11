# API d'envoi d'email

`POST /send` envoie un mail de `etapresmydigitalschool@yahoo.com` à elle-même avec le nom, l'email et la provenance.
La provenance est l'URL du site appelant (en-tête `Origin` ajouté par le navigateur), qui doit figurer dans `ALLOWED_ORIGINS`.

## Appel depuis un site

```js
const res = await fetch('https://VOTRE-SERVICE.onrender.com/send', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ nom: 'Jean Dupont', email: 'jean@exemple.fr' }),
});
const data = await res.json(); // { ok: true } ou { ok: false, error: '...' }
```

## Variables d'environnement (Render > Environment)

| Variable | Rôle |
| --- | --- |
| `ALLOWED_ORIGINS` | URL des sites, séparées par des virgules : `https://monsite.fr,https://www.monsite.fr` (avec et sans `www` = deux sites différents) |
| `EMAIL_USER` | Expéditeur et destinataire |
| `BREVO_SMTP_LOGIN` | Identifiant SMTP affiché dans Brevo > SMTP & API |
| `BREVO_SMTP_KEY` | Clé SMTP Brevo (pas la clé API) |
| `MAX_EMAILS_PER_HOUR` | Limite globale, 60 par défaut |

## Brevo

L'envoi passe par `smtp-relay.brevo.com` sur le port 2525, car Render gratuit bloque les ports 25, 465 et 587
(https://render.com/docs/free). L'adresse Yahoo doit être validée comme expéditeur dans Brevo.
Brevo peut remplacer l'adresse d'expédition affichée par une des siennes, car l'adresse est en `@yahoo.com`.

Sur l'offre gratuite, le service s'endort après 15 minutes d'inactivité : le premier appel peut prendre environ une minute.

## Déploiement

Pousser ce dossier sur GitHub, puis Render > New > Blueprint (`render.yaml` est lu automatiquement), ou New > Web Service avec
`npm ci` comme build et `npm start` comme démarrage.

## En local

Copier `.env.example` en `.env`, le remplir, puis `npm install` et `npm start`. Tests : `npm test`.

## Limite à connaître

`Origin` est fiable depuis un navigateur, mais un script hors navigateur peut l'imiter. La limite horaire évite qu'un abus inonde la boîte mail.
