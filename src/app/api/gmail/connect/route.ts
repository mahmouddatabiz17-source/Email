import { google } from "googleapis";
import { NextResponse } from "next/server";
import { AppError } from "@/lib/app-error";
import { getAppSettings } from "@/lib/app-settings";
import { getGoogleOAuthClient } from "@/lib/google";
import { getSession } from "@/lib/session";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export async function POST(request: Request) {
  const session = await getSession();

  if (!session.isLoggedIn) {
    return NextResponse.json({ error: "Session expirée." }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Requête invalide." }, { status: 400 });
  }

  if (
    !isRecord(body) ||
    typeof body.accessToken !== "string" ||
    body.accessToken.length < 20 ||
    body.accessToken.length > 4096 ||
    /\s/.test(body.accessToken) ||
    typeof body.expiresIn !== "number" ||
    !Number.isFinite(body.expiresIn) ||
    body.expiresIn < 120 ||
    body.expiresIn > 7200
  ) {
    return NextResponse.json(
      { error: "Google n’a pas fourni de jeton Gmail valide." },
      { status: 400 },
    );
  }

  try {
    const settings = await getAppSettings();
    const auth = getGoogleOAuthClient(settings.googleClientId);
    auth.setCredentials({ access_token: body.accessToken });
    const gmail = google.gmail({ version: "v1", auth });
    const profile = await gmail.users.getProfile({ userId: "me" });
    const email = profile.data.emailAddress;

    if (!email) {
      throw new AppError("Impossible de lire l’adresse du compte Gmail.", 502);
    }

    session.gmailAccessToken = body.accessToken;
    session.gmailTokenExpiresAt = Date.now() + body.expiresIn * 1000 - 30_000;
    session.gmailEmail = email;
    await session.save();

    return NextResponse.json({ email });
  } catch (error) {
    const status = error instanceof AppError ? error.status : 401;
    const message =
      error instanceof AppError
        ? error.message
        : "Google a refusé le jeton. Vérifiez que l’accès Gmail en lecture seule a été accordé.";

    return NextResponse.json({ error: message }, { status });
  }
}
