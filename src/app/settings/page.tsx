import { Suspense } from "react";
import { redirect } from "next/navigation";
import { io } from "next/cache";
import { SettingsForm } from "@/components/settings-form";
import {
  getPublicAppSettings,
  isSettingsStoreConfigured,
} from "@/lib/app-settings";
import { getSession } from "@/lib/session";

export const metadata = {
  title: "Paramètres — Mailmind",
};

export default function SettingsPage() {
  return (
    <Suspense
      fallback={
        <main className="grid-paper flex min-h-screen items-center justify-center">
          <div className="h-10 w-10 animate-pulse rounded-2xl bg-[#193b2b]" />
        </main>
      }
    >
      <AuthenticatedSettings />
    </Suspense>
  );
}

async function AuthenticatedSettings() {
  await io();
  const session = await getSession();

  if (!session.isLoggedIn) redirect("/");

  const settings = await getPublicAppSettings();
  return (
    <SettingsForm
      username={session.username ?? "admin"}
      storageReady={isSettingsStoreConfigured()}
      googleClientIdConfigured={settings.googleClientIdConfigured}
      aiProvider={settings.aiProvider}
      geminiApiKeyConfigured={settings.geminiApiKeyConfigured}
      geminiModel={settings.geminiModel}
      xaiApiKeyConfigured={settings.xaiApiKeyConfigured}
      xaiModel={settings.xaiModel}
    />
  );
}
