import { Suspense } from "react";
import { redirect } from "next/navigation";
import { io } from "next/cache";
import { getSession } from "@/lib/session";
import { getAppSettings } from "@/lib/app-settings";
import { Dashboard } from "@/components/dashboard";
import { LoginScreen } from "@/components/login-screen";

export default function Home() {
  return (
    <Suspense
      fallback={
        <main className="grid-paper flex min-h-screen items-center justify-center">
          <div className="h-10 w-10 animate-pulse rounded-2xl bg-[#193b2b]" />
        </main>
      }
    >
      <AuthenticatedHome />
    </Suspense>
  );
}

async function AuthenticatedHome() {
  await io();

  if (process.env.NODE_ENV === "production") {
    const missingVariables = [
      !process.env.SESSION_SECRET || process.env.SESSION_SECRET.length < 32
        ? "SESSION_SECRET (32 caractères minimum)"
        : null,
      !process.env.ADMIN_USERNAME ? "ADMIN_USERNAME" : null,
      !process.env.ADMIN_PASSWORD || process.env.ADMIN_PASSWORD.length < 12
        ? "ADMIN_PASSWORD (12 caractères minimum)"
        : null,
    ].filter((value): value is string => value !== null);

    if (missingVariables.length > 0) {
      return (
        <main className="grid-paper flex min-h-screen items-center justify-center px-5 py-10">
          <section className="w-full max-w-xl rounded-[26px] border border-white/80 bg-white p-8 shadow-[0_25px_70px_rgba(27,45,33,.1)] sm:p-10">
            <p className="text-[11px] font-semibold uppercase tracking-[0.17em] text-[#758272]">
              Configuration requise
            </p>
            <h1 className="mt-3 text-2xl font-semibold tracking-tight text-[#17231d]">
              Variables Vercel manquantes
            </h1>
            <p className="mt-3 text-sm leading-6 text-[#778078]">
              Ajoutez les variables ci-dessous dans les paramètres de votre
              projet Vercel, puis redéployez. Aucune valeur secrète n’est affichée.
            </p>
            <ul className="mt-5 space-y-2">
              {missingVariables.map((variable) => (
                <li
                  key={variable}
                  className="rounded-xl bg-[#f7f9f4] px-4 py-3 font-mono text-sm text-[#35553c]"
                >
                  {variable}
                </li>
              ))}
            </ul>
          </section>
        </main>
      );
    }
  }

  const session = await getSession();

  if (!session.isLoggedIn) {
    return <LoginScreen showDemoCredentials={process.env.NODE_ENV === "development"} />;
  }

  const settings = await getAppSettings();

  const aiConfigured =
    settings.aiProvider === "gemini"
      ? Boolean(settings.geminiApiKey)
      : Boolean(settings.xaiApiKey);

  if (!settings.googleClientId || !aiConfigured) {
    redirect("/settings");
  }

  return (
    <Dashboard
      username={session.username ?? "admin"}
      gmailEmail={
        session.gmailAccessToken ? session.gmailEmail ?? null : null
      }
      gmailTokenExpiresAt={session.gmailTokenExpiresAt ?? null}
      googleClientId={settings.googleClientId}
      aiProvider={settings.aiProvider}
    />
  );
}
