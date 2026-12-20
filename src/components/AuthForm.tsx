"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { api } from "@/lib/client-api";

function Brand() {
  return (
    <div className="flex items-center gap-3">
      <div className="flex h-10 w-10 items-center justify-center rounded-[12px] bg-[#71e5aa] text-[#071019]">
        <svg viewBox="0 0 24 24" className="h-6 w-6" fill="currentColor" aria-hidden="true">
          <rect x="4" y="11" width="3.5" height="8" rx="1.2" />
          <rect x="10.25" y="5" width="3.5" height="14" rx="1.2" />
          <rect x="16.5" y="8" width="3.5" height="11" rx="1.2" />
        </svg>
      </div>
      <div className="flex items-baseline">
        <span className="text-lg font-bold text-white">CodeAlpha</span>
        <span className="ml-2 text-sm font-medium text-slate-500">Projects</span>
      </div>
    </div>
  );
}

function EyeIcon({ open }: { open: boolean }) {
  return open ? (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
      <path d="M3 3l18 18M10.6 10.7a2 2 0 002.7 2.7M9.9 5.2A10.8 10.8 0 0112 5c5.5 0 9 7 9 7a15.8 15.8 0 01-3.1 4.1M6.2 6.2C4.1 7.7 3 12 3 12s3.5 7 9 7a9 9 0 003-.5" />
    </svg>
  ) : (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
      <path d="M2.5 12s3.5-7 9.5-7 9.5 7 9.5 7-3.5 7-9.5 7-9.5-7-9.5-7z" />
      <circle cx="12" cy="12" r="2.8" />
    </svg>
  );
}

function LockIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <rect x="5" y="10" width="14" height="11" rx="2" />
      <path d="M8 10V7a4 4 0 018 0v3" />
    </svg>
  );
}

function LoginAuthForm() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [selectedDemo, setSelectedDemo] = useState<"alice" | "bob" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const demoEnabled = process.env.NODE_ENV !== "production" || process.env.NEXT_PUBLIC_ENABLE_DEMO === "true";

  function fillDemo(person: "alice" | "bob") {
    setEmail(`${person}@demo.dev`);
    setPassword("demo-password-1");
    setSelectedDemo(person);
    setError(null);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    if (!email.trim()) return setError("Enter your email address.");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return setError("Enter a valid email address.");
    if (!password) return setError("Enter your password.");
    setBusy(true);
    try {
      await api("/api/auth/login", { method: "POST", body: JSON.stringify({ email, password }) });
      router.push("/projects");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
      setBusy(false);
    }
  }

  return (
    <main className="min-h-screen overflow-y-auto bg-[#06090e] px-5 py-10 text-slate-200 sm:px-8">
      <div className="mx-auto w-full max-w-[448px]">
        <Brand />

        <section className="mt-12">
          <p className="text-sm font-semibold text-[#71e5aa]">Welcome back</p>
          <h1 className="mt-3 text-[30px] font-bold leading-tight tracking-tight text-white">Sign in to your projects</h1>
          <p className="mt-2 text-[15px] text-slate-500">Pick up exactly where your team left off.</p>
        </section>

        <form onSubmit={submit} className="mt-10" noValidate>
          <div>
            <label htmlFor="email" className="block text-sm font-medium text-slate-300">Email address</label>
            <input id="email" name="email" type="email" value={email} onChange={(event) => { setEmail(event.target.value); setSelectedDemo(null); setError(null); }} autoComplete="email" placeholder="you@example.com" className="mt-2 h-12 w-full rounded-xl border border-[#202735] bg-[#0d121a] px-4 text-sm text-slate-100 placeholder:text-slate-500 outline-none transition focus:border-[#71e5aa]/70 focus:ring-1 focus:ring-[#71e5aa]/50" />
          </div>

          <div className="mt-6">
            <div className="flex items-center justify-between">
              <label htmlFor="password" className="text-sm font-medium text-slate-300">Password</label>
              <span className="text-xs text-slate-500">8+ characters</span>
            </div>
            <div className="relative mt-2">
              <input id="password" name="password" type={showPassword ? "text" : "password"} value={password} onChange={(event) => { setPassword(event.target.value); setSelectedDemo(null); setError(null); }} autoComplete="current-password" placeholder="Enter your password" className="h-12 w-full rounded-xl border border-[#202735] bg-[#0d121a] px-4 pr-12 text-sm text-slate-100 placeholder:text-slate-500 outline-none transition focus:border-[#71e5aa]/70 focus:ring-1 focus:ring-[#71e5aa]/50" />
              <button type="button" onClick={() => setShowPassword((open) => !open)} className="absolute inset-y-0 right-0 flex w-12 items-center justify-center text-slate-500 hover:text-slate-300" aria-label={showPassword ? "Hide password" : "Show password"}>
                <EyeIcon open={showPassword} />
              </button>
            </div>
          </div>

          <button type="submit" disabled={busy} className="mt-6 flex h-12 w-full items-center rounded-xl bg-[#71e5aa] px-5 text-sm font-bold text-[#071019] transition hover:bg-[#84edb7] disabled:opacity-60">
            <LockIcon />
            <span className="ml-3">{busy ? "Signing in…" : "Sign in"}</span>
            <svg viewBox="0 0 24 24" className="ml-auto h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
          </button>
          <div className="h-6 pt-1 text-center text-sm text-rose-300" role="alert">{error}</div>
        </form>

        {demoEnabled && (
          <section className="mt-3">
            <div className="flex items-center gap-5">
              <div className="h-px flex-1 bg-[#1d2430]" />
              <span className="text-xs font-semibold tracking-[0.18em] text-slate-500">DEMO / LOCAL ONLY</span>
              <div className="h-px flex-1 bg-[#1d2430]" />
            </div>
            <div className="mt-6 rounded-xl border border-[#1d2430] bg-[#0b1017] px-5 pb-5 pt-5">
              <p className="text-sm text-slate-400">Quick-fill a demo account. Password: demo-password-1</p>
              <div className="mt-5 grid grid-cols-2 gap-3">
                {(["alice", "bob"] as const).map((person) => (
                  <button key={person} type="button" onClick={() => fillDemo(person)} className={`flex h-[58px] items-center rounded-lg border px-3 text-left transition ${selectedDemo === person ? "border-[#71e5aa] bg-[#71e5aa]/10" : "border-[#252c38] bg-[#111720] hover:border-slate-500"}`}>
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-[#202734] text-xs font-bold text-slate-200">{person === "alice" ? "AJ" : "BM"}</span>
                    <span className="ml-3 min-w-0">
                      <span className="block text-sm font-semibold text-slate-100">{person === "alice" ? "Alice" : "Bob"}</span>
                      <span className="block text-xs text-slate-500">Fill details</span>
                    </span>
                    {selectedDemo === person ? (
                      <svg viewBox="0 0 24 24" className="ml-auto h-4 w-4 text-[#71e5aa]" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true"><path d="M5 12l4 4L19 6" /></svg>
                    ) : (
                      <svg viewBox="0 0 24 24" className="ml-auto h-4 w-4 text-slate-600" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M9 6l6 6-6 6" /></svg>
                    )}
                  </button>
                ))}
              </div>
            </div>
          </section>
        )}

        <p className="mt-12 text-center text-sm text-slate-400">
          New to CodeAlpha? <Link href="/register" className="font-semibold text-[#71e5aa] hover:text-[#98f0c3]">Create an account</Link>
        </p>
      </div>
    </main>
  );
}

function RegisterAuthForm() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [demoBusy, setDemoBusy] = useState<"alice" | "bob" | null>(null);
  const demoEnabled = process.env.NODE_ENV !== "production" || process.env.NEXT_PUBLIC_ENABLE_DEMO === "true";

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    if (!name.trim()) return setError("Enter your full name.");
    if (!email.trim()) return setError("Enter your email address.");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return setError("Enter a valid email address.");
    if (password.length < 8) return setError("Password must be at least 8 characters.");
    setBusy(true);
    try {
      await api("/api/auth/register", { method: "POST", body: JSON.stringify({ email, password, name }) });
      router.push("/projects");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
      setBusy(false);
    }
  }

  async function enterDemo(person: "alice" | "bob") {
    setDemoBusy(person);
    setError(null);
    try {
      await api("/api/auth/login", { method: "POST", body: JSON.stringify({ email: `${person}@demo.dev`, password: "demo-password-1" }) });
      router.push("/projects");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't enter the demo workspace.");
      setDemoBusy(null);
    }
  }

  return (
    <main className="min-h-screen overflow-y-auto bg-[#06090e] px-5 py-10 text-slate-200 sm:px-8">
      <div className="mx-auto w-full max-w-[448px]">
        <Brand />

        <section className="mt-12">
          <p className="text-sm font-semibold text-[#71e5aa]">Start your workspace</p>
          <h1 className="mt-3 text-[30px] font-bold leading-tight tracking-tight text-white">Create your account</h1>
          <p className="mt-2 text-[15px] text-slate-500">Set up your profile, then create your first project.</p>
        </section>

        <form onSubmit={submit} className="mt-10" noValidate>
          <div>
            <label htmlFor="register-name" className="block text-sm font-medium text-slate-300">Full name</label>
            <input id="register-name" name="name" value={name} onChange={(event) => { setName(event.target.value); setError(null); }} maxLength={80} autoComplete="name" placeholder="Your name" className="mt-2 h-12 w-full rounded-xl border border-[#202735] bg-[#0d121a] px-4 text-sm text-slate-100 placeholder:text-slate-500 outline-none transition focus:border-[#71e5aa]/70 focus:ring-1 focus:ring-[#71e5aa]/50" />
          </div>

          <div className="mt-6">
            <label htmlFor="register-email" className="block text-sm font-medium text-slate-300">Email address</label>
            <input id="register-email" name="email" type="email" value={email} onChange={(event) => { setEmail(event.target.value); setError(null); }} autoComplete="email" placeholder="you@example.com" className="mt-2 h-12 w-full rounded-xl border border-[#202735] bg-[#0d121a] px-4 text-sm text-slate-100 placeholder:text-slate-500 outline-none transition focus:border-[#71e5aa]/70 focus:ring-1 focus:ring-[#71e5aa]/50" />
          </div>

          <div className="mt-6">
            <div className="flex items-center justify-between">
              <label htmlFor="register-password" className="text-sm font-medium text-slate-300">Password</label>
              <span className="text-xs text-slate-500">8+ characters</span>
            </div>
            <div className="relative mt-2">
              <input id="register-password" name="password" type={showPassword ? "text" : "password"} value={password} onChange={(event) => { setPassword(event.target.value); setError(null); }} autoComplete="new-password" placeholder="Enter your password" className="h-12 w-full rounded-xl border border-[#202735] bg-[#0d121a] px-4 pr-12 text-sm text-slate-100 placeholder:text-slate-500 outline-none transition focus:border-[#71e5aa]/70 focus:ring-1 focus:ring-[#71e5aa]/50" />
              <button type="button" onClick={() => setShowPassword((open) => !open)} className="absolute inset-y-0 right-0 flex w-12 items-center justify-center text-slate-500 hover:text-slate-300" aria-label={showPassword ? "Hide password" : "Show password"}>
                <EyeIcon open={showPassword} />
              </button>
            </div>
          </div>

          <button type="submit" disabled={busy} className="mt-6 flex h-12 w-full items-center rounded-xl bg-[#71e5aa] px-5 text-sm font-bold text-[#071019] transition hover:bg-[#84edb7] disabled:opacity-60">
            <LockIcon />
            <span className="ml-3">{busy ? "Creating account…" : "Create account"}</span>
            <svg viewBox="0 0 24 24" className="ml-auto h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
          </button>
          <div className="h-6 pt-1 text-center text-sm text-rose-300" role="alert">{error}</div>
        </form>

        {demoEnabled && (
          <section className="mt-3">
            <div className="flex items-center gap-5">
              <div className="h-px flex-1 bg-[#1d2430]" />
              <span className="text-xs font-semibold tracking-[0.18em] text-slate-500">DEMO / LOCAL ONLY</span>
              <div className="h-px flex-1 bg-[#1d2430]" />
            </div>
            <div className="mt-6 rounded-xl border border-[#1d2430] bg-[#0b1017] px-5 pb-5 pt-5">
              <p className="text-sm text-slate-400">Skip registration and enter a prepared demo workspace.</p>
              <div className="mt-5 grid grid-cols-2 gap-3">
                {(["alice", "bob"] as const).map((person) => (
                  <button key={person} type="button" disabled={demoBusy !== null} onClick={() => enterDemo(person)} className="flex h-[58px] items-center rounded-lg border border-[#252c38] bg-[#111720] px-3 text-left transition hover:border-[#71e5aa]/70 disabled:opacity-60">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#202734] text-xs font-bold text-slate-200">{person === "alice" ? "AJ" : "BM"}</span>
                    <span className="ml-3 min-w-0">
                      <span className="block text-sm font-semibold text-slate-100">{person === "alice" ? "Alice" : "Bob"}</span>
                      <span className="block text-xs text-slate-500">{demoBusy === person ? "Entering…" : "Enter demo"}</span>
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </section>
        )}

        <p className="mt-12 text-center text-sm text-slate-400">
          Already have an account? <Link href="/login" className="font-semibold text-[#71e5aa] hover:text-[#98f0c3]">Sign in</Link>
        </p>
      </div>
    </main>
  );
}

export default function AuthForm({ mode }: { mode: "login" | "register" }) {
  return mode === "login" ? <LoginAuthForm /> : <RegisterAuthForm />;
}
