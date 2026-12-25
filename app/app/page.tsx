import Link from "next/link";
import {
  Scale,
  ShieldCheck,
  FileText,
  GitBranch,
  Users,
  Gavel,
  Landmark,
  Sparkles,
  ArrowRight,
  Lock,
  Database,
  CheckCircle2,
} from "lucide-react";

const FEATURES = [
  {
    icon: FileText,
    title: "Immutable Will Versioning",
    description:
      "Draft, revise, compare diffs, and restore previous versions. Finalizing a will locks its clauses via MySQL stored procedures and triggers.",
  },
  {
    icon: Landmark,
    title: "Asset & Ownership Registry",
    description:
      "Catalog real estate, bank accounts, investments, and deeds with strict 100% ownership and bequest allocation integrity checks.",
  },
  {
    icon: Users,
    title: "Automatic Beneficiary Linking",
    description:
      "Add family members and beneficiaries by email. When they sign in, their allocated assets and claim workflows appear automatically.",
  },
  {
    icon: Gavel,
    title: "Executor Governance Desk",
    description:
      "Appoint primary or alternate executors by email, track acceptance status, and empower them to review and approve inheritance claims.",
  },
  {
    icon: Sparkles,
    title: "ChromaDB Semantic Search",
    description:
      "Search across authorized will clauses by meaning rather than exact keywords, backed by vector embeddings and MySQL RBAC filtering.",
  },
  {
    icon: ShieldCheck,
    title: "Role-Based Access Control",
    description:
      "Strict owner-scoped APIs, JWT session verification against live database roles, and a dedicated System Administration console.",
  },
];

export default function Home() {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-4 sm:px-6 lg:px-8">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-navy-900 text-teal-400 shadow-sm">
              <Scale className="h-5 w-5" />
            </div>
            <div>
              <span className="text-base font-semibold tracking-tight text-navy-900">
                Relay
              </span>
              <span className="ml-2 hidden rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600 sm:inline-block">
                The baton you leave in good hands.
              </span>
            </div>
          </Link>

          <nav className="hidden items-center gap-7 text-sm font-medium text-slate-600 md:flex">
            <a href="#features" className="transition-colors hover:text-navy-900">
              Capabilities
            </a>
            <a href="#architecture" className="transition-colors hover:text-navy-900">
              Architecture
            </a>
            <Link href="/dashboard" className="transition-colors hover:text-navy-900">
              Portal
            </Link>
          </nav>

          <div className="flex items-center gap-3">
            <Link
              href="/login"
              className="rounded-lg px-3.5 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100 hover:text-navy-900"
            >
              Sign in
            </Link>
            <Link href="/register" className="btn-primary">
              Get Started
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative overflow-hidden bg-navy-900 py-20 text-white sm:py-28">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid items-center gap-12 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <div className="inline-flex items-center gap-2 rounded-full border border-teal-400/30 bg-teal-500/10 px-3.5 py-1 text-xs font-medium text-teal-300">
                <Lock className="h-3.5 w-3.5" />
                Digital Will & Inheritance Governance Platform
              </div>

              <h1 className="mt-6 text-4xl font-semibold tracking-tight text-white sm:text-5xl lg:text-[3.25rem] lg:leading-[1.12]">
                Structured estate planning, built on verifiable integrity.
              </h1>

              <p className="mt-5 max-w-2xl text-base leading-relaxed text-slate-300 sm:text-lg">
                Manage digital wills, versioned legal clauses, asset ownership,
                beneficiary allocations, executor appointments, and inheritance
                claims in one unified, role-secured LegalTech workspace.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-4">
                <Link
                  href="/register"
                  className="inline-flex items-center gap-2 rounded-lg bg-teal-600 px-5 py-3 text-sm font-medium text-white shadow-sm transition-colors hover:bg-teal-500"
                >
                  Create Estate Account
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  href="/login"
                  className="inline-flex items-center gap-2 rounded-lg border border-white/20 bg-white/5 px-5 py-3 text-sm font-medium text-white transition-colors hover:bg-white/10"
                >
                  Sign In to Portal
                </Link>
                <Link
                  href="/dashboard"
                  className="inline-flex items-center gap-1.5 px-2 py-2 text-sm font-medium text-slate-300 transition-colors hover:text-white"
                >
                  Go to Dashboard
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>

              <div className="mt-10 flex flex-wrap items-center gap-x-8 gap-y-3 border-t border-white/10 pt-6 text-xs text-slate-400">
                <span className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-teal-400" />
                  MySQL 8 ACID & Triggers
                </span>
                <span className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-teal-400" />
                  ChromaDB Vector Search
                </span>
                <span className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-teal-400" />
                  Role-Based Access Control
                </span>
              </div>
            </div>

            {/* Right Executive Preview Card */}
            <div className="lg:col-span-5">
              <div className="rounded-2xl border border-white/10 bg-navy-800/90 p-6 shadow-2xl">
                <div className="flex items-center justify-between border-b border-white/10 pb-4">
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-500/15 text-amber-300">
                      <Scale className="h-4 w-4" />
                    </div>
                    <div>
                      <p className="text-sm font-medium text-white">
                        Estate Governance Summary
                      </p>
                      <p className="text-xs text-slate-400">
                        End-to-End Lifecycle
                      </p>
                    </div>
                  </div>
                  <span className="rounded-full border border-teal-400/30 bg-teal-500/15 px-2.5 py-0.5 text-[11px] font-medium text-teal-300">
                    Verified Schema
                  </span>
                </div>

                <div className="mt-5 space-y-3.5">
                  {[
                    {
                      step: "01",
                      label: "Draft & Version Control",
                      detail: "Track every clause revision with diff comparison",
                    },
                    {
                      step: "02",
                      label: "Asset & Share Allocation",
                      detail: "DB triggers enforce ≤100% ownership & bequest limits",
                    },
                    {
                      step: "03",
                      label: "Beneficiary & Executor Linking",
                      detail: "Automatic account linking via registered email",
                    },
                    {
                      step: "04",
                      label: "Finalization & Claims Review",
                      detail: "Stored procedure lock + executor claim adjudication",
                    },
                  ].map((item) => (
                    <div
                      key={item.step}
                      className="flex items-start gap-3.5 rounded-xl border border-white/5 bg-navy-900/60 p-3.5"
                    >
                      <span className="font-mono text-xs font-semibold text-amber-400">
                        {item.step}
                      </span>
                      <div>
                        <p className="text-sm font-medium text-white">
                          {item.label}
                        </p>
                        <p className="mt-0.5 text-xs text-slate-400">
                          {item.detail}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Features Grid */}
      <section id="features" className="py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-wider text-teal-700">
              Platform Capabilities
            </p>
            <h2 className="mt-2 text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">
              Built for clarity, accountability, and legal precision
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-slate-600 sm:text-base">
              Every workflow connects directly to relational integrity rules in
              MySQL 8 and semantic indexing in ChromaDB.
            </p>
          </div>

          <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((f) => {
              const Icon = f.icon;
              return (
                <div
                  key={f.title}
                  className="surface-card p-6 transition-shadow hover:shadow-md"
                >
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-navy-900">
                    <Icon className="h-5 w-5 text-teal-700" />
                  </div>
                  <h3 className="mt-4 text-base font-semibold text-slate-900">
                    {f.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600">
                    {f.description}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Architecture Highlight */}
      <section
        id="architecture"
        className="border-y border-slate-200 bg-white py-16"
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid gap-8 md:grid-cols-3">
            <div className="flex items-start gap-4">
              <div className="rounded-lg bg-navy-900/5 p-3 text-navy-900">
                <Database className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  MySQL 8 Relational Core
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">
                  20 normalized tables, foreign keys, views, functions,
                  stored procedures (`sp_finalize_will`), and 8 integrity triggers.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-4">
              <div className="rounded-lg bg-teal-50 p-3 text-teal-700">
                <GitBranch className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  ChromaDB Vector Intelligence
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">
                  ONNX `all-MiniLM-L6-v2` embeddings power semantic clause search
                  scoped strictly to MySQL-authorized wills.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-4">
              <div className="rounded-lg bg-amber-50 p-3 text-amber-700">
                <ShieldCheck className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  Multi-Role Governance
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">
                  Unified portal supporting Testators, Beneficiaries, Executors,
                  and System Administrators with live DB role checks.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-slate-50 py-10">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-4 px-4 text-xs text-slate-500 sm:flex-row sm:items-center sm:px-6 lg:px-8">
          <div className="flex items-center gap-2">
            <Scale className="h-4 w-4 text-navy-900" />
            <span className="font-medium text-slate-700">
              Relay — The baton you leave in good hands.
            </span>
          </div>
          <p>
            Academic prototype using fictional test data only. Not legally
            binding will preparation software.
          </p>
        </div>
      </footer>
    </div>
  );
}
