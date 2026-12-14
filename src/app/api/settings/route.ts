import { NextResponse } from "next/server";
import { AppError } from "@/lib/app-error";
import {
  getPublicAppSettings,
  isSettingsStoreConfigured,
  saveAppSettings,
} from "@/lib/app-settings";
import { getSession } from "@/lib/session";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function handleError(error: unknown) {
  if (error instanceof AppError) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }

  console.error("Settings request failed.");
  return NextResponse.json(
    { error: "Impossible de charger ou d’enregistrer les paramètres." },
    { status: 500 },
  );
}

export async function GET() {
  const session = await getSession();
  if (!session.isLoggedIn) {
    return NextResponse.json({ error: "Session expirée." }, { status: 401 });
  }

  try {
    return NextResponse.json(await getPublicAppSettings());
  } catch (error) {
    return handleError(error);
  }
}

export async function PUT(request: Request) {
  const session = await getSession();
  if (!session.isLoggedIn) {
    return NextResponse.json({ error: "Session expirée." }, { status: 401 });
  }

  if (!isSettingsStoreConfigured()) {
    return NextResponse.json(
      {
        error:
          "Configurez DATABASE_URL et APP_CONFIG_ENCRYPTION_KEY dans Vercel avant d’enregistrer des paramètres.",
      },
      { status: 503 },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Requête invalide." }, { status: 400 });
  }

  if (
    !isRecord(body) ||
    (body.googleClientId !== undefined &&
      typeof body.googleClientId !== "string") ||
    (body.xaiApiKey !== undefined && typeof body.xaiApiKey !== "string") ||
    (body.geminiApiKey !== undefined &&
      typeof body.geminiApiKey !== "string") ||
    typeof body.xaiModel !== "string" ||
    typeof body.geminiModel !== "string" ||
    (body.aiProvider !== "gemini" && body.aiProvider !== "xai")
  ) {
    return NextResponse.json({ error: "Paramètres invalides." }, { status: 400 });
  }

  const googleClientId =
    typeof body.googleClientId === "string" ? body.googleClientId.trim() : "";
  const xaiApiKey =
    typeof body.xaiApiKey === "string" ? body.xaiApiKey.trim() : "";
  const geminiApiKey =
    typeof body.geminiApiKey === "string" ? body.geminiApiKey.trim() : "";
  const xaiModel = body.xaiModel.trim();
  const geminiModel = body.geminiModel.trim();

  if (
    googleClientId.length > 500 ||
    xaiApiKey.length > 4096 ||
    geminiApiKey.length > 4096 ||
    (googleClientId && /\s/.test(googleClientId)) ||
    (xaiApiKey && /\s/.test(xaiApiKey)) ||
    (geminiApiKey && /\s/.test(geminiApiKey)) ||
    !xaiModel ||
    xaiModel.length > 120 ||
    !geminiModel ||
    geminiModel.length > 120
  ) {
    return NextResponse.json(
      { error: "Vérifiez les valeurs saisies puis réessayez." },
      { status: 400 },
    );
  }

  try {
    await saveAppSettings({
      googleClientId,
      aiProvider: body.aiProvider,
      geminiApiKey,
      geminiModel,
      xaiApiKey,
      xaiModel,
    });
    return NextResponse.json(await getPublicAppSettings());
  } catch (error) {
    return handleError(error);
  }
}
