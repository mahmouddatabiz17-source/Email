import { createHash, timingSafeEqual } from "node:crypto";
import { getIronSession, type SessionOptions } from "iron-session";
import { cookies } from "next/headers";

export type GmailTokens = {
  refresh_token: string;
  access_token?: string;
  expiry_date?: number;
  token_type?: string;
  scope?: string;
};

export type SessionData = {
  isLoggedIn?: boolean;
  username?: string;
  gmailEmail?: string;
  gmailTokens?: GmailTokens;
  oauthState?: string;
};

const localSecret = "local-development-secret-change-before-deploy-2026";

function getSessionOptions(): SessionOptions {
  const password = process.env.SESSION_SECRET ?? localSecret;

  if (
    process.env.NODE_ENV === "production" &&
    (!process.env.SESSION_SECRET || process.env.SESSION_SECRET.length < 32)
  ) {
    throw new Error("SESSION_SECRET must contain at least 32 characters in production.");
  }

  return {
    cookieName: "mailmind_session",
    password,
    cookieOptions: {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    },
  };
}

export async function getSession() {
  return getIronSession<SessionData>(await cookies(), getSessionOptions());
}

export function safeEqual(left: string, right: string) {
  const hash = (value: string) =>
    createHash("sha256").update(value).digest();

  return timingSafeEqual(hash(left), hash(right));
}
