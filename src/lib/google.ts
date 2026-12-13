import { google } from "googleapis";
import { AppError } from "@/lib/app-error";
import type { SessionData } from "@/lib/session";

const gmailReadonlyScope = "https://www.googleapis.com/auth/gmail.readonly";

export function getGoogleOAuthClient() {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  const redirectUri =
    process.env.GMAIL_OAUTH_REDIRECT_URI ??
    (process.env.NEXT_PUBLIC_APP_URL
      ? new URL("/api/gmail/callback", process.env.NEXT_PUBLIC_APP_URL).toString()
      : process.env.NODE_ENV === "development"
        ? "http://localhost:3000/api/gmail/callback"
        : undefined);

  if (!clientId || !clientSecret || !redirectUri) {
    throw new AppError(
      "La connexion Gmail n’est pas configurée. Vérifiez les variables Google OAuth.",
      503,
    );
  }

  return new google.auth.OAuth2(clientId, clientSecret, redirectUri);
}

export function getAuthenticatedGmail(session: SessionData) {
  if (!session.gmailTokens?.refresh_token) {
    throw new AppError("Connectez d’abord une boîte Gmail.", 401);
  }

  const auth = getGoogleOAuthClient();
  auth.setCredentials(session.gmailTokens);

  return google.gmail({ version: "v1", auth });
}

export { gmailReadonlyScope };
