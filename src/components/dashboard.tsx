"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Script from "next/script";
import {
  Activity,
  ArrowRight,
  BarChart3,
  Bell,
  Check,
  Inbox,
  LayoutDashboard,
  LogOut,
  Mail,
  MessageCircle,
  MoreHorizontal,
  RefreshCw,
  Settings,
  ShieldCheck,
  Sparkles,
  Tag,
  TrendingUp,
  Unplug,
  Zap,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import type { MailAnalysis } from "@/lib/mail-analysis";

type DashboardProps = {
  username: string;
  gmailEmail: string | null;
  gmailTokenExpiresAt: number | null;
  googleClientId: string;
  aiProvider: "gemini" | "xai";
};

type GoogleTokenResponse = {
  access_token?: string;
  expires_in?: number;
  error?: string;
  scope?: string;
};

type GoogleTokenClient = {
  requestAccessToken: () => void;
};

type GoogleOAuthApi = {
  initTokenClient: (options: {
    client_id: string;
    scope: string;
    callback: (response: GoogleTokenResponse) => void;
    error_callback: (error: { message?: string }) => void;
  }) => GoogleTokenClient;
  hasGrantedAllScopes: (
    response: GoogleTokenResponse,
    ...scopes: string[]
  ) => boolean;
};

declare global {
  interface Window {
    google?: {
      accounts: {
        oauth2: GoogleOAuthApi;
      };
    };
  }
}

const gmailReadonlyScope = "https://www.googleapis.com/auth/gmail.readonly";

const navItems = [
  { label: "Vue d’ensemble", icon: LayoutDashboard, href: "#overview", active: true },
  { label: "Priorités", icon: Zap, href: "#priorities", active: false },
  { label: "Tendances", icon: TrendingUp, href: "#trends", active: false },
];

function initials(value: string) {
  return value.slice(0, 1).toUpperCase();
}

function shortDate(value: string) {
  return new Intl.DateTimeFormat("fr-FR", {
    day: "numeric",
    month: "short",
  }).format(new Date(value));
}

export function Dashboard({
  username,
  gmailEmail,
  gmailTokenExpiresAt,
  googleClientId,
  aiProvider,
}: DashboardProps) {
  const router = useRouter();
  const [analysis, setAnalysis] = useState<MailAnalysis | null>(null);
  const [consent, setConsent] = useState(false);
  const [loading, setLoading] = useState(false);
  const [googleScriptReady, setGoogleScriptReady] = useState(false);
  const [connectedEmail, setConnectedEmail] = useState(gmailEmail);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [activeNav, setActiveNav] = useState("Vue d’ensemble");
  const [dateLabel, setDateLabel] = useState("");

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDateLabel(
        new Intl.DateTimeFormat("fr-FR", {
          weekday: "long",
          day: "numeric",
          month: "long",
        }).format(new Date()),
      );

      const params = new URLSearchParams(window.location.search);
      const gmailError = params.get("gmail_error");
      if (gmailError) setError(gmailError);
      if (params.get("gmail_connected")) {
        setNotice("Votre compte Gmail est connecté.");
      }
      if (gmailError || params.has("gmail_connected")) {
        window.history.replaceState({}, "", window.location.pathname);
      }
    }, 0);

    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!gmailTokenExpiresAt) return;

    const timer = window.setTimeout(
      () => setConnectedEmail(null),
      Math.max(0, gmailTokenExpiresAt - Date.now()),
    );

    return () => window.clearTimeout(timer);
  }, [gmailTokenExpiresAt]);

  const sentimentTotal = analysis
    ? analysis.sentiment.positive + analysis.sentiment.neutral + analysis.sentiment.negative
    : 0;
  const sentimentStyle = useMemo(() => {
    if (!analysis || sentimentTotal === 0) {
      return { background: "conic-gradient(#edf0ea 0deg 360deg)" };
    }
    const positive = (analysis.sentiment.positive / sentimentTotal) * 360;
    const neutral =
      positive + (analysis.sentiment.neutral / sentimentTotal) * 360;
    return {
      background: `conic-gradient(#bce76d 0deg ${positive}deg, #d9e2d4 ${positive}deg ${neutral}deg, #e89682 ${neutral}deg 360deg)`,
    };
  }, [analysis, sentimentTotal]);

  async function runAnalysis() {
    setError("");
    setNotice("");
    setLoading(true);

    try {
      const response = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ consent }),
      });
      const result = await response.json();

      if (!response.ok) {
        setError(result.error ?? "L’analyse a échoué.");
        if (result.reconnectGmail) setConnectedEmail(null);
        if (response.status === 401 && !result.reconnectGmail) router.refresh();
        return;
      }

      setAnalysis(result as MailAnalysis);
      setNotice("Analyse terminée — vos indicateurs sont à jour.");
      setConsent(false);
    } catch {
      setError("Impossible de joindre le serveur. Vérifiez votre connexion.");
    } finally {
      setLoading(false);
    }
  }

  async function saveGoogleToken(token: GoogleTokenResponse) {
    if (token.error || !token.access_token || !token.expires_in) {
      setError("Google n’a pas autorisé l’accès à Gmail. Réessayez.");
      return;
    }

    if (
      !window.google?.accounts.oauth2.hasGrantedAllScopes(
        token,
        gmailReadonlyScope,
      )
    ) {
      setError("L’accès Gmail en lecture seule est requis pour continuer.");
      return;
    }

    try {
      const response = await fetch("/api/gmail/connect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          accessToken: token.access_token,
          expiresIn: token.expires_in,
        }),
      });
      const result = await response.json();

      if (!response.ok) {
        setError(result.error ?? "La connexion Gmail a échoué.");
        return;
      }

      setConnectedEmail(result.email);
      setNotice("Votre compte Gmail est connecté en lecture seule.");
      router.refresh();
    } catch {
      setError("Impossible de vérifier l’accès Gmail auprès du serveur.");
    }
  }

  function connectGmail() {
    setError("");
    setNotice("");

    if (!googleClientId) {
      setError("Configurez le client Google dans les paramètres.");
      return;
    }

    if (!window.google?.accounts.oauth2) {
      setError("Le service de connexion Google n’est pas encore chargé.");
      return;
    }

    try {
      const tokenClient = window.google.accounts.oauth2.initTokenClient({
        client_id: googleClientId,
        scope: gmailReadonlyScope,
        callback: (token) => {
          void saveGoogleToken(token);
        },
        error_callback: () => {
          setError("La fenêtre de connexion Google n’a pas pu être ouverte.");
        },
      });

      tokenClient.requestAccessToken();
    } catch {
      setError("La fenêtre de connexion Google n’a pas pu être ouverte.");
    }
  }

  async function logout() {
    try {
      const response = await fetch("/api/auth/logout", { method: "POST" });
      if (!response.ok) {
        setError("La déconnexion a échoué. Réessayez.");
        return;
      }
      router.refresh();
    } catch {
      setError("Impossible de joindre le serveur pour vous déconnecter.");
    }
  }

  async function disconnectGmail() {
    try {
      const response = await fetch("/api/gmail/disconnect", { method: "POST" });
      if (!response.ok) {
        const result = await response.json();
        setError(result.error ?? "La déconnexion Gmail a échoué. Réessayez.");
        return;
      }
      setConnectedEmail(null);
      router.refresh();
    } catch {
      setError("Impossible de joindre le serveur pour déconnecter Gmail.");
    }
  }

  const totalEmails = analysis?.totalEmails ?? null;
  const maxTrend = Math.max(1, ...(analysis?.weeklyTrend.map((day) => day.count) ?? []));
  const categories = analysis
    ? [...analysis.categories].sort((a, b) => b.count - a.count).slice(0, 5)
    : [];
  const maxCategory = Math.max(1, ...categories.map((category) => category.count));

  return (
    <>
    <Script
      src="https://accounts.google.com/gsi/client"
      strategy="afterInteractive"
      onReady={() => setGoogleScriptReady(true)}
      onError={() => setError("Le service de connexion Google est indisponible.")}
    />
    <div className="min-h-screen bg-[#f5f6f2]">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[238px] flex-col bg-[#162b20] px-5 py-6 text-white lg:flex">
        <a href="#overview" className="flex items-center gap-3 px-2">
          <div className="flex h-10 w-10 items-center justify-center rounded-[13px] bg-[#dfff83] text-[#193b2b]">
            <Inbox size={19} strokeWidth={2.5} />
          </div>
          <div>
            <p className="text-[14px] font-bold tracking-[0.14em]">MAILMIND</p>
            <p className="mt-0.5 text-[9px] tracking-[0.19em] text-white/45">INBOX INTELLIGENCE</p>
          </div>
        </a>

        <div className="mt-12">
          <p className="px-3 text-[9px] font-semibold uppercase tracking-[0.2em] text-white/35">
            Espace de travail
          </p>
          <nav className="mt-3 space-y-1">
            {navItems.map(({ label, icon: Icon, href }) => (
              <a
                key={label}
                href={href}
                onClick={() => setActiveNav(label)}
                className={`flex h-11 items-center gap-3 rounded-xl px-3 text-[12px] transition ${
                  activeNav === label
                    ? "bg-white/[0.11] font-medium text-[#e2f5ae]"
                    : "text-white/60 hover:bg-white/[0.06] hover:text-white"
                }`}
              >
                <Icon size={16} />
                {label}
                {label === "Priorités" && analysis && analysis.urgentCount > 0 && (
                  <span className="ml-auto rounded-full bg-[#dfff83] px-2 py-0.5 text-[9px] font-bold text-[#193b2b]">
                    {analysis.urgentCount}
                  </span>
                )}
              </a>
            ))}
          </nav>
          <a
            href="/settings"
            className="mt-3 flex h-11 items-center gap-3 rounded-xl px-3 text-[12px] text-white/60 transition hover:bg-white/[0.06] hover:text-white"
          >
            <Settings size={16} />
            Paramètres
          </a>
        </div>

        <div className="mt-auto">
          <div className="rounded-2xl border border-white/10 bg-white/[0.06] p-4">
            <div className="flex items-center gap-2 text-[#dfff83]">
              <ShieldCheck size={15} />
              <span className="text-[10px] font-semibold">Confidentialité</span>
            </div>
            <p className="mt-2 text-[10px] leading-[1.7] text-white/50">
              Lecture seule. Aucun e-mail n’est envoyé, modifié ou supprimé.
            </p>
          </div>
          <div className="mt-5 flex items-center justify-between border-t border-white/10 pt-5">
            <div className="flex min-w-0 items-center gap-2.5">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#dfff83]/15 text-[11px] font-semibold text-[#e7f6bf]">
                {initials(username)}
              </div>
              <div className="min-w-0">
                <p className="truncate text-[11px] font-medium">{username}</p>
                <p className="text-[9px] text-white/40">Administrateur</p>
              </div>
            </div>
            <button
              aria-label="Se déconnecter"
              onClick={logout}
              className="rounded-lg p-2 text-white/50 transition hover:bg-white/10 hover:text-white"
            >
              <LogOut size={15} />
            </button>
          </div>
        </div>
      </aside>

      <div className="lg:pl-[238px]">
        <header className="sticky top-0 z-20 flex h-[68px] items-center justify-between border-b border-[#e9ece6] bg-[#f5f6f2]/90 px-5 backdrop-blur-xl sm:px-8 lg:px-10">
          <div className="flex items-center gap-3 lg:hidden">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#193b2b] text-[#dfff83]">
              <Inbox size={17} />
            </div>
            <span className="text-[12px] font-bold tracking-[0.12em]">MAILMIND</span>
          </div>
          <div className="hidden items-center gap-2 text-[11px] capitalize text-[#8a948b] lg:flex">
            <span>Workspace</span>
            <span className="text-[#c0c6be]">/</span>
            <span className="font-medium text-[#34443a]">{activeNav}</span>
          </div>
          <div className="flex items-center gap-3">
            <span className="hidden text-[11px] capitalize text-[#7d887f] sm:block">
              {dateLabel}
            </span>
            <span className="hidden h-4 w-px bg-[#dfe4dc] sm:block" />
            <button
              aria-label="Notifications"
              className="relative flex h-9 w-9 items-center justify-center rounded-xl border border-[#e5e9e2] bg-white text-[#627067] transition hover:border-[#d3ddc9]"
            >
              <Bell size={15} />
              <span className="absolute right-[8px] top-[7px] h-1.5 w-1.5 rounded-full bg-[#a9d65c] ring-2 ring-white" />
            </button>
            <a
              aria-label="Paramètres"
              href="/settings"
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#e5e9e2] bg-white text-[#627067] transition hover:border-[#d3ddc9]"
            >
              <Settings size={15} />
            </a>
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#d8e6c6] text-[11px] font-semibold text-[#37523c]">
              {initials(username)}
            </div>
          </div>
        </header>

        <main id="overview" className="mx-auto max-w-[1440px] px-5 pb-12 pt-8 sm:px-8 lg:px-10 lg:pt-10">
          <div className="animate-enter flex flex-col justify-between gap-5 md:flex-row md:items-end">
            <div>
              <p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#8a968a]">
                Votre tableau de bord
              </p>
              <h1 className="text-[28px] font-semibold tracking-[-0.05em] text-[#17231d] sm:text-[34px]">
                Votre boîte. <span className="text-[#809077]">En clair.</span>
              </h1>
              <p className="mt-2 text-[12px] text-[#79847b]">
                Les signaux qui comptent, sans le bruit.
              </p>
            </div>
            <div className="flex items-center gap-2 self-start md:self-auto">
              <span className={`flex h-8 items-center gap-2 rounded-full border px-3 text-[10px] font-medium ${
                connectedEmail
                  ? "border-[#dce9ce] bg-[#f2f8e9] text-[#5b773c]"
                  : "border-[#e8ebe5] bg-white text-[#8b938b]"
              }`}>
                <span className={`h-1.5 w-1.5 rounded-full ${connectedEmail ? "bg-[#8fbd50]" : "bg-[#b3bbb2]"}`} />
                {connectedEmail ? "Gmail connecté" : "Gmail non connecté"}
              </span>
              {connectedEmail && (
                <button
                  aria-label="Déconnecter Gmail"
                  title="Déconnecter Gmail"
                  onClick={disconnectGmail}
                  className="flex h-8 w-8 items-center justify-center rounded-full border border-[#e8ebe5] bg-white text-[#869188] hover:text-[#af5148]"
                >
                  <Unplug size={13} />
                </button>
              )}
            </div>
          </div>

          <section className="animate-enter relative mt-7 overflow-hidden rounded-[24px] bg-[#193b2b] px-6 py-7 text-white shadow-[0_18px_42px_rgba(25,59,43,.13)] sm:px-8 sm:py-8">
            <div className="pointer-events-none absolute -right-14 -top-32 h-[330px] w-[330px] rounded-full border border-white/[0.08]" />
            <div className="pointer-events-none absolute -right-1 top-[-70px] h-[230px] w-[230px] rounded-full border border-white/[0.08]" />
            <div className="pointer-events-none absolute bottom-[-180px] right-[22%] h-[300px] w-[300px] rounded-full bg-[#dfff83]/[0.07] blur-[70px]" />

            <div className="relative flex flex-col justify-between gap-7 lg:flex-row lg:items-center">
              <div className="max-w-[550px]">
                <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.08] px-3 py-1.5 text-[9px] font-semibold uppercase tracking-[0.16em] text-[#dfff83]">
                  <Sparkles size={12} />
                  Votre briefing intelligent
                </div>
                <h2 className="text-[23px] font-medium leading-tight tracking-[-0.04em] sm:text-[27px]">
                  {analysis
                    ? "Votre boîte a été décryptée."
                    : connectedEmail
                      ? "Prêt à faire le tri ?"
                      : "L’essentiel est déjà dans vos e-mails."}
                </h2>
                <p className="mt-2 max-w-[480px] text-[11px] leading-5 text-white/60">
                  {analysis
                    ? `Analyse de ${analysis.totalEmails} e-mails terminée. Relancez-la quand vous voulez pour actualiser vos indicateurs.`
                    : connectedEmail
                      ? "L’IA repère les urgences, les réponses attendues et les thèmes qui occupent votre boîte."
                      : "Connectez Gmail en lecture seule, puis laissez l’IA révéler les urgences, les réponses attendues et les tendances."}
                </p>
              </div>

              <div className="relative w-full max-w-[390px] lg:shrink-0">
                {connectedEmail ? (
                  <>
                    <label className="mb-3 flex cursor-pointer items-start gap-3 rounded-xl border border-white/10 bg-white/[0.07] p-3.5">
                      <input
                        checked={consent}
                        className="mt-0.5 h-4 w-4 shrink-0 accent-[#dfff83]"
                        onChange={(event) => setConsent(event.target.checked)}
                        type="checkbox"
                      />
                      <span className="text-[10px] leading-[1.65] text-white/75">
                        J’autorise l’envoi à {aiProvider === "gemini" ? "Gemini (Google)" : "Grok (xAI)"} du texte des{" "}
                        <strong className="font-semibold text-white">40 derniers e-mails</strong>{" "}
                        de ma boîte de réception (30 jours max) pour cette analyse. Mailmind ne
                        conserve pas le contenu des messages.
                      </span>
                    </label>
                    <Button
                      className="h-11 w-full rounded-xl bg-[#dfff83] text-[11px] font-semibold text-[#193b2b] hover:bg-[#d2f66d]"
                      disabled={!consent || loading}
                      onClick={runAnalysis}
                    >
                      {loading ? (
                        <>
                          <RefreshCw className="mr-2 animate-spin" size={14} />
                          Analyse en cours…
                        </>
                      ) : (
                        <>
                          <Sparkles className="mr-2" size={14} />
                          {analysis ? "Actualiser mon analyse" : "Analyser ma boîte"}
                          <ArrowRight className="ml-auto" size={15} />
                        </>
                      )}
                    </Button>
                  </>
                ) : (
                  <button
                    className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#dfff83] px-5 text-[11px] font-semibold text-[#193b2b] transition hover:bg-[#d2f66d] disabled:cursor-not-allowed disabled:opacity-70"
                    disabled={!googleScriptReady || !googleClientId}
                    onClick={connectGmail}
                    type="button"
                  >
                    <Mail size={15} />
                    {!googleClientId
                      ? "Connexion Google à configurer"
                      : googleScriptReady
                        ? "Connecter mon compte Gmail"
                        : "Chargement de Google…"}
                    <ArrowRight className="ml-auto" size={15} />
                  </button>
                )}
                <p className="mt-2.5 flex items-center justify-center gap-1.5 text-[9px] text-white/45">
                  <ShieldCheck size={11} />
                  Lecture seule · Aucun e-mail envoyé ou modifié
                </p>
              </div>
            </div>
          </section>

          {(error || notice) && (
            <div
              role={error ? "alert" : "status"}
              className={`mt-4 flex items-center justify-between rounded-xl border px-4 py-3 text-[11px] ${
                error
                  ? "border-[#f1d7d2] bg-[#fff5f2] text-[#9d4c40]"
                  : "border-[#dce9ce] bg-[#f2f8e9] text-[#5b773c]"
              }`}
            >
              <span>{error || notice}</span>
              <button
                aria-label="Fermer"
                className="ml-3 text-current opacity-60 hover:opacity-100"
                onClick={() => {
                  setError("");
                  setNotice("");
                }}
              >
                ×
              </button>
            </div>
          )}

          <section className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <MetricCard
              label="E-mails analysés"
              value={totalEmails === null ? "—" : totalEmails.toString()}
              caption={analysis ? "30 derniers jours · boîte de réception" : "Connectez Gmail pour commencer"}
              icon={Mail}
              accent="mint"
              trend={analysis ? "Dernière analyse" : undefined}
            />
            <MetricCard
              label="Priorité élevée"
              value={analysis ? analysis.urgentCount.toString() : "—"}
              caption={analysis ? "À traiter en premier" : "Les urgences, repérées par l’IA"}
              icon={Zap}
              accent="amber"
              trend={analysis && analysis.urgentCount > 0 ? "À voir" : undefined}
            />
            <MetricCard
              label="Réponse attendue"
              value={analysis ? analysis.needsReplyCount.toString() : "—"}
              caption={analysis ? "Messages en attente de vous" : "Ne laissez rien en suspens"}
              icon={MessageCircle}
              accent="blue"
              trend={analysis && analysis.needsReplyCount > 0 ? "À répondre" : undefined}
            />
            <MetricCard
              label="Ton positif"
              value={
                analysis && sentimentTotal > 0
                  ? `${Math.round((analysis.sentiment.positive / sentimentTotal) * 100)}%`
                  : "—"
              }
              caption={analysis ? "Sur les e-mails analysés" : "Le sentiment général de vos échanges"}
              icon={Activity}
              accent="violet"
              trend={analysis ? "Sentiment" : undefined}
            />
          </section>

          <section id="trends" className="mt-6 grid gap-4 xl:grid-cols-[1.48fr_1fr]">
            <div className="soft-shadow rounded-[20px] border border-[#e9ece6] bg-white p-5 sm:p-6">
              <div className="flex items-start justify-between">
                <div>
                  <div className="flex items-center gap-2">
                    <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#f0f5e8] text-[#567c3a]">
                      <BarChart3 size={15} />
                    </div>
                    <h3 className="text-[13px] font-semibold tracking-[-0.02em]">Volume des e-mails</h3>
                  </div>
                  <p className="mt-2 text-[10px] text-[#89938a]">Activité des 7 derniers jours</p>
                </div>
                <button className="rounded-lg p-1.5 text-[#9aa39b] hover:bg-[#f5f6f2]">
                  <MoreHorizontal size={17} />
                </button>
              </div>

              {analysis ? (
                <div className="mt-7">
                  <div className="mb-5 flex items-end gap-2">
                    <span className="text-[31px] font-semibold tracking-[-0.06em]">
                      {analysis.weeklyTrend.reduce((sum, day) => sum + day.count, 0)}
                    </span>
                    <span className="mb-1.5 text-[10px] text-[#89938a]">e-mails reçus cette semaine</span>
                  </div>
                  <div className="chart-grid relative flex h-[145px] items-end justify-between gap-2 border-b border-[#e8ece5] px-1">
                    {analysis.weeklyTrend.map((day, index) => {
                      const height = Math.max(5, (day.count / maxTrend) * 100);
                      return (
                        <div key={`${day.label}-${index}`} className="group flex h-full flex-1 flex-col items-center justify-end">
                          <div className="relative flex h-full w-full items-end justify-center">
                            <span className="absolute -top-5 hidden rounded bg-[#193b2b] px-1.5 py-0.5 text-[9px] text-white group-hover:block">
                              {day.count}
                            </span>
                            <div
                              className={`w-full max-w-[32px] rounded-t-[7px] transition-all ${
                                index === analysis.weeklyTrend.length - 1
                                  ? "bg-[#97c94f]"
                                  : "bg-[#dce8ce] group-hover:bg-[#c1dba0]"
                              }`}
                              style={{ height: `${height}%` }}
                            />
                          </div>
                          <span className="mt-2.5 text-[9px] capitalize text-[#929c93]">{day.label}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <EmptyChart icon={BarChart3} text="Votre activité sur 7 jours apparaîtra ici." />
              )}
            </div>

            <div className="soft-shadow rounded-[20px] border border-[#e9ece6] bg-white p-5 sm:p-6">
              <div className="flex items-center gap-2">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#eef4e9] text-[#66814d]">
                  <Activity size={15} />
                </div>
                <h3 className="text-[13px] font-semibold tracking-[-0.02em]">Ambiance générale</h3>
              </div>
              <p className="mt-2 text-[10px] text-[#89938a]">Sentiment détecté dans vos échanges</p>

              {analysis ? (
                <div className="mt-6 flex items-center gap-6">
                  <div className="relative h-[120px] w-[120px] shrink-0 rounded-full" style={sentimentStyle}>
                    <div className="absolute inset-[13px] flex flex-col items-center justify-center rounded-full bg-white">
                      <span className="text-[23px] font-semibold tracking-[-0.05em]">
                        {sentimentTotal
                          ? `${Math.round((analysis.sentiment.positive / sentimentTotal) * 100)}%`
                          : "0%"}
                      </span>
                      <span className="mt-0.5 text-[8px] text-[#89938a]">positif</span>
                    </div>
                  </div>
                  <div className="space-y-3">
                    <SentimentRow label="Positif" value={analysis.sentiment.positive} color="bg-[#bce76d]" />
                    <SentimentRow label="Neutre" value={analysis.sentiment.neutral} color="bg-[#d9e2d4]" />
                    <SentimentRow label="Négatif" value={analysis.sentiment.negative} color="bg-[#e89682]" />
                  </div>
                </div>
              ) : (
                <EmptyChart icon={Activity} text="Le ton de vos conversations sera synthétisé ici." compact />
              )}
            </div>
          </section>

          <section className="mt-4 grid gap-4 xl:grid-cols-[1fr_1fr]">
            <div className="soft-shadow rounded-[20px] border border-[#e9ece6] bg-white p-5 sm:p-6">
              <div className="flex items-center justify-between">
                <div>
                  <div className="flex items-center gap-2">
                    <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#f5f0e6] text-[#ac8650]">
                      <Tag size={15} />
                    </div>
                    <h3 className="text-[13px] font-semibold tracking-[-0.02em]">Ce qui remplit votre boîte</h3>
                  </div>
                  <p className="mt-2 text-[10px] text-[#89938a]">Répartition par catégorie</p>
                </div>
                {analysis && <span className="text-[10px] text-[#929c93]">{analysis.totalEmails} e-mails</span>}
              </div>

              {analysis ? (
                <div className="mt-6 space-y-4">
                  {categories.map((category, index) => {
                    const colors = ["bg-[#8eb956]", "bg-[#d9b677]", "bg-[#91b9c3]", "bg-[#ca9f9b]", "bg-[#b7b9d1]"];
                    const width = (category.count / maxCategory) * 100;
                    return (
                      <div key={category.name}>
                        <div className="mb-1.5 flex justify-between text-[10px]">
                          <span className="text-[#56635a]">{category.name}</span>
                          <span className="font-medium tabular-nums text-[#79847b]">{category.count}</span>
                        </div>
                        <div className="h-[6px] overflow-hidden rounded-full bg-[#f0f2ed]">
                          <div
                            className={`h-full rounded-full ${colors[index]}`}
                            style={{ width: `${width}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <EmptyChart icon={Tag} text="Vos thèmes les plus fréquents seront classés ici." compact />
              )}
            </div>

            <div id="priorities" className="soft-shadow rounded-[20px] border border-[#e9ece6] bg-white p-5 sm:p-6">
              <div className="flex items-center justify-between">
                <div>
                  <div className="flex items-center gap-2">
                    <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#fff3e7] text-[#b77d42]">
                      <Zap size={15} />
                    </div>
                    <h3 className="text-[13px] font-semibold tracking-[-0.02em]">À ne pas manquer</h3>
                  </div>
                  <p className="mt-2 text-[10px] text-[#89938a]">Les messages qui méritent votre attention</p>
                </div>
                {analysis && analysis.priorityEmails.length > 0 && (
                  <span className="rounded-full bg-[#fff4e8] px-2.5 py-1 text-[9px] font-medium text-[#a36f39]">
                    {analysis.priorityEmails.length} prioritaires
                  </span>
                )}
              </div>

              {analysis ? (
                analysis.priorityEmails.length > 0 ? (
                  <div className="mt-4 divide-y divide-[#f0f2ed]">
                    {analysis.priorityEmails.map((email) => (
                      <article key={email.id} className="flex gap-3 py-3 first:pt-1">
                        <div className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${
                          email.urgency === "Élevée" ? "bg-[#fff0ed] text-[#c96555]" : "bg-[#f1f5ea] text-[#75924f]"
                        }`}>
                          {email.urgency === "Élevée" ? <Zap size={14} /> : <Mail size={13} />}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-start justify-between gap-3">
                            <p className="truncate text-[10px] font-semibold text-[#344139]">{email.subject}</p>
                            <span className="shrink-0 text-[9px] text-[#9aa39b]">{shortDate(email.receivedAt)}</span>
                          </div>
                          <p className="mt-1 truncate text-[9px] text-[#8b958c]">{email.from}</p>
                          <p className="mt-1.5 line-clamp-2 text-[9px] leading-4 text-[#68756b]">{email.summary}</p>
                          <div className="mt-2 flex gap-1.5">
                            {email.urgency === "Élevée" && (
                              <span className="rounded-full bg-[#fff0ed] px-2 py-0.5 text-[8px] font-medium text-[#b95749]">Urgent</span>
                            )}
                            {email.needsReply && (
                              <span className="rounded-full bg-[#f1f5ea] px-2 py-0.5 text-[8px] font-medium text-[#698446]">Réponse attendue</span>
                            )}
                          </div>
                        </div>
                      </article>
                    ))}
                  </div>
                ) : (
                  <div className="flex min-h-[180px] flex-col items-center justify-center text-center">
                    <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#f0f6e8] text-[#7da14e]">
                      <Check size={17} />
                    </div>
                    <p className="mt-3 text-[11px] font-medium text-[#58665a]">Tout est sous contrôle.</p>
                    <p className="mt-1 text-[9px] text-[#929c93]">Aucun message urgent ou en attente de réponse.</p>
                  </div>
                )
              ) : (
                <EmptyChart icon={Inbox} text="Les messages urgents apparaîtront ici après l’analyse." compact />
              )}
            </div>
          </section>

          {analysis && analysis.insights.length > 0 && (
            <section className="mt-4 rounded-[18px] border border-[#e2ead7] bg-[#f0f6e8] p-5">
              <div className="flex items-center gap-2 text-[#52713b]">
                <Sparkles size={14} />
                <h3 className="text-[11px] font-semibold">À retenir</h3>
              </div>
              <div className="mt-3 grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
                {analysis.insights.map((insight) => (
                  <p key={insight} className="rounded-xl border border-[#e3ecd8] bg-white/70 px-3 py-2.5 text-[10px] leading-5 text-[#586b4b]">
                    {insight}
                  </p>
                ))}
              </div>
            </section>
          )}

          <footer className="mt-8 flex flex-col items-center justify-between gap-3 border-t border-[#e6eae3] pt-5 text-[9px] text-[#9aa39b] sm:flex-row">
            <p>Mailmind · Les indicateurs ne remplacent pas votre jugement.</p>
            <div className="flex items-center gap-4">
              {connectedEmail && <span className="max-w-[200px] truncate">{connectedEmail}</span>}
              <span className="flex items-center gap-1.5"><ShieldCheck size={11} /> Gmail en lecture seule</span>
              <span className="flex items-center gap-1.5"><Zap size={11} /> {aiProvider === "gemini" ? "Gemini AI" : "Grok AI"}</span>
            </div>
          </footer>
        </main>
      </div>
    </div>
    </>
  );
}

function MetricCard({
  label,
  value,
  caption,
  icon: Icon,
  accent,
  trend,
}: {
  label: string;
  value: string;
  caption: string;
  icon: typeof Mail;
  accent: "mint" | "amber" | "blue" | "violet";
  trend?: string;
}) {
  const accentClasses = {
    mint: "bg-[#eef5e5] text-[#6b9148]",
    amber: "bg-[#fff3e5] text-[#b58449]",
    blue: "bg-[#edf4f5] text-[#638e96]",
    violet: "bg-[#f1eff7] text-[#887eaa]",
  };

  return (
    <div className="soft-shadow rounded-[18px] border border-[#e9ece6] bg-white p-4.5 sm:p-5">
      <div className="flex items-center justify-between">
        <span className="text-[10px] font-medium text-[#7e8980]">{label}</span>
        <span className={`flex h-8 w-8 items-center justify-center rounded-[10px] ${accentClasses[accent]}`}>
          <Icon size={15} />
        </span>
      </div>
      <div className="mt-3 flex items-end justify-between">
        <span className="text-[28px] font-semibold leading-none tracking-[-0.06em] tabular-nums text-[#1c2a20]">
          {value}
        </span>
        {trend && (
          <span className="mb-0.5 flex items-center gap-1 rounded-full bg-[#f4f6f1] px-2 py-1 text-[8px] font-medium text-[#7b887c]">
            {trend}
          </span>
        )}
      </div>
      <p className="mt-2.5 truncate text-[9px] text-[#9aa39b]">{caption}</p>
    </div>
  );
}

function EmptyChart({
  icon: Icon,
  text,
  compact = false,
}: {
  icon: typeof Mail;
  text: string;
  compact?: boolean;
}) {
  return (
    <div className={`flex flex-col items-center justify-center text-center ${compact ? "min-h-[170px]" : "min-h-[195px]"}`}>
      <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#f3f5f0] text-[#99a397]">
        <Icon size={16} />
      </div>
      <p className="mt-3 max-w-[230px] text-[10px] leading-5 text-[#929c93]">{text}</p>
    </div>
  );
}

function SentimentRow({
  label,
  value,
  color,
}: {
  label: string;
  value: number;
  color: string;
}) {
  return (
    <div className="flex min-w-[100px] items-center gap-2">
      <span className={`h-2 w-2 rounded-full ${color}`} />
      <span className="flex-1 text-[9px] text-[#728075]">{label}</span>
      <span className="text-[10px] font-medium tabular-nums text-[#48564b]">{value}</span>
    </div>
  );
}
