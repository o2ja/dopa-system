"use client";

import { useState } from "react";

const input = "mt-1.5 w-full rounded-card border border-line bg-paper px-3.5 py-3 text-base text-ink";

export function LoginForm() {
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    // Read at submit time so the page itself stays static (no searchParams during prerender).
    const next = new URLSearchParams(location.search).get("next") ?? "";
    setPending(true);
    setError("");
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ username: f.get("username"), password: f.get("password"), remember: f.get("remember") === "on" }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        // the proxy bounces a role from pages it can't open, so `next` is safe to try
        location.href = /^\/(?![/\\])/.test(next) ? next : data.home;
        return;
      }
      setError(res.status === 401 ? "Incorrect username or password." : "Something went wrong. Try again.");
    } catch {
      setError("Network error. Try again.");
    }
    setPending(false);
  }

  return (
    <form onSubmit={onSubmit} className="mt-6 space-y-4">
      <label className="block text-sm font-medium text-ink">
        Username
        <input name="username" required autoFocus autoCapitalize="none" autoCorrect="off" spellCheck={false} autoComplete="username" className={input} />
      </label>
      <label className="block text-sm font-medium text-ink">
        Password
        <input name="password" type="password" required autoComplete="current-password" aria-invalid={error ? true : undefined} aria-describedby="login-error" className={input} />
      </label>
      <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm text-ink">
        <input type="checkbox" name="remember" defaultChecked className="size-5 accent-ink" />
        <span>
          Remember this device
          <span className="block text-xs text-muted">Stay signed in for 90 days. Use only on shop or personal devices.</span>
        </span>
      </label>
      <p id="login-error" role="alert" aria-live="polite" className="min-h-5 text-sm text-wine">
        {error}
      </p>
      <button
        type="submit"
        disabled={pending}
        className="w-full rounded-card bg-ink px-4 py-3 text-base font-semibold text-white transition-colors hover:bg-ink-2 disabled:opacity-60"
      >
        {pending ? "Signing in…" : "Sign in"}
      </button>
    </form>
  );
}
