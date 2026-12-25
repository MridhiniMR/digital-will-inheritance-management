"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  FileText,
  Users,
  Gavel,
  Sparkles,
  Plus,
  ArrowRight,
  Landmark,
  RefreshCw,
  Search,
  Check,
  X,
  ShieldCheck,
  Clock,
} from "lucide-react";
import { AppShell, ShellUser } from "@/components/AppShell";
import { MetricCard } from "@/components/MetricCard";
import { StatusBadge } from "@/components/StatusBadge";
import { AlertBanner } from "@/components/AlertBanner";

type Will = {
  will_id: number;
  will_title: string;
  status: string;
  current_version_id: number | null;
  created_at?: string;
};

type BeneficiaryAllocation = {
  settlement_id: number;
  version_id: number;
  beneficiary_id: number;
  asset_id: number;
  asset_name: string;
  asset_type: string;
  asset_value: number;
  asset_location: string | null;
  share_percentage: number;
  estimated_amount: number;
  settlement_status: string;
  notes: string | null;
  claims: {
    claim_id: number;
    claim_date: string;
    claimed_amount: number;
    claim_status: string;
    remarks: string | null;
    reviewed_at: string | null;
  }[];
};

type BeneficiaryWill = {
  will_id: number;
  will_title: string;
  will_status: string;
  beneficiary_id: number;
  beneficiary_first_name: string;
  beneficiary_last_name: string;
  relationship: string;
  testator_name: string;
  testator_email: string;
  allocations: BeneficiaryAllocation[];
};

type ExecutorWill = {
  executor_id: number;
  will_id: number;
  will_title: string;
  will_status: string;
  executor_name: string;
  executor_role: string;
  appointment_date: string | null;
  appointment_status: "PROPOSED" | "ACCEPTED" | "DECLINED" | "REMOVED";
  testator_name: string;
  testator_email: string;
};

type ExecutorClaim = {
  claim_id: number;
  claim_date: string;
  claim_status: string;
  claimed_amount: number;
  remarks: string | null;
  reviewed_at: string | null;
  will_id: number;
  will_title: string;
  beneficiary_name: string;
  settlement_id: number;
  share_percentage: number;
  estimated_amount: number;
  asset_name: string;
  asset_type: string;
};

type SearchResult = {
  note_id: string;
  text: string;
  metadata: {
    will_id: number;
    title?: string;
    version_id?: number;
  };
  distance: number;
  similarity_score: number;
};

export default function DashboardPage() {
  const [currentUser, setCurrentUser] = useState<ShellUser | null>(null);
  const [wills, setWills] = useState<Will[]>([]);
  const [beneficiaryWills, setBeneficiaryWills] = useState<BeneficiaryWill[]>([]);
  const [executorWills, setExecutorWills] = useState<ExecutorWill[]>([]);
  const [executorClaims, setExecutorClaims] = useState<ExecutorClaim[]>([]);

  const [title, setTitle] = useState("");
  const [creating, setCreating] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  // Claim submission form state
  const [claimSettlementId, setClaimSettlementId] = useState<number | null>(null);
  const [claimAmount, setClaimAmount] = useState("");
  const [claimRemarks, setClaimRemarks] = useState("");
  const [submittingClaim, setSubmittingClaim] = useState(false);

  // Executor review claim state
  const [reviewClaimId, setReviewClaimId] = useState<number | null>(null);
  const [reviewStatus, setReviewStatus] = useState("APPROVED");
  const [reviewRemarks, setReviewRemarks] = useState("");
  const [submittingReview, setSubmittingReview] = useState(false);

  // Semantic search state
  const [searchQuery, setSearchQuery] = useState("");
  const [searching, setSearching] = useState(false);
  const [searchResults, setSearchResults] = useState<SearchResult[] | null>(null);
  const [searchMessage, setSearchMessage] = useState("");

  async function loadUser() {
    try {
      const res = await fetch("/api/auth/me");
      if (res.ok) {
        const data = await res.json();
        setCurrentUser(data.user);
      }
    } catch {
      // not logged in
    }
  }

  async function loadWills() {
    try {
      const res = await fetch("/api/wills");
      if (res.ok) {
        const data = await res.json();
        setWills(data.wills ?? []);
      }
    } catch {
      // ignore
    }
  }

  async function loadBeneficiaryWills() {
    try {
      const res = await fetch("/api/beneficiary/wills");
      if (res.ok) {
        const data = await res.json();
        setBeneficiaryWills(data.beneficiaryWills ?? []);
      }
    } catch {
      // ignore
    }
  }

  async function loadExecutorData() {
    try {
      const [resWills, resClaims] = await Promise.all([
        fetch("/api/executors/wills"),
        fetch("/api/executors/claims"),
      ]);
      if (resWills.ok) {
        const data = await resWills.json();
        setExecutorWills(data.executorWills ?? []);
      }
      if (resClaims.ok) {
        const data = await resClaims.json();
        setExecutorClaims(data.claims ?? []);
      }
    } catch {
      // ignore
    }
  }

  async function refreshAll() {
    await Promise.all([
      loadUser(),
      loadWills(),
      loadBeneficiaryWills(),
      loadExecutorData(),
    ]);
  }

  useEffect(() => {
    refreshAll();
  }, []);

  async function createWill(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setCreating(true);
    setMessage("");
    setError("");

    try {
      const res = await fetch("/api/wills", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not create will.");

      setMessage("Will draft created successfully.");
      setTitle("");
      await loadWills();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error creating will.");
    } finally {
      setCreating(false);
    }
  }

  async function handleClaimSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!claimSettlementId) return;
    setSubmittingClaim(true);
    setMessage("");
    setError("");

    try {
      const res = await fetch("/api/claims", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          settlement_id: claimSettlementId,
          claimed_amount: claimAmount ? Number(claimAmount) : undefined,
          remarks: claimRemarks,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to submit claim.");

      setMessage("Inheritance claim submitted successfully.");
      setClaimSettlementId(null);
      setClaimAmount("");
      setClaimRemarks("");
      await loadBeneficiaryWills();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error submitting claim.");
    } finally {
      setSubmittingClaim(false);
    }
  }

  async function respondToExecutorAppointment(
    executorId: number,
    status: "ACCEPTED" | "DECLINED"
  ) {
    setMessage("");
    setError("");
    try {
      const res = await fetch("/api/executors/respond", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ executor_id: executorId, status }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to respond.");

      setMessage(`Executor appointment ${status.toLowerCase()} successfully.`);
      await loadExecutorData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Action failed.");
    }
  }

  async function handleReviewClaimSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!reviewClaimId) return;
    setSubmittingReview(true);
    setMessage("");
    setError("");

    try {
      const res = await fetch("/api/executors/claims", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          claim_id: reviewClaimId,
          claim_status: reviewStatus,
          remarks: reviewRemarks,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to update claim.");

      setMessage(`Claim #${reviewClaimId} status updated to ${reviewStatus}.`);
      setReviewClaimId(null);
      setReviewRemarks("");
      await loadExecutorData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error reviewing claim.");
    } finally {
      setSubmittingReview(false);
    }
  }

  async function runSemanticSearch(e: React.FormEvent) {
    e.preventDefault();
    if (!searchQuery.trim()) return;
    setSearching(true);
    setSearchMessage("");
    setError("");

    try {
      const res = await fetch(
        `/api/vector/search?q=${encodeURIComponent(searchQuery.trim())}`
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Search failed.");

      setSearchResults(data.results || []);
      setSearchMessage(
        `Found ${data.total_found} result(s) via ChromaDB semantic embedding search.`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Search error.");
      setSearchResults(null);
    } finally {
      setSearching(false);
    }
  }

  async function syncVectorStore() {
    setMessage("Syncing wills with ChromaDB...");
    setError("");
    try {
      const res = await fetch("/api/vector/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Vector sync failed.");
      setMessage(
        `Vector store synced: ${data.indexed_count} will(s) indexed with semantic embeddings.`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sync failed.");
    }
  }

  const finalizedCount = wills.filter((w) => w.status === "FINALIZED").length;
  const totalAllocationsCount = beneficiaryWills.reduce(
    (sum, bw) => sum + bw.allocations.length,
    0
  );
  const pendingClaimsCount = executorClaims.filter(
    (c) => c.claim_status === "SUBMITTED" || c.claim_status === "UNDER_REVIEW"
  ).length;

  return (
    <AppShell
      user={currentUser}
      title="Estate & Inheritance Overview"
      subtitle="Manage your wills, beneficiary entitlements, executor duties, and semantic search."
      actions={
        <>
          <Link href="/dashboard/assets" className="btn-secondary">
            <Landmark className="h-4 w-4 text-teal-700" />
            <span className="hidden sm:inline">Manage Assets</span>
          </Link>
          {currentUser?.role === "ADMIN" && (
            <Link href="/dashboard/admin" className="btn-primary">
              <ShieldCheck className="h-4 w-4 text-amber-300" />
              <span className="hidden sm:inline">Admin Console</span>
            </Link>
          )}
        </>
      }
    >
      <div className="space-y-6">
        <AlertBanner
          type="success"
          message={message}
          onDismiss={() => setMessage("")}
        />
        <AlertBanner
          type="error"
          message={error}
          onDismiss={() => setError("")}
        />

        {/* Overview KPI Grid */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <MetricCard
            label="My Wills"
            value={wills.length}
            icon={FileText}
            accent="navy"
            subtext={
              <span>
                <strong className="text-slate-700">{finalizedCount}</strong>{" "}
                finalized •{" "}
                <strong className="text-slate-700">
                  {wills.length - finalizedCount}
                </strong>{" "}
                draft / other
              </span>
            }
          />
          <MetricCard
            label="Beneficiary Wills"
            value={beneficiaryWills.length}
            icon={Users}
            accent="teal"
            subtext={
              <span>
                <strong className="text-slate-700">
                  {totalAllocationsCount}
                </strong>{" "}
                allocated asset share(s)
              </span>
            }
          />
          <MetricCard
            label="Executor Appointments"
            value={executorWills.length}
            icon={Gavel}
            accent="gold"
            subtext={
              <span>
                <strong className="text-slate-700">
                  {
                    executorWills.filter(
                      (e) => e.appointment_status === "PROPOSED"
                    ).length
                  }
                </strong>{" "}
                awaiting your response
              </span>
            }
          />
          <MetricCard
            label="Claims to Review"
            value={pendingClaimsCount}
            icon={Clock}
            accent="slate"
            subtext={
              <span>
                <strong className="text-slate-700">
                  {executorClaims.length}
                </strong>{" "}
                total executor claim(s)
              </span>
            }
          />
        </div>

        {/* SECTION 1: WILLS CREATED BY CURRENT USER */}
        <section id="wills" className="surface-card overflow-hidden">
          <div className="border-b border-slate-200 px-6 py-5">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Wills Created by You
                </h2>
                <p className="mt-0.5 text-sm text-slate-500">
                  Draft, revise, appoint executors, allocate assets, and
                  finalize your estate documents.
                </p>
              </div>
              <Link href="/dashboard/assets" className="btn-secondary text-xs">
                <Landmark className="h-3.5 w-3.5 text-teal-700" />
                Asset Registry
              </Link>
            </div>

            <form
              onSubmit={createWill}
              className="mt-4 flex flex-col gap-3 sm:flex-row"
            >
              <input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Enter a descriptive will title (e.g., Primary Family Estate Will)"
                maxLength={150}
                required
                className="input-field flex-1"
              />
              <button
                type="submit"
                disabled={creating}
                className="btn-primary shrink-0"
              >
                <Plus className="h-4 w-4" />
                {creating ? "Creating..." : "Create Draft Will"}
              </button>
            </form>
          </div>

          {wills.length === 0 ? (
            <div className="px-6 py-10 text-center">
              <FileText className="mx-auto h-8 w-8 text-slate-300" />
              <p className="mt-2 text-sm font-medium text-slate-700">
                No wills drafted yet
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Use the form above to create your first digital will draft.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-6 py-3">ID</th>
                    <th className="px-6 py-3">Will Title</th>
                    <th className="px-6 py-3">Status</th>
                    <th className="px-6 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {wills.map((w) => (
                    <tr
                      key={w.will_id}
                      className="transition-colors hover:bg-slate-50/70"
                    >
                      <td className="px-6 py-3.5 font-mono text-xs text-slate-500 tabular-nums">
                        #{w.will_id}
                      </td>
                      <td className="px-6 py-3.5 font-medium text-slate-900">
                        <Link
                          href={`/dashboard/wills/${w.will_id}`}
                          className="hover:text-teal-700 hover:underline"
                        >
                          {w.will_title}
                        </Link>
                      </td>
                      <td className="px-6 py-3.5">
                        <StatusBadge status={w.status} />
                      </td>
                      <td className="px-6 py-3.5 text-right">
                        <Link
                          href={`/dashboard/wills/${w.will_id}`}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:border-teal-300 hover:text-teal-800"
                        >
                          Open & Edit
                          <ArrowRight className="h-3.5 w-3.5" />
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* SECTION 2: BENEFICIARY INBOX */}
        <section id="beneficiary" className="surface-card overflow-hidden">
          <div className="border-b border-slate-200 px-6 py-5">
            <div className="flex items-center gap-2.5">
              <div className="rounded-lg bg-teal-50 p-2 text-teal-700">
                <Users className="h-4 w-4" />
              </div>
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Beneficiary Entitlements
                </h2>
                <p className="text-sm text-slate-500">
                  Wills where your registered email is named as a beneficiary
                  appear here automatically.
                </p>
              </div>
            </div>
          </div>

          <div className="p-6">
            {claimSettlementId && (
              <div className="mb-6 rounded-xl border border-teal-200 bg-teal-50/60 p-5">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-teal-950">
                    Submit Inheritance Claim (Settlement #{claimSettlementId})
                  </h3>
                  <button
                    type="button"
                    onClick={() => setClaimSettlementId(null)}
                    className="rounded p-1 text-teal-700 hover:bg-teal-100"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
                <form
                  onSubmit={handleClaimSubmit}
                  className="mt-4 grid gap-4 sm:grid-cols-12 sm:items-end"
                >
                  <div className="sm:col-span-3">
                    <label className="mb-1 block text-xs font-medium text-slate-700">
                      Claim Amount (₹)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      value={claimAmount}
                      onChange={(e) => setClaimAmount(e.target.value)}
                      placeholder="Full share"
                      className="input-field"
                    />
                  </div>
                  <div className="sm:col-span-6">
                    <label className="mb-1 block text-xs font-medium text-slate-700">
                      Remarks / Identification
                    </label>
                    <input
                      value={claimRemarks}
                      onChange={(e) => setClaimRemarks(e.target.value)}
                      placeholder="Identification or supporting claim details"
                      className="input-field"
                    />
                  </div>
                  <div className="flex gap-2 sm:col-span-3">
                    <button
                      type="submit"
                      disabled={submittingClaim}
                      className="btn-teal flex-1"
                    >
                      {submittingClaim ? "Submitting..." : "Submit Claim"}
                    </button>
                  </div>
                </form>
              </div>
            )}

            {beneficiaryWills.length === 0 ? (
              <p className="text-sm text-slate-500">
                You have not been named as a beneficiary in any wills yet.
              </p>
            ) : (
              <div className="space-y-4">
                {beneficiaryWills.map((bw) => (
                  <div
                    key={`${bw.will_id}-${bw.beneficiary_id}`}
                    className="rounded-xl border border-slate-200 bg-slate-50/50 p-5"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <h3 className="text-base font-semibold text-slate-900">
                          {bw.will_title}
                        </h3>
                        <p className="mt-1 text-xs text-slate-600">
                          Testator:{" "}
                          <strong className="text-slate-800">
                            {bw.testator_name}
                          </strong>{" "}
                          ({bw.testator_email}) • Relationship:{" "}
                          <strong className="text-slate-800">
                            {bw.relationship}
                          </strong>
                        </p>
                      </div>
                      <StatusBadge
                        status={bw.will_status}
                        label={`Will: ${bw.will_status}`}
                      />
                    </div>

                    <div className="mt-4">
                      <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
                        Allocated Assets
                      </p>
                      {bw.allocations.length === 0 ? (
                        <p className="text-xs text-slate-500">
                          No specific asset allocations recorded yet.
                        </p>
                      ) : (
                        <div className="space-y-2.5">
                          {bw.allocations.map((al) => (
                            <div
                              key={al.settlement_id}
                              className="flex flex-col justify-between gap-3 rounded-lg border border-slate-200 bg-white p-3.5 sm:flex-row sm:items-center"
                            >
                              <div>
                                <div className="flex items-center gap-2">
                                  <span className="font-medium text-slate-900">
                                    {al.asset_name}
                                  </span>
                                  <span className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                                    {al.asset_type.replaceAll("_", " ")}
                                  </span>
                                </div>
                                <p className="mt-1 text-xs text-slate-600 tabular-nums">
                                  Share:{" "}
                                  <strong className="text-slate-900">
                                    {al.share_percentage}%
                                  </strong>{" "}
                                  • Estimated Value:{" "}
                                  <strong className="text-slate-900">
                                    ₹
                                    {Number(
                                      al.estimated_amount
                                    ).toLocaleString()}
                                  </strong>
                                  {al.asset_location &&
                                    ` • ${al.asset_location}`}
                                </p>
                              </div>

                              <div className="shrink-0">
                                {al.claims && al.claims.length > 0 ? (
                                  <div className="sm:text-right">
                                    <StatusBadge
                                      status={al.claims[0].claim_status}
                                      label={`Claim: ${al.claims[0].claim_status.replaceAll("_", " ")}`}
                                    />
                                    <p className="mt-1 text-xs text-slate-500 tabular-nums">
                                      Claimed ₹
                                      {Number(
                                        al.claims[0].claimed_amount
                                      ).toLocaleString()}
                                    </p>
                                  </div>
                                ) : bw.will_status === "FINALIZED" ? (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setClaimSettlementId(al.settlement_id);
                                      setClaimAmount(
                                        String(al.estimated_amount)
                                      );
                                      setClaimRemarks("");
                                    }}
                                    className="btn-teal py-1.5 text-xs"
                                  >
                                    Claim Inheritance
                                    <ArrowRight className="h-3.5 w-3.5" />
                                  </button>
                                ) : (
                                  <span className="text-xs italic text-slate-400">
                                    Available once finalized
                                  </span>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* SECTION 3: EXECUTOR DESK */}
        <section id="executor" className="surface-card overflow-hidden">
          <div className="border-b border-slate-200 px-6 py-5">
            <div className="flex items-center gap-2.5">
              <div className="rounded-lg bg-amber-50 p-2 text-amber-700">
                <Gavel className="h-4 w-4" />
              </div>
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Executor Governance Desk
                </h2>
                <p className="text-sm text-slate-500">
                  Accept or decline executor appointments and adjudicate
                  inheritance claims on finalized wills.
                </p>
              </div>
            </div>
          </div>

          <div className="space-y-6 p-6">
            {executorWills.length === 0 ? (
              <p className="text-sm text-slate-500">
                You have not been appointed as an executor in any wills yet.
              </p>
            ) : (
              <div className="space-y-3">
                {executorWills.map((ew) => (
                  <div
                    key={ew.executor_id}
                    className="flex flex-col justify-between gap-4 rounded-xl border border-amber-200/70 bg-amber-50/40 p-4 sm:flex-row sm:items-center"
                  >
                    <div>
                      <h3 className="text-sm font-semibold text-slate-900">
                        {ew.will_title}
                      </h3>
                      <p className="mt-1 text-xs text-slate-600">
                        Testator:{" "}
                        <strong className="text-slate-800">
                          {ew.testator_name}
                        </strong>{" "}
                        ({ew.testator_email}) • Role:{" "}
                        <strong className="text-slate-800">
                          {ew.executor_role}
                        </strong>{" "}
                        • Appointment:{" "}
                        {ew.appointment_date
                          ? String(ew.appointment_date).slice(0, 10)
                          : "Not set"}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5">
                      <StatusBadge status={ew.appointment_status} />
                      {ew.appointment_status === "PROPOSED" && (
                        <>
                          <button
                            type="button"
                            onClick={() =>
                              respondToExecutorAppointment(
                                ew.executor_id,
                                "ACCEPTED"
                              )
                            }
                            className="btn-teal py-1.5 text-xs"
                          >
                            <Check className="h-3.5 w-3.5" />
                            Accept
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              respondToExecutorAppointment(
                                ew.executor_id,
                                "DECLINED"
                              )
                            }
                            className="btn-danger py-1.5 text-xs"
                          >
                            <X className="h-3.5 w-3.5" />
                            Decline
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {executorClaims.length > 0 && (
              <div className="border-t border-slate-200 pt-6">
                <h3 className="mb-4 text-sm font-semibold text-slate-900">
                  Claims Awaiting Your Review
                </h3>

                {reviewClaimId && (
                  <div className="mb-5 rounded-xl border border-slate-200 bg-slate-50 p-5">
                    <div className="flex items-center justify-between">
                      <h4 className="text-sm font-semibold text-slate-900">
                        Review Claim #{reviewClaimId}
                      </h4>
                      <button
                        type="button"
                        onClick={() => setReviewClaimId(null)}
                        className="rounded p-1 text-slate-500 hover:bg-slate-200"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                    <form
                      onSubmit={handleReviewClaimSubmit}
                      className="mt-4 grid gap-4 sm:grid-cols-12 sm:items-end"
                    >
                      <div className="sm:col-span-3">
                        <label className="mb-1 block text-xs font-medium text-slate-700">
                          Decision
                        </label>
                        <select
                          value={reviewStatus}
                          onChange={(e) => setReviewStatus(e.target.value)}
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
                          Verification Remarks
                        </label>
                        <input
                          value={reviewRemarks}
                          onChange={(e) => setReviewRemarks(e.target.value)}
                          placeholder="Enter verification notes"
                          className="input-field"
                        />
                      </div>
                      <div className="sm:col-span-3">
                        <button
                          type="submit"
                          disabled={submittingReview}
                          className="btn-primary w-full"
                        >
                          {submittingReview ? "Saving..." : "Save Review"}
                        </button>
                      </div>
                    </form>
                  </div>
                )}

                <div className="overflow-x-auto rounded-lg border border-slate-200">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                      <tr>
                        <th className="px-4 py-3">Claim</th>
                        <th className="px-4 py-3">Beneficiary</th>
                        <th className="px-4 py-3">Will</th>
                        <th className="px-4 py-3">Asset</th>
                        <th className="px-4 py-3">Amount</th>
                        <th className="px-4 py-3">Status</th>
                        <th className="px-4 py-3 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 bg-white">
                      {executorClaims.map((c) => (
                        <tr key={c.claim_id} className="hover:bg-slate-50/70">
                          <td className="px-4 py-3 font-mono text-xs text-slate-500">
                            #{c.claim_id}
                          </td>
                          <td className="px-4 py-3 font-medium text-slate-900">
                            {c.beneficiary_name}
                          </td>
                          <td className="px-4 py-3 text-slate-600">
                            {c.will_title}
                          </td>
                          <td className="px-4 py-3 text-slate-600">
                            {c.asset_name}
                          </td>
                          <td className="px-4 py-3 font-semibold text-slate-900 tabular-nums">
                            ₹{Number(c.claimed_amount).toLocaleString()}
                          </td>
                          <td className="px-4 py-3">
                            <StatusBadge status={c.claim_status} />
                          </td>
                          <td className="px-4 py-3 text-right">
                            <button
                              type="button"
                              onClick={() => {
                                setReviewClaimId(c.claim_id);
                                setReviewStatus(
                                  c.claim_status === "SUBMITTED"
                                    ? "APPROVED"
                                    : c.claim_status
                                );
                                setReviewRemarks(c.remarks || "");
                              }}
                              className="btn-secondary py-1 text-xs"
                            >
                              Review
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
        </section>

        {/* SECTION 4: CHROMADB SEMANTIC WILL SEARCH */}
        <section id="semantic-search" className="surface-card overflow-hidden">
          <div className="border-b border-slate-200 bg-navy-900 px-6 py-5 text-white">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
              <div className="flex items-center gap-3">
                <div className="rounded-lg bg-teal-500/20 p-2 text-teal-300 ring-1 ring-teal-400/30">
                  <Sparkles className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-base font-semibold text-white">
                    Semantic Will Intelligence
                  </h2>
                  <p className="text-xs text-slate-300">
                    Powered by ChromaDB vector embeddings. Results are strictly
                    scoped to your MySQL-authorized wills.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={syncVectorStore}
                className="inline-flex items-center gap-2 rounded-lg border border-white/15 bg-white/10 px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-white/15"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Sync Vector Index
              </button>
            </div>
          </div>

          <div className="p-6">
            <form
              onSubmit={runSemanticSearch}
              className="flex flex-col gap-3 sm:flex-row"
            >
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                <input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search by meaning, e.g. 'residential property in Bengaluru for mother'"
                  className="input-field pl-10"
                />
              </div>
              <button
                type="submit"
                disabled={searching}
                className="btn-teal shrink-0"
              >
                <Sparkles className="h-4 w-4" />
                {searching ? "Searching..." : "Semantic Search"}
              </button>
            </form>

            {searchMessage && (
              <p className="mt-3 text-xs font-medium text-teal-700">
                {searchMessage}
              </p>
            )}

            {searchResults && (
              <div className="mt-5">
                {searchResults.length === 0 ? (
                  <p className="rounded-lg bg-slate-50 p-6 text-center text-sm text-slate-500">
                    No semantic matches found in your authorized wills.
                  </p>
                ) : (
                  <div className="grid gap-4 md:grid-cols-2">
                    {searchResults.map((r) => (
                      <div
                        key={r.note_id}
                        className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 transition-shadow hover:shadow-sm"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <Link
                            href={`/dashboard/wills/${r.metadata.will_id}`}
                            className="text-sm font-semibold text-navy-900 hover:text-teal-700 hover:underline"
                          >
                            {r.metadata.title || `Will #${r.metadata.will_id}`}
                          </Link>
                          <span className="shrink-0 rounded-full border border-teal-200 bg-teal-50 px-2.5 py-0.5 text-xs font-semibold text-teal-800 tabular-nums">
                            {r.similarity_score}% Match
                          </span>
                        </div>
                        <p className="mt-2 whitespace-pre-wrap text-xs leading-relaxed text-slate-600">
                          {r.text}
                        </p>
                        <div className="mt-3 flex flex-wrap items-center gap-3 border-t border-slate-200/80 pt-2.5 text-[11px] text-slate-500 tabular-nums">
                          <span>Will #{r.metadata.will_id}</span>
                          {r.metadata.version_id && (
                            <span>Version #{r.metadata.version_id}</span>
                          )}
                          <span>Distance: {r.distance.toFixed(4)}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </section>
      </div>
    </AppShell>
  );
}
