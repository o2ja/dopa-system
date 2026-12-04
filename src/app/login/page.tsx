import type { Metadata } from "next";
import Image from "next/image";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Staff sign in", robots: { index: false } };

export default function LoginPage() {
  return (
    <main className="flex min-h-dvh items-center justify-center bg-paper px-4 py-10">
      <div className="w-full max-w-sm rounded-card border border-line bg-card p-6 shadow-soft sm:p-8">
        <Image src="/images/brand/logo-mark-dark.png" alt="Dopa" width={64} height={64} priority className="mb-5 size-16" />
        <h1 className="font-display text-3xl text-ink">Dopa staff</h1>
        <p className="mt-1 text-sm text-muted">Sign in to open the POS or the admin panel.</p>
        <LoginForm />
      </div>
    </main>
  );
}
