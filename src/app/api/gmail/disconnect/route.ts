import { NextResponse } from "next/server";
import { getSession } from "@/lib/session";

export async function POST() {
  const session = await getSession();

  if (!session.isLoggedIn) {
    return NextResponse.json({ error: "Session expirée." }, { status: 401 });
  }

  if (session.gmailAccessToken) {
    let response: Response;

    try {
      response = await fetch("https://oauth2.googleapis.com/revoke", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({ token: session.gmailAccessToken }),
        signal: AbortSignal.timeout(10_000),
      });
    } catch {
      return NextResponse.json(
        { error: "Google ne répond pas. Réessayez la déconnexion." },
        { status: 502 },
      );
    }

    if (!response.ok && response.status !== 400) {
      return NextResponse.json(
        { error: "Google n’a pas confirmé la révocation de l’accès Gmail." },
        { status: 502 },
      );
    }
  }

  session.gmailAccessToken = undefined;
  session.gmailTokenExpiresAt = undefined;
  session.gmailEmail = undefined;
  await session.save();

  return NextResponse.json({ ok: true });
}
