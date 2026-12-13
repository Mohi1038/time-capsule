"use client";

import React, { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { EditorialShell } from "@/components/layout/editorial-shell";
import { PipMascot } from "@/components/mascot/pip-mascot";
import { BrandLogo } from "@/components/ui/brand-logo";
import { useAuth } from "@/components/providers/auth-provider";

function AuthFormContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextUrl = searchParams.get("next") || "/";
  const { refresh, enterDemo } = useAuth();

  const [mode, setMode] = useState<"login" | "register">("register");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [intro, setIntro] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const endpoint =
        mode === "register" ? "/api/auth/register" : "/api/auth/login";
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password, displayName, intro }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError((data.error ?? "could not continue.").toLowerCase());
        return;
      }
      await refresh();
      router.push(nextUrl);
    } catch {
      setError("connection error. please try again.");
    } finally {
      setBusy(false);
    }
  };

  const handleDemo = async () => {
    setError(null);
    setBusy(true);
    try {
      await enterDemo();
      router.push(nextUrl);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="max-w-[540px] mx-auto px-5 sm:px-8 py-14 sm:py-24 space-y-10 tc-lower">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <BrandLogo className="w-6 h-6" />
          <h1 className="font-serif text-4xl tracking-tight">
            {mode === "register" ? "make your space." : "welcome back."}
          </h1>
        </div>
        <PipMascot state="greeting" showWhisper={false} />
      </div>

      <div className="flex items-center gap-6 hairline-b pb-3 text-sm">
        <button
          type="button"
          onClick={() => {
            setMode("register");
            setError(null);
          }}
          className={`pb-1 cursor-pointer transition-colors ${
            mode === "register"
              ? "text-[var(--tc-ink)] border-b border-[var(--tc-ink)]"
              : "text-[var(--tc-muted)] hover:text-[var(--tc-ink)]"
          }`}
        >
          create account
        </button>
        <button
          type="button"
          onClick={() => {
            setMode("login");
            setError(null);
          }}
          className={`pb-1 cursor-pointer transition-colors ${
            mode === "login"
              ? "text-[var(--tc-ink)] border-b border-[var(--tc-ink)]"
              : "text-[var(--tc-muted)] hover:text-[var(--tc-ink)]"
          }`}
        >
          sign in
        </button>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {mode === "register" && (
          <>
            <label className="block space-y-1">
              <span className="text-xs text-[var(--tc-muted)]">your name</span>
              <input
                type="text"
                required
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="elena"
                className="w-full bg-transparent py-2 hairline-b text-base focus:outline-none focus:border-[var(--tc-ink)]"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs text-[var(--tc-muted)]">
                one line about right now (optional)
              </span>
              <input
                type="text"
                value={intro}
                onChange={(e) => setIntro(e.target.value)}
                placeholder="saving photos, voicemails, and late-night letters"
                className="w-full bg-transparent py-2 hairline-b text-sm focus:outline-none focus:border-[var(--tc-ink)]"
              />
            </label>
          </>
        )}

        <label className="block space-y-1">
          <span className="text-xs text-[var(--tc-muted)]">email</span>
          <input
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            className="w-full bg-transparent py-2 hairline-b text-base focus:outline-none focus:border-[var(--tc-ink)]"
          />
        </label>

        <label className="block space-y-1">
          <span className="text-xs text-[var(--tc-muted)]">password</span>
          <input
            type="password"
            required
            minLength={mode === "register" ? 8 : 6}
            autoComplete={
              mode === "register" ? "new-password" : "current-password"
            }
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder={
              mode === "register"
                ? "at least 8 characters"
                : "your password"
            }
            className="w-full bg-transparent py-2 hairline-b text-base focus:outline-none focus:border-[var(--tc-ink)]"
          />
        </label>

        {error && (
          <p role="alert" className="text-sm text-[#d9776c]">
            {error}
          </p>
        )}

        <div className="pt-2 flex flex-wrap items-center gap-4">
          <button
            type="submit"
            disabled={busy}
            className="px-6 py-2.5 text-sm rounded-full bg-[var(--tc-seal)] text-[var(--tc-seal-ink)] hover:opacity-90 disabled:opacity-50 cursor-pointer"
          >
            {busy
              ? "one moment..."
              : mode === "register"
              ? "start writing"
              : "sign in"}
          </button>

          <button
            type="button"
            disabled={busy}
            onClick={handleDemo}
            className="text-sm text-[var(--tc-muted)] hover:text-[var(--tc-ink)] underline underline-offset-4 cursor-pointer"
          >
            explore a sample first
          </button>
        </div>
      </form>
    </div>
  );
}

export default function AuthPage() {
  return (
    <EditorialShell>
      <Suspense fallback={<div className="p-12 text-sm text-[var(--tc-muted)] tc-lower">loading...</div>}>
        <AuthFormContent />
      </Suspense>
    </EditorialShell>
  );
}
