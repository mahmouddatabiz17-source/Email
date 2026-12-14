"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { ArrowLeft, Check, LockKeyhole, Save, Settings } from "lucide-react";
import { Button } from "@/components/ui/button";

type SettingsFormProps = {
  username: string;
  storageReady: boolean;
  googleClientIdConfigured: boolean;
  aiProvider: "gemini" | "xai";
  geminiApiKeyConfigured: boolean;
  geminiModel: string;
  xaiApiKeyConfigured: boolean;
  xaiModel: string;
};

export function SettingsForm({
  username,
  storageReady,
  googleClientIdConfigured: initialGoogleConfigured,
  aiProvider: initialProvider,
  geminiApiKeyConfigured: initialGeminiConfigured,
  geminiModel: initialGeminiModel,
  xaiApiKeyConfigured: initialXaiConfigured,
  xaiModel: initialModel,
}: SettingsFormProps) {
  const [googleClientId, setGoogleClientId] = useState("");
  const [aiProvider, setAiProvider] = useState<"gemini" | "xai">(initialProvider);
  const [geminiApiKey, setGeminiApiKey] = useState("");
  const [geminiModel, setGeminiModel] = useState(initialGeminiModel);
  const [xaiApiKey, setXaiApiKey] = useState("");
  const [xaiModel, setXaiModel] = useState(initialModel);
  const [googleConfigured, setGoogleConfigured] = useState(initialGoogleConfigured);
  const [geminiConfigured, setGeminiConfigured] = useState(initialGeminiConfigured);
  const [xaiConfigured, setXaiConfigured] = useState(initialXaiConfigured);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [saving, setSaving] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setNotice("");
    setSaving(true);

    try {
      const response = await fetch("/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          googleClientId,
          aiProvider,
          geminiApiKey,
          geminiModel,
          xaiApiKey,
          xaiModel,
        }),
      });
      const result = await response.json();

      if (!response.ok) {
        setError(result.error ?? "L’enregistrement a échoué.");
        return;
      }

      setGoogleConfigured(result.googleClientIdConfigured);
      setAiProvider(result.aiProvider);
      setGeminiConfigured(result.geminiApiKeyConfigured);
      setGeminiModel(result.geminiModel);
      setXaiConfigured(result.xaiApiKeyConfigured);
      setXaiModel(result.xaiModel);
      setGoogleClientId("");
      setXaiApiKey("");
      setNotice("Paramètres enregistrés et chiffrés.");
    } catch {
      setError("Impossible de joindre le serveur. Réessayez.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="grid-paper min-h-screen px-5 py-10 sm:px-8">
      <div className="mx-auto max-w-3xl">
        <Link
          href="/"
          className="inline-flex items-center gap-2 text-sm text-[#66756a] transition hover:text-[#193b2b]"
        >
          <ArrowLeft size={16} />
          Retour au tableau de bord
        </Link>

        <section className="mt-7 overflow-hidden rounded-[26px] border border-white/80 bg-white shadow-[0_25px_70px_rgba(27,45,33,.1)]">
          <header className="bg-[#193b2b] px-7 py-8 text-white sm:px-10">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#dfff83] text-[#193b2b]">
                <Settings size={20} />
              </div>
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-white/55">
                  Administrateur · {username}
                </p>
                <h1 className="mt-1 text-2xl font-semibold tracking-tight">
                  Paramètres des services
                </h1>
              </div>
            </div>
            <p className="mt-5 max-w-xl text-sm leading-6 text-white/70">
              Configurez Gmail et le fournisseur IA utilisé pour l’analyse.
              Les secrets ne sont jamais renvoyés au navigateur après leur sauvegarde.
            </p>
          </header>

          <div className="space-y-6 p-6 sm:p-10">
            {!storageReady && (
              <div
                role="alert"
                className="rounded-2xl border border-[#f1dfb8] bg-[#fff9eb] p-4 text-sm leading-6 text-[#765b2e]"
              >
                Pour activer le stockage chiffré, ajoutez{" "}
                <code>DATABASE_URL</code> (Neon/Postgres) et{" "}
                <code>APP_CONFIG_ENCRYPTION_KEY</code> dans Vercel, puis
                redéployez. Générez la clé avec{" "}
                <code>openssl rand -base64 32</code>.
              </div>
            )}

            {storageReady && (!googleConfigured || (aiProvider === "gemini" ? !geminiConfigured : !xaiConfigured)) && (
              <div className="rounded-2xl border border-[#dce8cb] bg-[#f5f9ef] p-4 text-sm leading-6 text-[#526b42]">
                Pour démarrer, configurez le Client ID Google et la clé API du
                fournisseur IA sélectionné ci-dessous.
                Ces valeurs sont chiffrées et sauvegardées sans redéploiement.
              </div>
            )}

            <div className="rounded-2xl border border-[#e7ece4] bg-[#f7f9f5] p-4">
              <div className="flex items-center gap-2 text-[#35553c]">
                <LockKeyhole size={16} />
                <h2 className="text-sm font-semibold">Variables d’amorçage Vercel</h2>
              </div>
              <p className="mt-2 text-xs leading-5 text-[#6f7d71]">
                <code>ADMIN_USERNAME</code>, <code>ADMIN_PASSWORD</code> et{" "}
                <code>SESSION_SECRET</code> restent configurées dans Vercel.
                Elles protègent l’accès administrateur et les sessions; leur
                modification nécessite un redéploiement.
              </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-6">
              <label className="block">
                <span className="flex items-center justify-between gap-3">
                  <span className="text-sm font-medium text-[#2b3a30]">
                    Google OAuth Client ID
                  </span>
                  <Status configured={googleConfigured} />
                </span>
                <input
                  autoComplete="off"
                  className="mt-2 h-12 w-full rounded-xl border border-[#dfe5dc] bg-[#fbfcfa] px-4 text-sm outline-none transition focus:border-[#9bbd6e] focus:ring-4 focus:ring-[#e8f1dc]"
                  onChange={(event) => setGoogleClientId(event.target.value)}
                  placeholder={
                    googleConfigured
                      ? "Déjà configuré — saisir une nouvelle valeur pour remplacer"
                      : "xxxx.apps.googleusercontent.com"
                  }
                  value={googleClientId}
                />
              </label>

              <label className="block">
                <span className="text-sm font-medium text-[#2b3a30]">
                  Fournisseur d’analyse
                </span>
                <select
                  className="mt-2 h-12 w-full rounded-xl border border-[#dfe5dc] bg-[#fbfcfa] px-4 text-sm outline-none transition focus:border-[#9bbd6e] focus:ring-4 focus:ring-[#e8f1dc]"
                  onChange={(event) =>
                    setAiProvider(event.target.value as "gemini" | "xai")
                  }
                  value={aiProvider}
                >
                  <option value="gemini">Google Gemini</option>
                  <option value="xai">xAI Grok</option>
                </select>
              </label>

              {aiProvider === "gemini" ? (
                <>
                  <label className="block">
                    <span className="flex items-center justify-between gap-3">
                      <span className="text-sm font-medium text-[#2b3a30]">
                        Clé API Gemini
                      </span>
                      <Status configured={geminiConfigured} />
                    </span>
                    <input
                      autoComplete="new-password"
                      className="mt-2 h-12 w-full rounded-xl border border-[#dfe5dc] bg-[#fbfcfa] px-4 text-sm outline-none transition focus:border-[#9bbd6e] focus:ring-4 focus:ring-[#e8f1dc]"
                      onChange={(event) => setGeminiApiKey(event.target.value)}
                      placeholder={
                        geminiConfigured
                          ? "Déjà configurée — saisir une nouvelle valeur pour remplacer"
                          : "Collez votre clé API Google Gemini"
                      }
                      type="password"
                      value={geminiApiKey}
                    />
                  </label>

                  <label className="block">
                    <span className="text-sm font-medium text-[#2b3a30]">
                      Modèle Gemini
                    </span>
                    <input
                      autoComplete="off"
                      className="mt-2 h-12 w-full rounded-xl border border-[#dfe5dc] bg-[#fbfcfa] px-4 text-sm outline-none transition focus:border-[#9bbd6e] focus:ring-4 focus:ring-[#e8f1dc]"
                      onChange={(event) => setGeminiModel(event.target.value)}
                      required
                      value={geminiModel}
                    />
                  </label>
                </>
              ) : (
                <>
                  <label className="block">
                    <span className="flex items-center justify-between gap-3">
                      <span className="text-sm font-medium text-[#2b3a30]">
                        Clé API xAI
                      </span>
                      <Status configured={xaiConfigured} />
                    </span>
                    <input
                      autoComplete="new-password"
                      className="mt-2 h-12 w-full rounded-xl border border-[#dfe5dc] bg-[#fbfcfa] px-4 text-sm outline-none transition focus:border-[#9bbd6e] focus:ring-4 focus:ring-[#e8f1dc]"
                      onChange={(event) => setXaiApiKey(event.target.value)}
                      placeholder={
                        xaiConfigured
                          ? "Déjà configurée — saisir une nouvelle valeur pour remplacer"
                          : "Collez votre clé API xAI"
                      }
                      type="password"
                      value={xaiApiKey}
                    />
                  </label>

                  <label className="block">
                    <span className="text-sm font-medium text-[#2b3a30]">
                      Modèle xAI
                    </span>
                    <input
                      autoComplete="off"
                      className="mt-2 h-12 w-full rounded-xl border border-[#dfe5dc] bg-[#fbfcfa] px-4 text-sm outline-none transition focus:border-[#9bbd6e] focus:ring-4 focus:ring-[#e8f1dc]"
                      onChange={(event) => setXaiModel(event.target.value)}
                      required
                      value={xaiModel}
                    />
                  </label>
                </>
              )}

              {error && (
                <p
                  role="alert"
                  className="rounded-xl bg-[#fff0ee] px-4 py-3 text-sm text-[#a83f35]"
                >
                  {error}
                </p>
              )}
              {notice && (
                <p
                  role="status"
                  className="rounded-xl bg-[#f0f7e9] px-4 py-3 text-sm text-[#466437]"
                >
                  {notice}
                </p>
              )}

              <Button
                className="h-12 w-full rounded-xl bg-[#193b2b] font-semibold text-[#efff9e] hover:bg-[#244b37]"
                disabled={!storageReady || saving}
                type="submit"
              >
                {saving ? "Enregistrement…" : "Enregistrer les paramètres"}
                {!saving && <Save size={16} className="ml-2" />}
              </Button>
              <p className="text-center text-xs leading-5 text-[#8a948b]">
                Les champs secrets laissés vides conservent leur valeur actuelle.
                Les identifiants sont chiffrés avec AES-256-GCM avant l’enregistrement.
              </p>
            </form>
          </div>
        </section>
      </div>
    </main>
  );
}

function Status({ configured }: { configured: boolean }) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-medium ${
        configured
          ? "bg-[#eff7e6] text-[#547238]"
          : "bg-[#f1f2ef] text-[#818a80]"
      }`}
    >
      {configured && <Check size={12} />}
      {configured ? "Configuré" : "Manquant"}
    </span>
  );
}
