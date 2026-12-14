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
3. Renseignez uniquement `GOOGLE_CLIENT_ID` dans `.env.local`. Le flux Google Identity Services utilise le modèle de jeton côté navigateur : aucun secret client ni URI de redirection n’est nécessaire.

L’application demande uniquement le scope `gmail.readonly`. Elle n’envoie, ne modifie et ne supprime aucun message. Le jeton d’accès est conservé dans la session serveur chiffrée, jamais dans `localStorage`; il expire après environ une heure, puis il faut reconnecter Gmail. Les pièces jointes et le HTML des e-mails ne sont pas transmis à l’analyse.

L’utilisation standard de l’API Gmail est sur le niveau gratuit de Google Workspace. N’activez pas de compte de facturation ni le niveau payant pour ce projet.

### Grok (xAI)

Créez une clé API dans la console xAI, puis définissez `XAI_API_KEY`. L’application utilise l’API Responses de xAI directement depuis le serveur; la clé n’est jamais exposée au navigateur. `XAI_MODEL` peut remplacer le modèle `grok-4.7`. L’API xAI est facturée selon l’utilisation; elle n’offre pas le quota gratuit de Groq.

Le bouton d’analyse exige un consentement explicite. À chaque analyse, le texte brut, l’expéditeur, le sujet et la date d’au plus 40 e-mails sont transmis à xAI pour classification. Les requêtes utilisent `store: false`; Mailmind ne persiste pas le contenu des messages ni les résultats d’analyse. Consultez les conditions et règles de conservation du fournisseur avant d’utiliser des données sensibles.

## Variables d’environnement

Voir [`.env.example`](./.env.example). En production, définissez impérativement :

- `SESSION_SECRET` : secret aléatoire d’au moins 32 caractères.
- `ADMIN_USERNAME` et `ADMIN_PASSWORD` : identifiants dédiés; le mot de passe doit comporter au moins 12 caractères.
- `GOOGLE_CLIENT_ID`.
- `XAI_API_KEY`.

Générez un secret de session avec `openssl rand -base64 32`. Ne commitez jamais `.env.local` ni une clé API.

## Déploiement sur Vercel

Le projet utilise le runtime Next.js natif de Vercel; aucun `vercel.json` spécifique n’est nécessaire. Next.js 16 requiert Node.js 20.9 ou supérieur. La route d’analyse demande une durée maximale de 60 secondes.

1. Importez le dépôt GitHub `xsaidi1992/Grock` dans Vercel, avec `main` comme branche de production et le dossier racine `.`.
2. Dans **Project Settings → Environment Variables**, ajoutez les variables ci-dessous. Ne téléversez pas `.env.local` et ne réutilisez pas les identifiants de démonstration.
3. Configurez-les pour **Production**. Les déploiements Preview ne pourront pas utiliser Gmail tant que leurs URL de retour OAuth ne sont pas explicitement autorisées.
4. Dans Google Cloud Console, ajoutez l’origine HTTPS de votre domaine dans les **origines JavaScript autorisées**. Aucune URI de redirection ni secret client n’est utilisé par le modèle de jeton.
5. Activez l’API Gmail, configurez l’écran de consentement OAuth et ajoutez votre compte comme utilisateur test si l’application est en mode test. Google peut exiger une vérification pour ouvrir l’accès Gmail à d’autres utilisateurs.
6. Déployez `main`. Après chaque modification des variables Vercel, relancez un déploiement pour les appliquer.

Variables requises pour Production :

| Variable | Type | Valeur |
| --- | --- | --- |
| `ADMIN_USERNAME` | Secret/config | Identifiant admin dédié |
| `ADMIN_PASSWORD` | Secret | Mot de passe fort, 12 caractères minimum |
| `SESSION_SECRET` | Secret | Secret aléatoire, 32 caractères minimum |
| `GOOGLE_CLIENT_ID` | Config | Client OAuth Web Google |
| `XAI_API_KEY` | Secret | Nouvelle clé API xAI |
| `XAI_MODEL` | Config | Facultatif; `grok-4.7` par défaut |

Une fois le déploiement prêt, connectez-vous au site, cliquez **Connecter mon compte Gmail**, autorisez l’accès en lecture seule chez Google, puis lancez l’analyse après avoir coché le consentement. Pour les déploiements Preview, ajoutez chaque origine Google exacte ou désactivez la connexion Gmail en Preview. L’API xAI est facturée selon l’utilisation, séparément de Google.

## Vérification

```bash
npm run lint
npx tsc --noEmit
npm run build
```
