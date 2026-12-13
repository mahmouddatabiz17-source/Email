import { google } from "googleapis";
import { AppError } from "@/lib/app-error";
import type { SessionData } from "@/lib/session";

const gmailReadonlyScope = "https://www.googleapis.com/auth/gmail.readonly";

export function getGoogleOAuthClient() {
  const clientId = process.env.GOOGLE_CLIENT_ID;

  if (!clientId) {
    throw new AppError(
      "La connexion Gmail n’est pas configurée. Définissez GOOGLE_CLIENT_ID.",
      503,
    );
  }

  return new google.auth.OAuth2(clientId);
}

export function getAuthenticatedGmail(session: SessionData) {
  if (!session.gmailAccessToken || !session.gmailTokenExpiresAt) {
    throw new AppError("Connectez d’abord une boîte Gmail.", 401);
  }

  if (session.gmailTokenExpiresAt <= Date.now()) {
    throw new AppError(
      "L’autorisation Gmail a expiré. Reconnectez votre compte pour continuer.",
      401,
    );
  }

  const auth = getGoogleOAuthClient();
  auth.setCredentials({
    access_token: session.gmailAccessToken,
    expiry_date: session.gmailTokenExpiresAt,
  });

  return google.gmail({ version: "v1", auth });
}

export { gmailReadonlyScope };
