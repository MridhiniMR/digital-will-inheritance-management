"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Scale,
  LayoutDashboard,
  FileText,
  Landmark,
  Users,
  Gavel,
  Sparkles,
  ShieldCheck,
  LogOut,
  Menu,
  X,
  ChevronRight,
} from "lucide-react";
import { StatusBadge } from "./StatusBadge";

export type ShellUser = {
  userId: number;
  email: string;
  role: "USER" | "ADMIN";
};

export function AppShell({
  user,
  title,
  subtitle,
  actions,
  children,
}: {
  user: ShellUser | null;
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    window.location.href = "/login";
  }

  const navItems = [
    {
      label: "Overview",
      href: "/dashboard",
      icon: LayoutDashboard,
      active: pathname === "/dashboard",
    },
    {
      label: "My Wills",
      href: "/dashboard#wills",
      icon: FileText,
      active: pathname.startsWith("/dashboard/wills"),
    },
    {
      label: "Assets & Ownership",
      href: "/dashboard/assets",
      icon: Landmark,
      active: pathname === "/dashboard/assets",
    },
    {
      label: "Beneficiary Inbox",
      href: "/dashboard#beneficiary",
      icon: Users,
      active: false,
    },
    {
      label: "Executor Desk",
      href: "/dashboard#executor",
      icon: Gavel,
      active: false,
    },
    {
      label: "Semantic Search",
      href: "/dashboard#semantic-search",
      icon: Sparkles,
      active: false,
    },
  ];

  const sidebarContent = (
    <div className="flex h-full flex-col bg-navy-900 text-slate-300">
      {/* Brand */}
      <div className="flex items-center justify-between border-b border-white/10 px-5 py-5">
        <Link href="/" className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-teal-600/20 ring-1 ring-teal-400/30">
            <Scale className="h-5 w-5 text-teal-400" />
          </div>
          <div>
            <span className="block text-sm font-semibold tracking-tight text-white">
              Relay
            </span>
            <span className="block text-[10px] font-medium leading-tight text-slate-400">
              The baton you leave in good hands.
            </span>
          </div>
        </Link>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white lg:hidden"
          aria-label="Close navigation"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Navigation */}
      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-5">
        <p className="px-3 pb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
          Workspace
        </p>
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <Link
              key={item.label}
              href={item.href}
              onClick={() => setMobileOpen(false)}
              className={`group flex items-center justify-between rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                item.active
                  ? "bg-white/10 text-white shadow-sm"
                  : "text-slate-300 hover:bg-white/5 hover:text-white"
              }`}
            >
              <span className="flex items-center gap-3">
                <Icon
                  className={`h-4 w-4 ${
                    item.active
                      ? "text-teal-400"
                      : "text-slate-400 group-hover:text-teal-400"
                  }`}
                />
                {item.label}
              </span>
              {item.active && (
                <ChevronRight className="h-3.5 w-3.5 text-slate-400" />
              )}
            </Link>
          );
        })}

        {user?.role === "ADMIN" && (
          <div className="pt-5">
            <p className="px-3 pb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Governance
            </p>
            <Link
              href="/dashboard/admin"
              onClick={() => setMobileOpen(false)}
              className={`group flex items-center justify-between rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                pathname === "/dashboard/admin"
                  ? "bg-amber-500/15 text-amber-200 ring-1 ring-amber-400/30"
                  : "text-amber-200/80 hover:bg-white/5 hover:text-amber-200"
              }`}
            >
              <span className="flex items-center gap-3">
                <ShieldCheck className="h-4 w-4 text-amber-400" />
                Admin Console
              </span>
              <ChevronRight className="h-3.5 w-3.5 text-amber-400/70" />
            </Link>
          </div>
        )}
      </nav>

      {/* Account Footer */}
      <div className="border-t border-white/10 p-4">
        {user ? (
          <div className="rounded-xl bg-navy-800/80 p-3 ring-1 ring-white/5">
            <div className="flex items-center justify-between gap-2">
              <span className="truncate text-xs font-medium text-white">
                {user.email}
              </span>
              <StatusBadge status={user.role} />
            </div>
            <button
              type="button"
              onClick={handleLogout}
              className="mt-3 flex w-full items-center justify-center gap-2 rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:bg-white/10 hover:text-white"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign out
            </button>
          </div>
        ) : (
          <Link
            href="/login"
            className="flex w-full items-center justify-center rounded-lg bg-teal-600 px-3 py-2 text-xs font-medium text-white hover:bg-teal-700"
          >
            Sign in
          </Link>
        )}
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-slate-50">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 lg:block">{sidebarContent}</aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-navy-950/60 backdrop-blur-sm"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative z-10 w-72 max-w-[85vw] shadow-2xl">
            {sidebarContent}
          </div>
        </div>
      )}

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/90 backdrop-blur-md">
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-4 sm:px-6 lg:px-8">
            <div className="flex min-w-0 items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-50 lg:hidden"
                aria-label="Open navigation"
              >
                <Menu className="h-5 w-5" />
              </button>
              <div className="min-w-0">
                <h1 className="truncate text-lg font-semibold tracking-tight text-slate-900 sm:text-xl">
                  {title}
                </h1>
                {subtitle && (
                  <p className="truncate text-xs text-slate-500 sm:text-sm">
                    {subtitle}
                  </p>
                )}
              </div>
            </div>
            {actions && (
              <div className="flex shrink-0 items-center gap-2.5">
                {actions}
              </div>
            )}
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
          {children}
        </main>
      </div>
    </div>
  );
}
