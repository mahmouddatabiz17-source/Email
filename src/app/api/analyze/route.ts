import type { gmail_v1 } from "googleapis";
import { NextResponse } from "next/server";
import { getAppSettings, type AppSettings } from "@/lib/app-settings";
import { analyzeMails, type MailForAnalysis } from "@/lib/mail-analysis";
import { AppError } from "@/lib/app-error";
import { getAuthenticatedGmail } from "@/lib/google";
import { getSession, type SessionData } from "@/lib/session";

export const maxDuration = 60;

function getHeader(
  headers: gmail_v1.Schema$MessagePartHeader[] | undefined,
  name: string,
) {
  return (
    headers?.find((header) => header.name?.toLowerCase() === name.toLowerCase())
      ?.value ?? ""
  );
}

function collectPlainText(part: gmail_v1.Schema$MessagePart): string[] {
  const text: string[] = [];

  if (
    part.mimeType === "text/plain" &&
    part.body?.data &&
    !part.body.attachmentId
  ) {
    text.push(Buffer.from(part.body.data, "base64url").toString("utf8"));
  }

  for (const child of part.parts ?? []) {
    text.push(...collectPlainText(child));
  }

  return text;
}

async function getRecentMails(
  session: SessionData,
  settings: AppSettings,
): Promise<MailForAnalysis[]> {
  const gmail = getAuthenticatedGmail(session, settings.googleClientId);
  const list = await gmail.users.messages.list({
    userId: "me",
    q: "in:inbox newer_than:30d",
    maxResults: 40,
  });
  const messages = list.data.messages ?? [];
  const mails: MailForAnalysis[] = [];

  for (let index = 0; index < messages.length; index += 8) {
    const batch = messages.slice(index, index + 8);
    const results = await Promise.all(
      batch.map(async ({ id }) => {
        if (!id) return null;

        const response = await gmail.users.messages.get({
          userId: "me",
          id,
          format: "full",
        });
        const message = response.data;
        const headers = message.payload?.headers;
        const internalDate = Number(message.internalDate);
        const receivedAt = Number.isFinite(internalDate)
          ? new Date(internalDate).toISOString()
          : new Date().toISOString();
        const body = message.payload
          ? collectPlainText(message.payload).join("\n")
          : "";

        return {
          id,
          from: getHeader(headers, "from").slice(0, 300),
          subject: (getHeader(headers, "subject") || "(sans objet)").slice(0, 300),
          receivedAt,
          content: (body || message.snippet || "").slice(0, 1600),
        };
      }),
    );

    mails.push(...results.filter((mail): mail is MailForAnalysis => mail !== null));
  }

  return mails;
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
    typeof body !== "object" ||
    body === null ||
    !("consent" in body) ||
    body.consent !== true
  ) {
    return NextResponse.json(
      { error: "Confirmez le partage des e-mails avant l’analyse." },
      { status: 400 },
    );
  }

  try {
    const settings = await getAppSettings();
    const mails = await getRecentMails(session, settings);
    const analysis = await analyzeMails(mails, settings);
    return NextResponse.json(analysis);
  } catch (error) {
    if (error instanceof AppError) {
      if (error.status === 401) {
        session.gmailAccessToken = undefined;
        session.gmailTokenExpiresAt = undefined;
        session.gmailEmail = undefined;
        await session.save();
        return NextResponse.json(
          { error: error.message, reconnectGmail: true },
          { status: 401 },
        );
      }

      return NextResponse.json({ error: error.message }, { status: error.status });
    }

    return NextResponse.json(
      {
        error:
          "L’analyse a échoué. Vérifiez les accès Gmail et les paramètres du fournisseur IA, puis réessayez.",
      },
      { status: 502 },
    );
  }
}
