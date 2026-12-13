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

1. Dans Google Cloud Console, activez l’API Gmail et créez un identifiant OAuth de type **Application Web**.
2. Ajoutez `http://localhost:3000/api/gmail/callback` dans les URI de redirection autorisées.
3. Renseignez `GOOGLE_CLIENT_ID` et `GOOGLE_CLIENT_SECRET` dans `.env.local`.
4. En production, configurez l’URL publique HTTPS et l’URI OAuth correspondante.

L’application demande uniquement le scope `gmail.readonly`. Elle n’envoie, ne modifie et ne supprime aucun message. Les pièces jointes et le HTML des e-mails ne sont pas transmis à l’analyse.

### Groq

Créez une clé API depuis le tableau de bord Groq, puis définissez `GROQ_API_KEY`. L’application appelle l’API Groq directement depuis le serveur; la clé n’est jamais exposée au navigateur. `GROQ_MODEL` peut remplacer le modèle par défaut.

Le bouton d’analyse exige un consentement explicite. À chaque analyse, le texte brut, l’expéditeur, le sujet et la date d’au plus 40 e-mails sont transmis à Groq pour classification. Mailmind ne persiste pas le contenu des messages ni les résultats d’analyse. Consultez les conditions et règles de conservation du fournisseur avant d’utiliser des données sensibles. Le quota gratuit de Groq, les modèles proposés et leurs limites peuvent évoluer.

## Variables d’environnement

Voir [`.env.example`](./.env.example). En production, définissez impérativement :

- `SESSION_SECRET` : secret aléatoire d’au moins 32 caractères.
- `ADMIN_USERNAME` et `ADMIN_PASSWORD` : identifiants dédiés; le mot de passe doit comporter au moins 12 caractères.
- `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` et `GMAIL_OAUTH_REDIRECT_URI`.
- `GROQ_API_KEY`.

Générez un secret de session avec `openssl rand -base64 32`. Ne commitez jamais `.env.local` ni une clé API.

## Vérification

```bash
npm run lint
npx tsc --noEmit
npm run build
```
