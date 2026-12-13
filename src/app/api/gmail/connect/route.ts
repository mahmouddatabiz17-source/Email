import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { getGoogleOAuthClient, gmailReadonlyScope } from "@/lib/google";
import { AppError } from "@/lib/app-error";
import { getSession } from "@/lib/session";

export async function GET(request: Request) {
  const session = await getSession();

  if (!session.isLoggedIn) {
    return NextResponse.redirect(new URL("/", request.url));
  }

  try {
    const oauth = getGoogleOAuthClient();
    const state = randomBytes(32).toString("hex");
    session.oauthState = state;
    await session.save();

    const authorizationUrl = oauth.generateAuthUrl({
      access_type: "offline",
      prompt: "consent",
      scope: [gmailReadonlyScope],
      state,
    });

    return NextResponse.redirect(authorizationUrl);
  } catch (error) {
    const message =
      error instanceof AppError
        ? error.message
        : "La connexion Google n’a pas pu démarrer.";
    const destination = new URL("/", request.url);
    destination.searchParams.set("gmail_error", message);
    return NextResponse.redirect(destination);
  }
}
