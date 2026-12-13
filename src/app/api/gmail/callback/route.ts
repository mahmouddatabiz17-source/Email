import { NextResponse } from "next/server";
import { google } from "googleapis";
import { AppError } from "@/lib/app-error";
import { getGoogleOAuthClient } from "@/lib/google";
import { getSession, safeEqual } from "@/lib/session";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const providerError = url.searchParams.get("error");
  const state = url.searchParams.get("state");
  const code = url.searchParams.get("code");
  const session = await getSession();
  const destination = new URL("/", request.url);

  if (
    !session.isLoggedIn ||
    !session.oauthState ||
    !state ||
    !safeEqual(state, session.oauthState)
  ) {
    destination.searchParams.set(
      "gmail_error",
      "La vérification Google a échoué. Relancez la connexion.",
    );
    session.oauthState = undefined;
    await session.save();
    return NextResponse.redirect(destination);
  }

  if (providerError) {
    destination.searchParams.set(
      "gmail_error",
      "La connexion Gmail a été annulée.",
    );
    session.oauthState = undefined;
    await session.save();
    return NextResponse.redirect(destination);
  }

  if (!code) {
    destination.searchParams.set(
      "gmail_error",
      "Google n’a pas fourni de code de connexion. Relancez la connexion.",
    );
    session.oauthState = undefined;
    await session.save();
    return NextResponse.redirect(destination);
  }

  try {
    const oauth = getGoogleOAuthClient();
    const { tokens } = await oauth.getToken(code);
    const refreshToken =
      tokens.refresh_token ?? session.gmailTokens?.refresh_token;

    if (!refreshToken) {
      throw new AppError(
        "Google n’a pas fourni de jeton de renouvellement. Réessayez la connexion.",
        502,
      );
    }

    oauth.setCredentials(tokens);
    const gmail = google.gmail({
      version: "v1",
      auth: oauth,
    });
    const profile = await gmail.users.getProfile({ userId: "me" });
    const email = profile.data.emailAddress;

    if (!email) {
      throw new AppError("Impossible de lire l’adresse du compte Gmail.", 502);
    }

    session.gmailTokens = { refresh_token: refreshToken };
    session.gmailEmail = email;
    session.oauthState = undefined;
    await session.save();
    destination.searchParams.set("gmail_connected", "1");
    return NextResponse.redirect(destination);
  } catch (error) {
    destination.searchParams.set(
      "gmail_error",
      error instanceof AppError
        ? error.message
        : "Impossible de finaliser la connexion Gmail.",
    );
    session.oauthState = undefined;
    await session.save();
    return NextResponse.redirect(destination);
  }
}
