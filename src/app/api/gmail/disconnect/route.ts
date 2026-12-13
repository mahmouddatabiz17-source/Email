import { NextResponse } from "next/server";
import { getSession } from "@/lib/session";

export async function POST() {
  const session = await getSession();

  if (!session.isLoggedIn) {
    return NextResponse.json({ error: "Session expirée." }, { status: 401 });
  }

  session.gmailTokens = undefined;
  session.gmailEmail = undefined;
  await session.save();

  return NextResponse.json({ ok: true });
}
