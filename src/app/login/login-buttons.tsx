"use client";

import { useState } from "react";
import { Mail } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/field";
import { useT } from "@/i18n/client";
import { Rich } from "@/i18n/rich";

export function LoginButtons({ next, appleEnabled }: { next?: string; appleEnabled: boolean }) {
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<"idle" | "loading" | "sent" | "error">("idle");
  const supabase = createClient();
  const { t } = useT();

  const redirectTo = () =>
    `${window.location.origin}/auth/callback?next=${encodeURIComponent(next ?? "/inicio")}`;

  const oauth = async (provider: "google" | "apple") => {
    setStatus("loading");
    const { error } = await supabase.auth.signInWithOAuth({ provider, options: { redirectTo: redirectTo() } });
    if (error) setStatus("error");
  };

  const magicLink = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email) return;
    setStatus("loading");
    const { error } = await supabase.auth.signInWithOtp({ email, options: { emailRedirectTo: redirectTo() } });
    setStatus(error ? "error" : "sent");
  };

  return (
    <div className="mt-6 space-y-3">
      <Button variant="outline" size="lg" className="w-full" onClick={() => oauth("google")} disabled={status === "loading"}>
        <GoogleIcon /> {t.login.google}
      </Button>
      {appleEnabled && (
        <Button size="lg" className="w-full bg-black text-white hover:bg-black/85 dark:bg-white dark:text-black" onClick={() => oauth("apple")} disabled={status === "loading"}>
          <AppleIcon /> {t.login.apple}
        </Button>
      )}

      <div className="flex items-center gap-3 py-2 text-xs text-muted">
        <span className="h-px flex-1 bg-border" /> {t.login.orEmail} <span className="h-px flex-1 bg-border" />
      </div>

      {status === "sent" ? (
        <p className="rounded-xl bg-surface-2 px-4 py-3 text-sm">
          <Rich text={t.login.linkSent(email)} />
        </p>
      ) : (
        <form onSubmit={magicLink} className="space-y-3">
          <Input type="email" required placeholder={t.locale === "en-US" ? "you@email.com" : "tu@correo.com"} value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
          <Button type="submit" variant="brand" size="lg" className="w-full" disabled={status === "loading"}>
            <Mail className="size-4" /> {t.login.sendLink}
          </Button>
        </form>
      )}
      {status === "error" && <p className="text-sm text-expense">{t.login.error}</p>}
    </div>
  );
}

function GoogleIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-5" aria-hidden>
      <path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.4h6.5a5.6 5.6 0 0 1-2.4 3.6v3h3.9c2.2-2.1 3.5-5.1 3.5-8.7z" />
      <path fill="#34A853" d="M12 24c3.2 0 6-1.1 7.9-2.9l-3.9-3a7.2 7.2 0 0 1-10.7-3.8H1.3v3.1A12 12 0 0 0 12 24z" />
      <path fill="#FBBC05" d="M5.3 14.3a7.2 7.2 0 0 1 0-4.6V6.6H1.3a12 12 0 0 0 0 10.8l4-3.1z" />
      <path fill="#EA4335" d="M12 4.8c1.8 0 3.3.6 4.6 1.8l3.4-3.4A12 12 0 0 0 1.3 6.6l4 3.1A7.2 7.2 0 0 1 12 4.8z" />
    </svg>
  );
}

function AppleIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-5" fill="currentColor" aria-hidden>
      <path d="M16.4 12.6c0-2.6 2.1-3.8 2.2-3.9a4.8 4.8 0 0 0-3.8-2c-1.6-.2-3.1.9-3.9.9-.8 0-2-.9-3.4-.9a5 5 0 0 0-4.2 2.6c-1.8 3.1-.5 7.7 1.3 10.2.8 1.2 1.8 2.6 3.1 2.5 1.2 0 1.7-.8 3.2-.8s1.9.8 3.2.8c1.3 0 2.2-1.2 3-2.4a10 10 0 0 0 1.4-2.8 4.3 4.3 0 0 1-2.1-4.2zM13.9 5c.7-.8 1.1-1.9 1-3-1 0-2.1.7-2.8 1.5-.6.7-1.2 1.8-1 2.9 1 .1 2.1-.6 2.8-1.4z" />
    </svg>
  );
}
