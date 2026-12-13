import { Suspense } from "react";
import { io } from "next/cache";
import { getSession } from "@/lib/session";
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
  const session = await getSession();

  if (!session.isLoggedIn) {
    return <LoginScreen showDemoCredentials={process.env.NODE_ENV === "development"} />;
  }

  return (
    <Dashboard
      username={session.username ?? "admin"}
      gmailEmail={
        session.gmailAccessToken ? session.gmailEmail ?? null : null
      }
      gmailTokenExpiresAt={session.gmailTokenExpiresAt ?? null}
      googleClientId={process.env.GOOGLE_CLIENT_ID ?? ""}
    />
  );
}
