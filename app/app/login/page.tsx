"use client";

import { useState } from "react";
import Link from "next/link";
import { Scale, ArrowRight, Lock, Mail } from "lucide-react";
import { AlertBanner } from "@/components/AlertBanner";

export default function LoginPage() {
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setMessage("");

    try {
      const f = new FormData(e.currentTarget);
      const r = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: f.get("email"),
          password: f.get("password"),
        }),
      });
      const d = await r.json();
      if (r.ok) {
        window.location.href = "/dashboard";
      } else {
        setMessage(d.error || "Login failed");
      }
    } catch {
      setMessage("Unable to reach authentication server.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen bg-slate-50">
      {/* Left Brand Panel */}
      <div className="hidden w-1/2 flex-col justify-between bg-navy-900 p-12 text-white lg:flex">
        <Link href="/" className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-teal-600/20 ring-1 ring-teal-400/30">
            <Scale className="h-5 w-5 text-teal-400" />
          </div>
          <span className="text-base font-semibold tracking-tight">
            Relay
          </span>
        </Link>

        <div className="max-w-md">
          <p className="text-xs font-semibold uppercase tracking-wider text-teal-400">
            The baton you leave in good hands.
          </p>
          <h1 className="mt-3 text-3xl font-semibold tracking-tight text-white">
            Secure access to your wills, allocations, and executor duties.
          </h1>
          <p className="mt-4 text-sm leading-relaxed text-slate-300">
            Sign in with your registered email to manage drafted wills, review
            inheritances assigned to your account, or adjudicate claims as an
            appointed executor.
          </p>
        </div>

        <p className="text-xs text-slate-400">
          Protected by bcrypt password hashing, HTTP-only JWT sessions, and
          live MySQL role verification.
        </p>
      </div>

      {/* Right Form Panel */}
      <div className="flex flex-1 flex-col justify-center px-4 py-12 sm:px-6 lg:px-16">
        <div className="mx-auto w-full max-w-md">
          <div className="mb-8 lg:hidden">
            <Link href="/" className="inline-flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-navy-900 text-teal-400">
                <Scale className="h-4 w-4" />
              </div>
              <span className="text-base font-semibold text-navy-900">
                Relay
              </span>
            </Link>
          </div>

          <h2 className="text-2xl font-semibold tracking-tight text-slate-900">
            Sign in to your account
          </h2>
          <p className="mt-1.5 text-sm text-slate-600">
            New to Relay?{" "}
            <Link
              href="/register"
              className="font-medium text-teal-700 hover:text-teal-800 hover:underline"
            >
              Create an estate account
            </Link>
          </p>

          <div className="surface-card mt-7 p-6 sm:p-8">
            {message && (
              <div className="mb-5">
                <AlertBanner type="error" message={message} />
              </div>
            )}

            <form onSubmit={submit} className="space-y-5">
              <div>
                <label
                  htmlFor="login-email"
                  className="mb-1.5 block text-sm font-medium text-slate-700"
                >
                  Email address
                </label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                  <input
                    id="login-email"
                    name="email"
                    type="email"
                    required
                    placeholder="you@example.com"
                    className="input-field pl-10"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="login-password"
                  className="mb-1.5 block text-sm font-medium text-slate-700"
                >
                  Password
                </label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                  <input
                    id="login-password"
                    name="password"
                    type="password"
                    required
                    placeholder="Enter your password"
                    className="input-field pl-10"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="btn-primary w-full py-2.5"
              >
                {loading ? "Signing in..." : "Sign in"}
                {!loading && <ArrowRight className="h-4 w-4" />}
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
