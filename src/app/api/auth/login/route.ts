import { NextResponse } from "next/server";
import { getSession, safeEqual } from "@/lib/session";

export async function POST(request: Request) {
  let credentials: unknown;

  try {
    credentials = await request.json();
  } catch {
    return NextResponse.json({ error: "Requête invalide." }, { status: 400 });
  }

  if (
    typeof credentials !== "object" ||
    credentials === null ||
    !("username" in credentials) ||
    !("password" in credentials) ||
    typeof credentials.username !== "string" ||
    typeof credentials.password !== "string"
  ) {
    return NextResponse.json(
      { error: "Saisissez un identifiant et un mot de passe valides." },
      { status: 400 },
    );
  }

  const username = process.env.ADMIN_USERNAME ?? "admin";
  const password = process.env.ADMIN_PASSWORD ?? "admin";
  const localDefaultsAllowed = process.env.NODE_ENV === "development";

  if (
    !localDefaultsAllowed &&
    (!process.env.ADMIN_USERNAME ||
      !process.env.ADMIN_PASSWORD ||
      password.length < 12)
  ) {
    return NextResponse.json(
      { error: "Les identifiants administrateur ne sont pas configurés." },
      { status: 503 },
    );
  }

  if (
    !safeEqual(credentials.username, username) ||
    !safeEqual(credentials.password, password)
  ) {
    return NextResponse.json(
      { error: "Identifiant ou mot de passe incorrect." },
      { status: 401 },
    );
  }

  const session = await getSession();
  session.isLoggedIn = true;
  session.username = username;
  await session.save();

  return NextResponse.json({ ok: true });
}
