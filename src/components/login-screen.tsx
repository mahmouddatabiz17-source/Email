"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Eye, EyeOff, Fingerprint, Inbox, LockKeyhole, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";

export function LoginScreen({
  showDemoCredentials,
}: {
  showDemoCredentials: boolean;
}) {
  const router = useRouter();
  const [username, setUsername] = useState(showDemoCredentials ? "admin" : "");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setLoading(true);

    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });
      const result = await response.json();

      if (!response.ok) {
        setError(result.error ?? "Connexion impossible.");
        return;
      }

      router.refresh();
    } catch {
      setError("Impossible de joindre le serveur. Réessayez.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="grid-paper relative flex min-h-screen items-center justify-center overflow-hidden px-5 py-10 sm:px-8">
      <div className="pointer-events-none absolute -left-36 top-[-140px] h-[440px] w-[440px] rounded-full bg-[#dfff83]/35 blur-[100px]" />
      <div className="pointer-events-none absolute -bottom-48 right-[-80px] h-[500px] w-[500px] rounded-full bg-[#d7e9d8]/60 blur-[110px]" />

      <div className="animate-enter relative grid w-full max-w-[1040px] overflow-hidden rounded-[30px] border border-white/80 bg-white shadow-[0_35px_100px_rgba(27,45,33,.12)] lg:min-h-[640px] lg:grid-cols-[1.08fr_.92fr]">
        <section className="relative hidden overflow-hidden bg-[#193b2b] p-12 text-[#f5f8ee] lg:flex lg:flex-col lg:justify-between">
          <div className="absolute -right-32 top-20 h-[430px] w-[430px] rounded-full border border-white/10" />
          <div className="absolute -right-12 top-40 h-[300px] w-[300px] rounded-full border border-white/10" />
          <div className="absolute bottom-[-200px] left-[-90px] h-[460px] w-[460px] rounded-full bg-[#c4f075]/10 blur-[70px]" />

          <div className="relative flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#dfff83] text-[#193b2b]">
              <Inbox size={21} strokeWidth={2.5} />
            </div>
            <div>
              <p className="text-[15px] font-bold tracking-[0.13em]">MAILMIND</p>
              <p className="mt-0.5 text-[10px] tracking-[0.22em] text-white/50">INBOX INTELLIGENCE</p>
            </div>
          </div>

          <div className="relative max-w-[420px]">
            <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.06] px-3 py-1.5 text-[11px] text-white/75">
              <Sparkles size={13} className="text-[#dfff83]" />
              Votre copilote de boîte de réception
            </div>
            <h1 className="text-[46px] font-medium leading-[1.06] tracking-[-0.055em]">
              Moins de bruit.
              <br />
              <span className="text-[#dfff83]">Plus de clarté.</span>
            </h1>
            <p className="mt-6 max-w-[350px] text-[14px] leading-7 text-white/65">
              Les bons signaux, les vraies priorités et des indicateurs utiles —
              tout commence dans votre boîte mail.
            </p>

            <div className="mt-10 flex items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.07] p-4">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#dfff83]/15 text-[#dfff83]">
                <Fingerprint size={19} />
              </div>
              <div>
                <p className="text-[12px] font-medium">Vos données, sous votre contrôle</p>
                <p className="mt-1 text-[11px] text-white/50">
                  Accès Gmail en lecture seule. Analyse à la demande.
                </p>
              </div>
            </div>
          </div>

          <p className="relative text-[10px] tracking-[0.16em] text-white/35">
            UN ESPRIT PLUS CLAIR, UN E-MAIL À LA FOIS
          </p>
        </section>

        <section className="flex min-h-[600px] flex-col justify-center px-7 py-12 sm:px-12 lg:px-[58px]">
          <div className="mb-12 flex items-center gap-3 lg:hidden">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#193b2b] text-[#dfff83]">
              <Inbox size={19} />
            </div>
            <p className="text-sm font-bold tracking-[0.13em]">MAILMIND</p>
          </div>

          <div className="mb-9">
            <p className="mb-3 text-[11px] font-semibold uppercase tracking-[0.17em] text-[#758272]">
              Espace sécurisé
            </p>
            <h2 className="text-[32px] font-semibold tracking-[-0.045em] text-[#17231d]">
              Ravi de vous revoir.
            </h2>
            <p className="mt-2 text-[13px] leading-6 text-[#778078]">
              Connectez-vous pour retrouver les signaux importants.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5">
            <label className="block">
              <span className="mb-2 block text-[12px] font-medium text-[#3d4a41]">
                Identifiant
              </span>
              <span className="flex h-[50px] items-center gap-3 rounded-xl border border-[#e5e9e2] bg-[#fafbf9] px-4 transition focus-within:border-[#a9c876] focus-within:ring-4 focus-within:ring-[#e5f1ce]">
                <Fingerprint size={17} className="text-[#879188]" />
                <input
                  autoComplete="username"
                  className="h-full w-full bg-transparent text-[13px] outline-none placeholder:text-[#b2b9b2]"
                  onChange={(event) => setUsername(event.target.value)}
                  placeholder="Votre identifiant"
                  required
                  value={username}
                />
              </span>
            </label>

            <label className="block">
              <span className="mb-2 block text-[12px] font-medium text-[#3d4a41]">
                Mot de passe
              </span>
              <span className="flex h-[50px] items-center gap-3 rounded-xl border border-[#e5e9e2] bg-[#fafbf9] px-4 transition focus-within:border-[#a9c876] focus-within:ring-4 focus-within:ring-[#e5f1ce]">
                <LockKeyhole size={17} className="text-[#879188]" />
                <input
                  autoComplete="current-password"
                  className="h-full w-full bg-transparent text-[13px] outline-none placeholder:text-[#b2b9b2]"
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder="Votre mot de passe"
                  required
                  type={showPassword ? "text" : "password"}
                  value={password}
                />
                <button
                  aria-label={showPassword ? "Masquer le mot de passe" : "Afficher le mot de passe"}
                  className="text-[#929a93] transition hover:text-[#193b2b]"
                  onClick={() => setShowPassword(!showPassword)}
                  type="button"
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </span>
            </label>

            {error && (
              <p role="alert" className="rounded-xl bg-[#fff0ee] px-4 py-3 text-[12px] text-[#a83f35]">
                {error}
              </p>
            )}

            <Button
              className="h-[50px] w-full rounded-xl bg-[#193b2b] text-[13px] font-semibold text-[#efff9e] shadow-[0_8px_18px_rgba(25,59,43,.16)] hover:bg-[#244b37]"
              disabled={loading}
              type="submit"
            >
              {loading ? "Connexion…" : "Accéder à mon espace"}
              {!loading && <ArrowRight size={16} className="ml-1" />}
            </Button>
          </form>

          {showDemoCredentials && (
            <p className="mt-5 rounded-xl border border-[#e9ede5] bg-[#f7f9f4] px-4 py-3 text-[11px] leading-5 text-[#6f7b70]">
              Démo locale : <span className="font-semibold text-[#344b38]">admin</span> /{" "}
              <span className="font-semibold text-[#344b38]">admin</span>
              <br />
              Changez ces valeurs avant tout déploiement.
            </p>
          )}

          <p className="mt-10 text-center text-[10px] leading-5 text-[#a0a8a0]">
            En vous connectant, vous confirmez être autorisé à accéder aux données de cette boîte.
          </p>
        </section>
      </div>
    </main>
  );
}
