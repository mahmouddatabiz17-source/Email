# Mailmind

Tableau de bord Next.js pour analyser les 40 e-mails les plus récents de la boîte de réception Gmail (30 derniers jours) et en extraire des priorités, catégories, tendances et indicateurs de sentiment. L’interface utilise shadcn/ui, Tailwind CSS et Lucide.

## Démarrer en local

```bash
npm install
cp .env.example .env.local
npm run dev
```

Sans identifiants configurés en développement, la connexion de démonstration est `admin` / `admin`. Ces valeurs par défaut sont désactivées en production.

## Configurer les services

### Gmail

1. Dans Google Cloud Console, activez l’API Gmail et configurez l’écran de consentement OAuth.
2. Créez un identifiant OAuth de type **Application Web** et ajoutez `http://localhost:3000` dans les **origines JavaScript autorisées**.
3. Renseignez `GOOGLE_CLIENT_ID` dans `.env.local` ou configurez-le dans **Paramètres** une fois connecté. Le flux Google Identity Services utilise le modèle de jeton côté navigateur : aucun secret client ni URI de redirection n’est nécessaire.

L’application demande uniquement le scope `gmail.readonly`. Elle n’envoie, ne modifie et ne supprime aucun message. Le jeton d’accès est conservé dans la session serveur chiffrée, jamais dans `localStorage`; il expire après environ une heure, puis il faut reconnecter Gmail. Les pièces jointes et le HTML des e-mails ne sont pas transmis à l’analyse.

L’utilisation standard de l’API Gmail est sur le niveau gratuit de Google Workspace. N’activez pas de compte de facturation ni le niveau payant pour ce projet.

### Grok (xAI)

Créez une clé API dans la console xAI, puis saisissez-la dans **Paramètres** ou définissez `XAI_API_KEY`. L’application utilise l’API Responses de xAI directement depuis le serveur; la clé n’est jamais exposée au navigateur. `XAI_MODEL` peut remplacer le modèle `grok-4.7`. L’API xAI est facturée selon l’utilisation; elle n’offre pas le quota gratuit de Groq.

Le bouton d’analyse exige un consentement explicite. À chaque analyse, le texte brut, l’expéditeur, le sujet et la date d’au plus 40 e-mails sont transmis à xAI pour classification. Les requêtes utilisent `store: false`; Mailmind ne persiste pas le contenu des messages ni les résultats d’analyse. Consultez les conditions et règles de conservation du fournisseur avant d’utiliser des données sensibles.

### Gemini (Google)

Dans **Paramètres**, sélectionnez **Google Gemini**, puis renseignez une clé API Gemini et conservez le modèle par défaut `gemini-3.5-flash-lite` ou choisissez-en un autre disponible pour votre compte. Les configurations existantes qui utilisent `gemini-2.5-flash` sont automatiquement migrées vers ce modèle. Vous pouvez aussi définir `GEMINI_API_KEY`, `GEMINI_MODEL` et `AI_PROVIDER=gemini` dans `.env.local` ou Vercel. La clé reste côté serveur et les e-mails sont envoyés uniquement après le consentement explicite affiché dans l’analyse.

## Variables d’environnement

Voir [`.env.example`](./.env.example). En production, définissez impérativement :

- `SESSION_SECRET` : secret aléatoire d’au moins 32 caractères.
- `ADMIN_USERNAME` et `ADMIN_PASSWORD` : identifiants dédiés; le mot de passe doit comporter au moins 12 caractères.
- `DATABASE_URL` : URL de connexion d’une base Neon/Postgres persistante.
- `APP_CONFIG_ENCRYPTION_KEY` : clé Base64 de 32 octets qui chiffre les paramètres saisis dans l’application.

Après connexion, la page **Paramètres** permet d’enregistrer `GOOGLE_CLIENT_ID`, `XAI_API_KEY` et `XAI_MODEL`; ces valeurs sont chiffrées en AES-256-GCM dans Postgres et utilisées à l’exécution sans redéploiement. Les variables `GOOGLE_CLIENT_ID`, `XAI_API_KEY` et `XAI_MODEL` peuvent aussi rester configurées dans l’environnement comme valeurs de secours.

Générez les secrets avec `openssl rand -base64 32`. Ne commitez jamais `.env.local` ni une clé API. La clé `APP_CONFIG_ENCRYPTION_KEY` doit être conservée : sans elle, les paramètres déjà enregistrés ne pourront plus être déchiffrés.

## Déploiement sur Vercel

Le projet utilise le runtime Next.js natif de Vercel; aucun `vercel.json` spécifique n’est nécessaire. Next.js 16 requiert Node.js 20.9 ou supérieur. La route d’analyse demande une durée maximale de 60 secondes.

1. Importez le dépôt GitHub `xsaidi1992/Grock` dans Vercel, avec `main` comme branche de production et le dossier racine `.`.
2. Créez une base Postgres via Neon (ou Vercel Marketplace) et ajoutez `DATABASE_URL` dans **Project Settings → Environment Variables**.
3. Ajoutez les variables d’amorçage ci-dessous à Vercel. Générez `SESSION_SECRET` et `APP_CONFIG_ENCRYPTION_KEY` séparément avec `openssl rand -base64 32`; choisissez un mot de passe admin d’au moins 12 caractères. Ne téléversez pas `.env.local` et n’utilisez pas les identifiants de démonstration.
4. Configurez ces variables pour **Production** et les environnements Preview nécessaires. Déployez `main`.
5. Connectez-vous avec les identifiants admin. Si le client ID Google ou la clé xAI manque, l’application ouvre automatiquement **Paramètres** après la connexion. Le modèle xAI a une valeur par défaut; saisissez les clés de vos comptes Google Cloud et xAI. Ces valeurs sont chiffrées et prises en compte sans redéploiement.
6. Dans Google Cloud Console, ajoutez l’origine HTTPS de votre domaine dans les **origines JavaScript autorisées**. Activez Gmail API, configurez l’écran de consentement et ajoutez votre compte aux utilisateurs test si nécessaire. Aucune URI de redirection ni secret client n’est utilisé par le modèle de jeton.

Variables requises pour Production :

| Variable | Type | Valeur |
| --- | --- | --- |
| `ADMIN_USERNAME` | Config | Identifiant admin dédié |
| `ADMIN_PASSWORD` | Secret | Mot de passe fort, 12 caractères minimum |
| `SESSION_SECRET` | Secret | Secret aléatoire, 32 caractères minimum |
| `DATABASE_URL` | Secret | URL de connexion Neon/Postgres |
| `APP_CONFIG_ENCRYPTION_KEY` | Secret | Clé Base64 aléatoire de 32 octets |
| `GOOGLE_CLIENT_ID` | Config | Facultatif; peut être saisi dans Paramètres |
| `XAI_API_KEY` | Secret | Facultatif; peut être saisi dans Paramètres |
| `XAI_MODEL` | Config | Facultatif; `grok-4.7` par défaut |

Une fois le déploiement prêt, connectez-vous au site, cliquez **Connecter mon compte Gmail**, autorisez l’accès en lecture seule chez Google, puis lancez l’analyse après avoir coché le consentement. Pour les déploiements Preview, ajoutez chaque origine Google exacte ou désactivez la connexion Gmail en Preview. L’API xAI est facturée selon l’utilisation, séparément de Google.

Les variables d’amorçage (`SESSION_SECRET`, `ADMIN_USERNAME`, `ADMIN_PASSWORD`, `DATABASE_URL` et `APP_CONFIG_ENCRYPTION_KEY`) doivent être définies dans Vercel avant le déploiement ou la première connexion. Elles ne peuvent pas être générées ni modifiées par l’application après connexion. Seuls le client ID Google et la clé API xAI peuvent être configurés dans **Paramètres**.

## Vérification

```bash
npm run lint
npx tsc --noEmit
npm run build
```
