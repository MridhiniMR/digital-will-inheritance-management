"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Users,
  FileText,
  Landmark,
  Gavel,
  RefreshCw,
  ArrowLeft,
  X,
} from "lucide-react";
import { AppShell, ShellUser } from "@/components/AppShell";
import { MetricCard } from "@/components/MetricCard";
import { StatusBadge } from "@/components/StatusBadge";
import { AlertBanner } from "@/components/AlertBanner";

type Metrics = {
  users: {
    total_users: number;
    active_users: number;
    disabled_users: number;
    admin_users: number;
    regular_users: number;
  };
  wills: {
    total_wills: number;
    draft_wills: number;
    finalized_wills: number;
    revoked_wills: number;
  };
  assets: {
    total_assets: number;
    total_asset_value: number;
    avg_asset_value: number;
  };
  claims: {
    total_claims: number;
    submitted_claims: number;
    review_claims: number;
    approved_claims: number;
    rejected_claims: number;
    paid_claims: number;
    total_claimed_amount: number;
  };
};

type UserRow = {
  user_id: number;
  first_name: string;
  last_name: string;
  email: string;
  phone: string | null;
  role: "USER" | "ADMIN";
  account_status: "ACTIVE" | "DISABLED";
  created_at: string;
  will_count: number;
};

type WillRow = {
  will_id: number;
  will_title: string;
  status: string;
  created_at: string;
  owner_name: string;
  owner_email: string;
  version_count: number;
  beneficiary_count: number;
};

type ClaimRow = {
  claim_id: number;
  claim_date: string;
  claim_status: string;
  claimed_amount: number;
  beneficiary: string;
  settlement_id: number;
  asset_name: string;
};

export default function AdminDashboardPage() {
  const [currentUser, setCurrentUser] = useState<ShellUser | null>(null);
  const [metrics, setMetrics] = useState<Metrics | null>(null);
  const [users, setUsers] = useState<UserRow[]>([]);
  const [wills, setWills] = useState<WillRow[]>([]);
  const [claims, setClaims] = useState<ClaimRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [actionMessage, setActionMessage] = useState("");

  const [claimActionId, setClaimActionId] = useState<number | null>(null);
  const [claimStatusSelection, setClaimStatusSelection] = useState("APPROVED");
  const [claimRemarks, setClaimRemarks] = useState("");

  const [activeTab, setActiveTab] = useState<"users" | "wills" | "claims">(
    "users"
  );

  async function loadData() {
    setLoading(true);
    setError("");
    try {
      const [meRes, res] = await Promise.all([
        fetch("/api/auth/me"),
        fetch("/api/admin/overview"),
      ]);
      if (meRes.ok) {
        const meData = await meRes.json();
        setCurrentUser(meData.user ?? null);
      }

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to load admin data.");
      }
      setMetrics(data.metrics);
      setUsers(data.users || []);
      setWills(data.wills || []);
      setClaims(data.claims || []);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Error loading admin dashboard."
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
  }, []);

  async function toggleUserStatus(user: UserRow) {
    const nextStatus = user.account_status === "ACTIVE" ? "DISABLED" : "ACTIVE";
    if (
      !window.confirm(
        `Are you sure you want to change status of ${user.email} to ${nextStatus}?`
      )
    ) {
      return;
    }
    setActionMessage("");
    setError("");
    try {
      const res = await fetch("/api/admin/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          user_id: user.user_id,
          account_status: nextStatus,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Update failed.");
      setActionMessage(`Updated ${user.email} status to ${nextStatus}.`);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Action failed.");
    }
  }

  async function toggleUserRole(user: UserRow) {
    const nextRole = user.role === "ADMIN" ? "USER" : "ADMIN";
    if (
      !window.confirm(
        `Are you sure you want to change role of ${user.email} to ${nextRole}?`
      )
    ) {
      return;
    }
    setActionMessage("");
    setError("");
    try {
      const res = await fetch("/api/admin/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ user_id: user.user_id, role: nextRole }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Update failed.");
      setActionMessage(`Updated ${user.email} role to ${nextRole}.`);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Action failed.");
    }
  }

  async function updateWillStatus(willId: number, nextStatus: string) {
    if (
      !window.confirm(
        `Are you sure you want to change will #${willId} status to ${nextStatus}?`
      )
    ) {
      return;
    }
    setActionMessage("");
    setError("");
    try {
      const res = await fetch("/api/admin/wills", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ will_id: willId, status: nextStatus }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Update failed.");
      setActionMessage(`Will #${willId} status updated to ${nextStatus}.`);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Action failed.");
    }
  }

  async function submitClaimReview(e: React.FormEvent) {
    e.preventDefault();
    if (!claimActionId) return;
    setActionMessage("");
    setError("");
    try {
      const res = await fetch("/api/admin/claims", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          claim_id: claimActionId,
          claim_status: claimStatusSelection,
          remarks: claimRemarks,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Update failed.");
      setActionMessage(`Claim #${claimActionId} review saved.`);
      setClaimActionId(null);
      setClaimRemarks("");
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Action failed.");
    }
  }

  async function syncAllVectors() {
    setActionMessage("Syncing all wills into ChromaDB...");
    setError("");
    try {
      const res = await fetch("/api/vector/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Vector sync failed.");
      setActionMessage(
        `Vector sync complete: ${data.indexed_count} will(s) indexed into ChromaDB.`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sync failed.");
    }
  }

  return (
    <AppShell
      user={currentUser}
      title="System Administration Console"
      subtitle="Role-Based Access Control • System Audit • Data Governance"
      actions={
        <>
          <Link href="/dashboard" className="btn-secondary">
            <ArrowLeft className="h-4 w-4" />
            <span className="hidden sm:inline">User Portal</span>
          </Link>
          <button
            type="button"
            onClick={syncAllVectors}
            className="btn-teal"
          >
            <RefreshCw className="h-4 w-4" />
            <span className="hidden sm:inline">Re-index Vector DB</span>
          </button>
        </>
      }
    >
      <div className="space-y-6">
        <AlertBanner
          type="success"
          message={actionMessage}
          onDismiss={() => setActionMessage("")}
        />
        <AlertBanner
          type="error"
          message={error}
          onDismiss={() => setError("")}
        />

        {loading ? (
          <div className="surface-card p-10 text-center text-sm text-slate-500">
            Loading administration data...
          </div>
        ) : (
          <>
            {/* Metrics Grid */}
            {metrics && (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <MetricCard
                  label="Registered Users"
                  value={metrics.users.total_users}
                  icon={Users}
                  accent="navy"
                  subtext={
                    <span>
                      Active:{" "}
                      <strong className="text-slate-700">
                        {metrics.users.active_users}
                      </strong>{" "}
                      • Disabled:{" "}
                      <strong className="text-slate-700">
                        {metrics.users.disabled_users}
                      </strong>{" "}
                      • Admins:{" "}
                      <strong className="text-slate-700">
                        {metrics.users.admin_users}
                      </strong>
                    </span>
                  }
                />
                <MetricCard
                  label="Wills Created"
                  value={metrics.wills.total_wills}
                  icon={FileText}
                  accent="teal"
                  subtext={
                    <span>
                      Draft:{" "}
                      <strong className="text-slate-700">
                        {metrics.wills.draft_wills}
                      </strong>{" "}
                      • Finalized:{" "}
                      <strong className="text-slate-700">
                        {metrics.wills.finalized_wills}
                      </strong>{" "}
                      • Revoked:{" "}
                      <strong className="text-slate-700">
                        {metrics.wills.revoked_wills}
                      </strong>
                    </span>
                  }
                />
                <MetricCard
                  label="Registered Assets"
                  value={metrics.assets.total_assets}
                  icon={Landmark}
                  accent="gold"
                  subtext={
                    <span>
                      Total Value:{" "}
                      <strong className="text-slate-700 tabular-nums">
                        ₹
                        {Number(
                          metrics.assets.total_asset_value
                        ).toLocaleString()}
                      </strong>
                    </span>
                  }
                />
                <MetricCard
                  label="Inheritance Claims"
                  value={metrics.claims.total_claims}
                  icon={Gavel}
                  accent="slate"
                  subtext={
                    <span>
                      Pending:{" "}
                      <strong className="text-slate-700">
                        {Number(metrics.claims.submitted_claims) +
                          Number(metrics.claims.review_claims)}
                      </strong>{" "}
                      • Approved:{" "}
                      <strong className="text-slate-700">
                        {metrics.claims.approved_claims}
                      </strong>{" "}
                      • Paid:{" "}
                      <strong className="text-slate-700">
                        {metrics.claims.paid_claims}
                      </strong>
                    </span>
                  }
                />
              </div>
            )}

            {/* Tabs + Table Card */}
            <div className="surface-card overflow-hidden">
              <div className="flex flex-wrap gap-1 border-b border-slate-200 bg-slate-50/70 px-4 pt-3">
                {[
                  {
                    id: "users" as const,
                    label: `Users (${users.length})`,
                  },
                  {
                    id: "wills" as const,
                    label: `Wills (${wills.length})`,
                  },
                  {
                    id: "claims" as const,
                    label: `Claims — V_CLAIM_OVERVIEW (${claims.length})`,
                  },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`rounded-t-lg border-b-2 px-4 py-2.5 text-sm font-medium transition-colors ${
                      activeTab === tab.id
                        ? "border-teal-600 bg-white text-navy-900"
                        : "border-transparent text-slate-500 hover:text-slate-800"
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {/* Tab: Users */}
              {activeTab === "users" && (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                      <tr>
                        <th className="px-4 py-3">ID</th>
                        <th className="px-4 py-3">Name</th>
                        <th className="px-4 py-3">Email</th>
                        <th className="px-4 py-3">Phone</th>
                        <th className="px-4 py-3">Role</th>
                        <th className="px-4 py-3">Status</th>
                        <th className="px-4 py-3">Wills</th>
                        <th className="px-4 py-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {users.map((u) => (
                        <tr key={u.user_id} className="hover:bg-slate-50/70">
                          <td className="px-4 py-3 font-mono text-xs text-slate-500">
                            {u.user_id}
                          </td>
                          <td className="px-4 py-3 font-medium text-slate-900">
                            {u.first_name} {u.last_name}
                          </td>
                          <td className="px-4 py-3 text-slate-600">{u.email}</td>
                          <td className="px-4 py-3 text-slate-500">
                            {u.phone || "—"}
                          </td>
                          <td className="px-4 py-3">
                            <StatusBadge status={u.role} />
                          </td>
                          <td className="px-4 py-3">
                            <StatusBadge status={u.account_status} />
                          </td>
                          <td className="px-4 py-3 font-mono text-xs text-slate-700">
                            {u.will_count}
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex justify-end gap-2">
                              <button
                                type="button"
                                onClick={() => toggleUserStatus(u)}
                                className={
                                  u.account_status === "ACTIVE"
                                    ? "btn-danger py-1 text-xs"
                                    : "btn-teal py-1 text-xs"
                                }
                              >
                                {u.account_status === "ACTIVE"
                                  ? "Disable"
                                  : "Activate"}
                              </button>
                              <button
                                type="button"
                                onClick={() => toggleUserRole(u)}
                                className="btn-secondary py-1 text-xs"
                              >
                                {u.role === "ADMIN"
                                  ? "Demote"
                                  : "Make Admin"}
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {/* Tab: Wills */}
              {activeTab === "wills" && (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                      <tr>
                        <th className="px-4 py-3">ID</th>
                        <th className="px-4 py-3">Title</th>
                        <th className="px-4 py-3">Owner</th>
                        <th className="px-4 py-3">Email</th>
                        <th className="px-4 py-3">Status</th>
                        <th className="px-4 py-3">Versions</th>
                        <th className="px-4 py-3">Beneficiaries</th>
                        <th className="px-4 py-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {wills.map((w) => (
                        <tr key={w.will_id} className="hover:bg-slate-50/70">
                          <td className="px-4 py-3 font-mono text-xs text-slate-500">
                            {w.will_id}
                          </td>
                          <td className="px-4 py-3 font-medium text-slate-900">
                            <Link
                              href={`/dashboard/wills/${w.will_id}`}
                              className="hover:text-teal-700 hover:underline"
                            >
                              {w.will_title}
                            </Link>
                          </td>
                          <td className="px-4 py-3 text-slate-700">
                            {w.owner_name}
                          </td>
                          <td className="px-4 py-3 text-slate-500">
                            {w.owner_email}
                          </td>
                          <td className="px-4 py-3">
                            <StatusBadge status={w.status} />
                          </td>
                          <td className="px-4 py-3 font-mono text-xs text-slate-700">
                            {w.version_count}
                          </td>
                          <td className="px-4 py-3 font-mono text-xs text-slate-700">
                            {w.beneficiary_count}
                          </td>
                          <td className="px-4 py-3 text-right">
                            {w.status !== "REVOKED" ? (
                              <button
                                type="button"
                                onClick={() =>
                                  updateWillStatus(w.will_id, "REVOKED")
                                }
                                className="btn-danger py-1 text-xs"
                              >
                                Revoke
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() =>
                                  updateWillStatus(w.will_id, "DRAFT")
                                }
                                className="btn-secondary py-1 text-xs"
                              >
                                Reinstate to Draft
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {/* Tab: Claims */}
              {activeTab === "claims" && (
                <div>
                  <div className="border-b border-slate-200 bg-slate-50/40 px-6 py-3 text-xs text-slate-500">
                    Sourced directly from MySQL View{" "}
                    <code className="rounded bg-slate-200/70 px-1.5 py-0.5 font-mono text-slate-700">
                      V_CLAIM_OVERVIEW
                    </code>
                    .
                  </div>

                  {claimActionId && (
                    <div className="border-b border-slate-200 bg-slate-50 p-5">
                      <div className="flex items-center justify-between">
                        <h3 className="text-sm font-semibold text-slate-900">
                          Review Claim #{claimActionId}
                        </h3>
                        <button
                          type="button"
                          onClick={() => setClaimActionId(null)}
                          className="rounded p-1 text-slate-500 hover:bg-slate-200"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </div>
                      <form
                        onSubmit={submitClaimReview}
                        className="mt-3 grid gap-4 sm:grid-cols-12 sm:items-end"
                      >
                        <div className="sm:col-span-3">
                          <label className="mb-1 block text-xs font-medium text-slate-700">
                            Status
                          </label>
                          <select
                            value={claimStatusSelection}
                            onChange={(e) =>
                              setClaimStatusSelection(e.target.value)
                            }
                            className="input-field"
                          >
                            <option value="UNDER_REVIEW">UNDER_REVIEW</option>
                            <option value="APPROVED">APPROVED</option>
                            <option value="REJECTED">REJECTED</option>
                            <option value="PAID">PAID</option>
                          </select>
                        </div>
                        <div className="sm:col-span-6">
                          <label className="mb-1 block text-xs font-medium text-slate-700">
                            Remarks
                          </label>
                          <input
                            value={claimRemarks}
                            onChange={(e) => setClaimRemarks(e.target.value)}
                            placeholder="Enter review remarks / settlement notes"
                            className="input-field"
                          />
                        </div>
                        <div className="sm:col-span-3">
                          <button type="submit" className="btn-teal w-full">
                            Save Decision
                          </button>
                        </div>
                      </form>
                    </div>
                  )}

                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                        <tr>
                          <th className="px-4 py-3">Claim ID</th>
                          <th className="px-4 py-3">Date</th>
                          <th className="px-4 py-3">Beneficiary</th>
                          <th className="px-4 py-3">Asset</th>
                          <th className="px-4 py-3">Claimed Amount</th>
                          <th className="px-4 py-3">Status</th>
                          <th className="px-4 py-3 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {claims.map((c) => (
                          <tr key={c.claim_id} className="hover:bg-slate-50/70">
                            <td className="px-4 py-3 font-mono text-xs text-slate-500">
                              #{c.claim_id}
                            </td>
                            <td className="px-4 py-3 text-slate-600 tabular-nums">
                              {c.claim_date
                                ? String(c.claim_date).slice(0, 10)
                                : "—"}
                            </td>
                            <td className="px-4 py-3 font-medium text-slate-900">
                              {c.beneficiary}
                            </td>
                            <td className="px-4 py-3 text-slate-600">
                              {c.asset_name}
                            </td>
                            <td className="px-4 py-3 font-semibold text-slate-900 tabular-nums">
                              ₹
                              {c.claimed_amount !== null
                                ? Number(c.claimed_amount).toLocaleString()
                                : "0"}
                            </td>
                            <td className="px-4 py-3">
                              <StatusBadge status={c.claim_status} />
                            </td>
                            <td className="px-4 py-3 text-right">
                              <button
                                type="button"
                                onClick={() => {
                                  setClaimActionId(c.claim_id);
                                  setClaimStatusSelection(
                                    c.claim_status === "SUBMITTED"
                                      ? "APPROVED"
                                      : c.claim_status
                                  );
                                  setClaimRemarks("");
                                }}
                                className="btn-secondary py-1 text-xs"
                              >
                                Review / Update
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </AppShell>
  );
}
