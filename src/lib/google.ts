import { google } from "googleapis";
import { AppError } from "@/lib/app-error";
import type { SessionData } from "@/lib/session";

const gmailReadonlyScope = "https://www.googleapis.com/auth/gmail.readonly";

export function getGoogleOAuthClient(clientId: string) {
  if (!clientId) {
    throw new AppError(
      "La connexion Gmail n’est pas configurée. Ajoutez le client ID dans les paramètres.",
      503,
    );
  }

  return new google.auth.OAuth2(clientId);
}

export function getAuthenticatedGmail(
  session: SessionData,
  clientId: string,
) {
  if (!session.gmailAccessToken || !session.gmailTokenExpiresAt) {
    throw new AppError("Connectez d’abord une boîte Gmail.", 401);
  }

  if (session.gmailTokenExpiresAt <= Date.now()) {
    throw new AppError(
      "L’autorisation Gmail a expiré. Reconnectez votre compte pour continuer.",
      401,
    );
  }

  const auth = getGoogleOAuthClient(clientId);
  auth.setCredentials({
    access_token: session.gmailAccessToken,
    expiry_date: session.gmailTokenExpiresAt,
  });

  return google.gmail({ version: "v1", auth });
}

export { gmailReadonlyScope };
