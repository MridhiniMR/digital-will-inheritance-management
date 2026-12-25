"use client";

import { useState } from "react";
import Link from "next/link";
import { Scale, ArrowRight, User, Mail, Phone, Lock } from "lucide-react";
import { AlertBanner } from "@/components/AlertBanner";

export default function RegisterPage() {
  const [message, setMessage] = useState("");
  const [isSuccess, setIsSuccess] = useState(false);
  const [loading, setLoading] = useState(false);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setMessage("");
    setIsSuccess(false);

    try {
      const f = new FormData(e.currentTarget);
      const r = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          firstName: f.get("firstName"),
          lastName: f.get("lastName"),
          email: f.get("email"),
          phone: f.get("phone"),
          password: f.get("password"),
        }),
      });
      const d = await r.json();
      if (r.ok) {
        setIsSuccess(true);
        setMessage(d.message || "Account created. You can log in.");
      } else {
        setIsSuccess(false);
        setMessage(d.error || "Registration failed.");
      }
    } catch {
      setIsSuccess(false);
      setMessage("Unable to reach registration server.");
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
            Establish your estate account with automatic beneficiary linking.
          </h1>
          <p className="mt-4 text-sm leading-relaxed text-slate-300">
            If a family member has already named your email address as a
            beneficiary or executor, registering with that email links your
            records automatically.
          </p>
        </div>

        <p className="text-xs text-slate-400">
          Use fictional test data only. Academic DBMS prototype.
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
            Create an account
          </h2>
          <p className="mt-1.5 text-sm text-slate-600">
            Already registered?{" "}
            <Link
              href="/login"
              className="font-medium text-teal-700 hover:text-teal-800 hover:underline"
            >
              Sign in here
            </Link>
          </p>

          <div className="surface-card mt-7 p-6 sm:p-8">
            {message && (
              <div className="mb-5">
                <AlertBanner
                  type={isSuccess ? "success" : "error"}
                  message={message}
                />
                {isSuccess && (
                  <Link
                    href="/login"
                    className="btn-teal mt-3 w-full"
                  >
                    Proceed to Sign In
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                )}
              </div>
            )}

            <form onSubmit={submit} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="reg-first"
                    className="mb-1.5 block text-sm font-medium text-slate-700"
                  >
                    First name
                  </label>
                  <div className="relative">
                    <User className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                    <input
                      id="reg-first"
                      name="firstName"
                      maxLength={80}
                      required
                      placeholder="Asha"
                      className="input-field pl-10"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="reg-last"
                    className="mb-1.5 block text-sm font-medium text-slate-700"
                  >
                    Last name
                  </label>
                  <input
                    id="reg-last"
                    name="lastName"
                    maxLength={80}
                    required
                    placeholder="Rao"
                    className="input-field"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="reg-email"
                  className="mb-1.5 block text-sm font-medium text-slate-700"
                >
                  Email address
                </label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                  <input
                    id="reg-email"
                    name="email"
                    type="email"
                    required
                    placeholder="asha@example.com"
                    className="input-field pl-10"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="reg-phone"
                  className="mb-1.5 block text-sm font-medium text-slate-700"
                >
                  Phone{" "}
                  <span className="font-normal text-slate-400">(optional)</span>
                </label>
                <div className="relative">
                  <Phone className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                  <input
                    id="reg-phone"
                    name="phone"
                    maxLength={25}
                    placeholder="+91 98765 43210"
                    className="input-field pl-10"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="reg-password"
                  className="mb-1.5 block text-sm font-medium text-slate-700"
                >
                  Password{" "}
                  <span className="font-normal text-slate-400">
                    (10–128 characters)
                  </span>
                </label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                  <input
                    id="reg-password"
                    name="password"
                    type="password"
                    minLength={10}
                    maxLength={128}
                    required
                    placeholder="Create a strong password"
                    className="input-field pl-10"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="btn-primary mt-2 w-full py-2.5"
              >
                {loading ? "Creating account..." : "Create account"}
                {!loading && <ArrowRight className="h-4 w-4" />}
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
