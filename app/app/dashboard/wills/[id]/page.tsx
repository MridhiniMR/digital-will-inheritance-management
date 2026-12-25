"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  Save,
  ShieldCheck,
  History,
  GitCompare,
  RotateCcw,
  Users,
  Gavel,
  Landmark,
  Plus,
  Pencil,
  Trash2,
  CheckCircle2,
  FileText,
  Mail,
  Phone,
  Calendar,
} from "lucide-react";
import { AppShell, ShellUser } from "@/components/AppShell";
import { StatusBadge } from "@/components/StatusBadge";
import { AlertBanner } from "@/components/AlertBanner";

type Will = {
  will_id: number;
  will_title: string;
  status: string;
  created_at: string;
  current_version_id: number | null;
};

type Version = {
  version_id: number;
  version_number: number;
  created_at: string;
  version_status: string;
  content_summary: string | null;
  content: string | null;
  finalized_at: string | null;
  change_notes: string | null;
};

type Beneficiary = {
  beneficiary_id: number;
  will_id: number;
  first_name: string;
  last_name: string;
  relationship: string;
  user_id: number | null;
  family_member_id: number | null;
  created_at: string;
  emails: string[];
  phones: string[];
};

type Asset = {
  asset_id: number;
  asset_name: string;
  asset_type: string;
  estimated_value: number;
  ownership_percentage: number;
  ownership_type: string;
};

type Allocation = {
  settlement_id: number;
  version_id: number;
  beneficiary_id: number;
  first_name: string;
  last_name: string;
  relationship: string;
  asset_id: number;
  asset_name: string;
  asset_value: number;
  share_percentage: number;
  estimated_amount: number;
  settlement_status: string;
  notes: string | null;
};

type Executor = {
  executor_id: number;
  will_id: number;
  executor_name: string;
  executor_role: string;
  appointment_date: string | null;
  status: string;
  emails: string[];
  phones: string[];
};

type ActiveTab = "document" | "beneficiaries" | "executors" | "allocations";

export default function WillDetailsPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();

  const [currentUser, setCurrentUser] = useState<ShellUser | null>(null);
  const [activeTab, setActiveTab] = useState<ActiveTab>("document");

  const [will, setWill] = useState<Will | null>(null);
  const [versions, setVersions] = useState<Version[]>([]);
  const [beneficiaries, setBeneficiaries] = useState<Beneficiary[]>([]);
  const [assets, setAssets] = useState<Asset[]>([]);
  const [allocations, setAllocations] = useState<Allocation[]>([]);

  const [selectedAssetId, setSelectedAssetId] = useState("");
  const [selectedBeneficiaryId, setSelectedBeneficiaryId] = useState("");
  const [allocationPercentage, setAllocationPercentage] = useState("");
  const [allocationNotes, setAllocationNotes] = useState("");
  const [allocationMessage, setAllocationMessage] = useState("");
  const [allocationError, setAllocationError] = useState(false);
  const [savingAllocation, setSavingAllocation] = useState(false);
  const [editingAllocationId, setEditingAllocationId] = useState<number | null>(
    null
  );

  const [content, setContent] = useState("");
  const [changeNotes, setChangeNotes] = useState("");
  const [message, setMessage] = useState("Loading will details...");
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState("");
  const [saveError, setSaveError] = useState(false);

  const [finalizing, setFinalizing] = useState(false);
  const [finalizeMessage, setFinalizeMessage] = useState("");
  const [finalizeError, setFinalizeError] = useState(false);

  const [selectedVersionA, setSelectedVersionA] = useState("");
  const [selectedVersionB, setSelectedVersionB] = useState("");

  // Beneficiary form state
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [relationship, setRelationship] = useState("");
  const [emails, setEmails] = useState("");
  const [phones, setPhones] = useState("");
  const [addingBeneficiary, setAddingBeneficiary] = useState(false);
  const [beneficiaryMessage, setBeneficiaryMessage] = useState("");
  const [beneficiaryError, setBeneficiaryError] = useState(false);
  const [editingBeneficiaryId, setEditingBeneficiaryId] = useState<
    number | null
  >(null);
  const [editFirstName, setEditFirstName] = useState("");
  const [editLastName, setEditLastName] = useState("");
  const [editRelationship, setEditRelationship] = useState("");
  const [editEmails, setEditEmails] = useState("");
  const [editPhones, setEditPhones] = useState("");
  const [savingBeneficiary, setSavingBeneficiary] = useState(false);
  const [deletingBeneficiaryId, setDeletingBeneficiaryId] = useState<
    number | null
  >(null);

  // Executor state
  const [executors, setExecutors] = useState<Executor[]>([]);
  const [executorName, setExecutorName] = useState("");
  const [executorRole, setExecutorRole] = useState("Executor");
  const [executorEmail, setExecutorEmail] = useState("");
  const [executorPhone, setExecutorPhone] = useState("");
  const [appointmentDate, setAppointmentDate] = useState("");
  const [addingExecutor, setAddingExecutor] = useState(false);
  const [executorMessage, setExecutorMessage] = useState("");
  const [executorError, setExecutorError] = useState(false);

  async function loadExecutors() {
    try {
      const response = await fetch(`/api/wills/${params.id}/executors`);
      const data = await response.json();
      if (!response.ok)
        throw new Error(data.error || "Could not load executors.");
      setExecutors(data.executors ?? []);
    } catch (error) {
      setExecutorError(true);
      setExecutorMessage(
        error instanceof Error ? error.message : "Could not load executors."
      );
    }
  }

  async function handleAddExecutor(e: React.FormEvent) {
    e.preventDefault();
    setAddingExecutor(true);
    setExecutorMessage("");
    setExecutorError(false);
    try {
      const res = await fetch(`/api/wills/${params.id}/executors`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          executor_name: executorName,
          executor_role: executorRole,
          email: executorEmail,
          phone: executorPhone,
          appointment_date: appointmentDate || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to appoint executor.");
      setExecutorMessage(
        "Executor appointed successfully. They will see this will in their portal."
      );
      setExecutorName("");
      setExecutorEmail("");
      setExecutorPhone("");
      setAppointmentDate("");
      await loadExecutors();
    } catch (err) {
      setExecutorError(true);
      setExecutorMessage(
        err instanceof Error ? err.message : "Error appointing executor."
      );
    } finally {
      setAddingExecutor(false);
    }
  }

  async function handleDeleteExecutor(executorId: number) {
    if (!window.confirm("Are you sure you want to remove this executor?"))
      return;
    try {
      const res = await fetch(
        `/api/wills/${params.id}/executors?executor_id=${executorId}`,
        { method: "DELETE" }
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to remove executor.");
      await loadExecutors();
    } catch (err) {
      setExecutorError(true);
      setExecutorMessage(
        err instanceof Error ? err.message : "Error removing executor."
      );
    }
  }

  async function loadBeneficiaries() {
    try {
      const response = await fetch(`/api/wills/${params.id}/beneficiaries`);
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Could not load beneficiaries.");
      }
      setBeneficiaries(data.beneficiaries ?? []);
      setBeneficiaryMessage("");
    } catch (error) {
      setBeneficiaryError(true);
      setBeneficiaryMessage(
        error instanceof Error
          ? error.message
          : "Could not load beneficiaries."
      );
    }
  }

  async function loadAssets() {
    try {
      const response = await fetch("/api/assets");
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Could not load assets.");
      }
      setAssets(data.assets ?? []);
    } catch (error) {
      setAllocationError(true);
      setAllocationMessage(
        error instanceof Error ? error.message : "Could not load assets."
      );
    }
  }

  async function loadAllocations() {
    try {
      const response = await fetch(`/api/wills/${params.id}/allocations`);
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Could not load allocations.");
      }
      setAllocations(data.allocations ?? []);
    } catch (error) {
      setAllocationError(true);
      setAllocationMessage(
        error instanceof Error ? error.message : "Could not load allocations."
      );
    }
  }

  async function loadWill() {
    try {
      const [meRes, response] = await Promise.all([
        fetch("/api/auth/me"),
        fetch(`/api/wills/${params.id}`),
      ]);
      if (meRes.ok) {
        const meData = await meRes.json();
        setCurrentUser(meData.user ?? null);
      }

      const data = await response.json();
      if (!response.ok) {
        setMessage(data.error || "Could not load will details.");
        return;
      }

      const loadedVersions: Version[] = data.versions ?? [];
      setWill(data.will);
      setVersions(loadedVersions);
      setContent(data.content ?? "");
      setSelectedVersionA(loadedVersions[0]?.version_id.toString() ?? "");
      setSelectedVersionB(loadedVersions[1]?.version_id.toString() ?? "");
      setMessage("");

      await Promise.all([
        loadBeneficiaries(),
        loadExecutors(),
        loadAssets(),
        loadAllocations(),
      ]);
    } catch {
      setMessage("Could not connect to the server.");
    }
  }

  useEffect(() => {
    if (params.id) {
      void loadWill();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.id]);

  function formatDate(value: string | null) {
    if (!value) return "Not available";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "Not available";
    return date.toLocaleString();
  }

  async function saveVersion(versionContent: string, notes: string) {
    const response = await fetch(`/api/wills/${params.id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        content: versionContent,
        changeNotes: notes,
      }),
    });
    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.error || "Could not save changes.");
    }
    await loadWill();
    return data;
  }

  async function handleSave() {
    if (!content.trim()) {
      setSaveError(true);
      setSaveMessage("Will content cannot be empty.");
      return;
    }

    setSaving(true);
    setSaveMessage("");
    setSaveError(false);

    try {
      const data = await saveVersion(
        content,
        changeNotes.trim() || "Updated draft"
      );
      setChangeNotes("");
      setSaveMessage(
        `Changes saved successfully as Version ${data.version_number}.`
      );
    } catch (error) {
      setSaveError(true);
      setSaveMessage(
        error instanceof Error ? error.message : "Could not save changes."
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleFinalize() {
    if (!will || will.status !== "DRAFT") return;

    const confirmed = window.confirm(
      "Are you sure you want to finalize this will?\n\n" +
        "After finalization, you will no longer be able to edit " +
        "the will or add, edit, or delete beneficiaries."
    );
    if (!confirmed) return;

    setFinalizing(true);
    setFinalizeMessage("");
    setFinalizeError(false);

    try {
      const response = await fetch(`/api/wills/${params.id}/finalize`, {
        method: "POST",
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.message || "Could not finalize this will.");
      }

      await loadWill();
      setFinalizeError(false);
      setFinalizeMessage(
        "Will finalized successfully via sp_finalize_will. Editing is now locked."
      );
    } catch (error) {
      setFinalizeError(true);
      setFinalizeMessage(
        error instanceof Error ? error.message : "Could not finalize this will."
      );
    } finally {
      setFinalizing(false);
    }
  }

  async function handleRestore(version: Version) {
    if (!will || will.status !== "DRAFT") return;

    if (!version.content?.trim()) {
      setSaveError(true);
      setSaveMessage("This version has no saved content to restore.");
      return;
    }

    const confirmed = window.confirm(
      `Restore Version ${version.version_number}?\n\n` +
        "This will create a new version using its content. " +
        "Your existing versions will be preserved."
    );
    if (!confirmed) return;

    setSaving(true);
    setSaveMessage("");
    setSaveError(false);

    try {
      const data = await saveVersion(
        version.content,
        `Restored from Version ${version.version_number}`
      );
      setSaveMessage(
        `Version ${version.version_number} restored. Created Version ${data.version_number}.`
      );
    } catch (error) {
      setSaveError(true);
      setSaveMessage(
        error instanceof Error
          ? error.message
          : "Could not restore this version."
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleAddBeneficiary(
    event: React.FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();
    setAddingBeneficiary(true);
    setBeneficiaryMessage("");
    setBeneficiaryError(false);

    const emailList = emails
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean);
    const phoneList = phones
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean);

    try {
      const response = await fetch(`/api/wills/${params.id}/beneficiaries`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          first_name: firstName,
          last_name: lastName,
          relationship,
          emails: emailList,
          phones: phoneList,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Could not add beneficiary.");
      }

      setFirstName("");
      setLastName("");
      setRelationship("");
      setEmails("");
      setPhones("");
      await loadBeneficiaries();
      setBeneficiaryError(false);
      setBeneficiaryMessage("Beneficiary added successfully.");
    } catch (error) {
      setBeneficiaryError(true);
      setBeneficiaryMessage(
        error instanceof Error ? error.message : "Could not add beneficiary."
      );
    } finally {
      setAddingBeneficiary(false);
    }
  }

  function startEditingBeneficiary(beneficiary: Beneficiary) {
    setEditingBeneficiaryId(beneficiary.beneficiary_id);
    setEditFirstName(beneficiary.first_name);
    setEditLastName(beneficiary.last_name);
    setEditRelationship(beneficiary.relationship);
    setEditEmails(beneficiary.emails.join(", "));
    setEditPhones(beneficiary.phones.join(", "));
    setBeneficiaryMessage("");
    setBeneficiaryError(false);
  }

  function cancelEditingBeneficiary() {
    setEditingBeneficiaryId(null);
    setEditFirstName("");
    setEditLastName("");
    setEditRelationship("");
    setEditEmails("");
    setEditPhones("");
  }

  async function handleUpdateBeneficiary(
    event: React.FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();
    if (editingBeneficiaryId === null) return;

    setSavingBeneficiary(true);
    setBeneficiaryMessage("");
    setBeneficiaryError(false);

    try {
      const response = await fetch(`/api/wills/${params.id}/beneficiaries`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          beneficiary_id: editingBeneficiaryId,
          first_name: editFirstName,
          last_name: editLastName,
          relationship: editRelationship,
          emails: editEmails
            .split(",")
            .map((item) => item.trim())
            .filter(Boolean),
          phones: editPhones
            .split(",")
            .map((item) => item.trim())
            .filter(Boolean),
        }),
      });
      const data = await response.json();
      if (!response.ok)
        throw new Error(data.error || "Could not update beneficiary.");

      cancelEditingBeneficiary();
      await loadBeneficiaries();
      setBeneficiaryError(false);
      setBeneficiaryMessage("Beneficiary updated successfully.");
    } catch (error) {
      setBeneficiaryError(true);
      setBeneficiaryMessage(
        error instanceof Error
          ? error.message
          : "Could not update beneficiary."
      );
    } finally {
      setSavingBeneficiary(false);
    }
  }

  async function handleDeleteBeneficiary(beneficiary: Beneficiary) {
    const confirmed = window.confirm(
      `Delete ${beneficiary.first_name} ${beneficiary.last_name}?\n\nThis will also delete their saved email addresses and phone numbers.`
    );
    if (!confirmed) return;

    setDeletingBeneficiaryId(beneficiary.beneficiary_id);
    setBeneficiaryMessage("");
    setBeneficiaryError(false);

    try {
      const response = await fetch(`/api/wills/${params.id}/beneficiaries`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ beneficiary_id: beneficiary.beneficiary_id }),
      });
      const data = await response.json();
      if (!response.ok)
        throw new Error(data.error || "Could not delete beneficiary.");

      if (editingBeneficiaryId === beneficiary.beneficiary_id) {
        cancelEditingBeneficiary();
      }
      await loadBeneficiaries();
      setBeneficiaryError(false);
      setBeneficiaryMessage("Beneficiary deleted successfully.");
    } catch (error) {
      setBeneficiaryError(true);
      setBeneficiaryMessage(
        error instanceof Error
          ? error.message
          : "Could not delete beneficiary."
      );
    } finally {
      setDeletingBeneficiaryId(null);
    }
  }

  const selectedAsset = assets.find(
    (asset) => String(asset.asset_id) === selectedAssetId
  );

  const allocatedForSelectedAsset = allocations
    .filter(
      (allocation) =>
        String(allocation.asset_id) === selectedAssetId &&
        allocation.settlement_id !== editingAllocationId
    )
    .reduce(
      (total, allocation) => total + Number(allocation.share_percentage),
      0
    );

  const remainingOwnership = selectedAsset
    ? Number(selectedAsset.ownership_percentage) - allocatedForSelectedAsset
    : 0;

  const estimatedAllocationAmount =
    selectedAsset && Number(allocationPercentage) > 0
      ? (Number(selectedAsset.estimated_value) *
          Number(allocationPercentage)) /
        100
      : 0;

  async function handleSaveAllocation() {
    if (!selectedAssetId || !selectedBeneficiaryId || !allocationPercentage) {
      setAllocationError(true);
      setAllocationMessage(
        "Please select an asset, beneficiary, and percentage."
      );
      return;
    }

    setSavingAllocation(true);
    setAllocationError(false);
    setAllocationMessage("");

    try {
      const response = await fetch(`/api/wills/${params.id}/allocations`, {
        method: editingAllocationId ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(editingAllocationId
            ? { settlement_id: editingAllocationId }
            : {}),
          asset_id: Number(selectedAssetId),
          beneficiary_id: Number(selectedBeneficiaryId),
          share_percentage: Number(allocationPercentage),
          notes: allocationNotes,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Could not save allocation.");
      }

      setAllocationMessage(data.message || "Allocation saved successfully.");
      setAllocationError(false);
      setEditingAllocationId(null);
      setSelectedBeneficiaryId("");
      setAllocationPercentage("");
      setAllocationNotes("");
      await loadAllocations();
    } catch (error) {
      setAllocationError(true);
      setAllocationMessage(
        error instanceof Error ? error.message : "Could not save allocation."
      );
    } finally {
      setSavingAllocation(false);
    }
  }

  function handleEditAllocation(allocation: Allocation) {
    setEditingAllocationId(allocation.settlement_id);
    setSelectedAssetId(String(allocation.asset_id));
    setSelectedBeneficiaryId(String(allocation.beneficiary_id));
    setAllocationPercentage(String(allocation.share_percentage));
    setAllocationNotes(allocation.notes ?? "");
    setAllocationMessage("");
    setAllocationError(false);
  }

  function handleCancelAllocationEdit() {
    setEditingAllocationId(null);
    setSelectedBeneficiaryId("");
    setAllocationPercentage("");
    setAllocationNotes("");
    setAllocationMessage("");
    setAllocationError(false);
  }

  async function handleDeleteAllocation(settlementId: number) {
    if (!window.confirm("Are you sure you want to delete this allocation?")) {
      return;
    }

    try {
      const response = await fetch(
        `/api/wills/${params.id}/allocations?settlement_id=${settlementId}`,
        { method: "DELETE" }
      );
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Could not delete allocation.");
      }

      setAllocationMessage(data.message || "Allocation deleted successfully.");
      setAllocationError(false);
      if (editingAllocationId === settlementId) {
        handleCancelAllocationEdit();
      }
      await loadAllocations();
    } catch (error) {
      setAllocationError(true);
      setAllocationMessage(
        error instanceof Error ? error.message : "Could not delete allocation."
      );
    }
  }

  const versionA = versions.find(
    (version) => version.version_id.toString() === selectedVersionA
  );
  const versionB = versions.find(
    (version) => version.version_id.toString() === selectedVersionB
  );
  const currentVersion = versions.find(
    (version) => version.version_id === will?.current_version_id
  );

  if (message) {
    return (
      <AppShell
        user={currentUser}
        title="Will Workspace"
        actions={
          <button
            type="button"
            onClick={() => router.push("/dashboard")}
            className="btn-secondary"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Dashboard
          </button>
        }
      >
        <div className="surface-card p-8 text-center">
          <p className="text-sm text-slate-600">{message}</p>
        </div>
      </AppShell>
    );
  }

  if (!will) {
    return (
      <AppShell user={currentUser} title="Will Workspace">
        <div className="surface-card p-8 text-center text-sm text-slate-500">
          Loading...
        </div>
      </AppShell>
    );
  }

  const canEdit = will.status === "DRAFT";

  return (
    <AppShell
      user={currentUser}
      title={will.will_title}
      subtitle={`Will #${will.will_id} • Created ${formatDate(will.created_at)}`}
      actions={
        <>
          <Link href="/dashboard" className="btn-secondary">
            <ArrowLeft className="h-4 w-4" />
            <span className="hidden sm:inline">Dashboard</span>
          </Link>
          {canEdit && (
            <button
              type="button"
              onClick={handleFinalize}
              disabled={
                finalizing ||
                saving ||
                savingBeneficiary ||
                addingBeneficiary
              }
              className="btn-teal"
            >
              <ShieldCheck className="h-4 w-4" />
              {finalizing ? "Finalizing..." : "Finalize Will"}
            </button>
          )}
        </>
      }
    >
      <div className="space-y-6">
        {finalizeMessage && (
          <AlertBanner
            type={finalizeError ? "error" : "success"}
            message={finalizeMessage}
            onDismiss={() => setFinalizeMessage("")}
          />
        )}

        {/* Executive Metadata Bar */}
        <div className="surface-card grid gap-4 p-5 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Document Status
            </p>
            <div className="mt-1.5">
              <StatusBadge status={will.status} />
            </div>
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Current Version
            </p>
            <p className="mt-1.5 text-sm font-semibold text-slate-900 tabular-nums">
              {currentVersion
                ? `Version ${currentVersion.version_number} (ID #${will.current_version_id})`
                : "Not set"}
            </p>
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Beneficiaries / Executors
            </p>
            <p className="mt-1.5 text-sm font-semibold text-slate-900 tabular-nums">
              {beneficiaries.length} Beneficiaries • {executors.length} Executors
            </p>
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Finalized On
            </p>
            <p className="mt-1.5 text-sm text-slate-700">
              {will.status === "FINALIZED"
                ? formatDate(currentVersion?.finalized_at ?? null)
                : "Draft — editable"}
            </p>
          </div>
        </div>

        {/* Workspace Tabs */}
        <div className="flex flex-wrap gap-1 border-b border-slate-200">
          {[
            {
              id: "document" as const,
              label: `Document & Versions (${versions.length})`,
              icon: FileText,
            },
            {
              id: "beneficiaries" as const,
              label: `Beneficiaries (${beneficiaries.length})`,
              icon: Users,
            },
            {
              id: "executors" as const,
              label: `Executors (${executors.length})`,
              icon: Gavel,
            },
            {
              id: "allocations" as const,
              label: `Asset Allocations (${allocations.length})`,
              icon: Landmark,
            },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-2 border-b-2 px-4 py-3 text-sm font-medium transition-colors ${
                  active
                    ? "border-teal-600 text-navy-900"
                    : "border-transparent text-slate-500 hover:text-slate-800"
                }`}
              >
                <Icon
                  className={`h-4 w-4 ${
                    active ? "text-teal-600" : "text-slate-400"
                  }`}
                />
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* TAB 1: DOCUMENT & VERSIONS */}
        {activeTab === "document" && (
          <div className="space-y-6">
            {/* Document Editor */}
            <section className="surface-card p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-semibold text-slate-900">
                    Will Clauses & Testamentary Content
                  </h2>
                  <p className="text-xs text-slate-500">
                    {canEdit
                      ? "Saving creates a new version and indexes the clauses into ChromaDB."
                      : "This will is finalized and locked against further edits."}
                  </p>
                </div>
                <StatusBadge status={will.status} />
              </div>

              {saveMessage && (
                <div className="mt-4">
                  <AlertBanner
                    type={saveError ? "error" : "success"}
                    message={saveMessage}
                    onDismiss={() => setSaveMessage("")}
                  />
                </div>
              )}

              <div className="mt-4 space-y-4">
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-700">
                    Will Content
                  </label>
                  <textarea
                    value={content}
                    onChange={(e) => setContent(e.target.value)}
                    disabled={!canEdit}
                    rows={10}
                    placeholder="Enter the clauses, wishes, and instructions of this will..."
                    className="input-field font-sans leading-relaxed"
                  />
                </div>

                {canEdit && (
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
                    <div className="flex-1">
                      <label className="mb-1.5 block text-xs font-medium text-slate-700">
                        Revision Notes
                      </label>
                      <input
                        value={changeNotes}
                        onChange={(e) => setChangeNotes(e.target.value)}
                        placeholder="e.g. Updated property distribution clause"
                        className="input-field"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={handleSave}
                      disabled={saving}
                      className="btn-primary shrink-0"
                    >
                      <Save className="h-4 w-4" />
                      {saving ? "Saving Version..." : "Save New Version"}
                    </button>
                  </div>
                )}
              </div>
            </section>

            {/* Version Comparison */}
            {versions.length >= 2 && (
              <section className="surface-card p-6">
                <div className="flex items-center gap-2">
                  <GitCompare className="h-4 w-4 text-teal-700" />
                  <h2 className="text-base font-semibold text-slate-900">
                    Compare Versions
                  </h2>
                </div>

                <div className="mt-4 grid gap-4 md:grid-cols-2">
                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-slate-700">
                      Version A
                    </label>
                    <select
                      value={selectedVersionA}
                      onChange={(e) => setSelectedVersionA(e.target.value)}
                      className="input-field"
                    >
                      {versions.map((v) => (
                        <option key={v.version_id} value={v.version_id}>
                          Version {v.version_number} ({v.version_status})
                        </option>
                      ))}
                    </select>
                    {versionA && (
                      <pre className="mt-3 max-h-64 overflow-auto whitespace-pre-wrap rounded-lg border border-slate-200 bg-slate-50 p-3.5 text-xs text-slate-700">
                        {versionA.content || "No content available."}
                      </pre>
                    )}
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-slate-700">
                      Version B
                    </label>
                    <select
                      value={selectedVersionB}
                      onChange={(e) => setSelectedVersionB(e.target.value)}
                      className="input-field"
                    >
                      {versions.map((v) => (
                        <option key={v.version_id} value={v.version_id}>
                          Version {v.version_number} ({v.version_status})
                        </option>
                      ))}
                    </select>
                    {versionB && (
                      <pre className="mt-3 max-h-64 overflow-auto whitespace-pre-wrap rounded-lg border border-slate-200 bg-slate-50 p-3.5 text-xs text-slate-700">
                        {versionB.content || "No content available."}
                      </pre>
                    )}
                  </div>
                </div>
              </section>
            )}

            {/* Version History */}
            <section className="surface-card overflow-hidden">
              <div className="flex items-center gap-2 border-b border-slate-200 px-6 py-4">
                <History className="h-4 w-4 text-navy-900" />
                <h2 className="text-base font-semibold text-slate-900">
                  Version History ({versions.length})
                </h2>
              </div>

              <div className="divide-y divide-slate-100">
                {versions.map((version) => (
                  <div key={version.version_id} className="p-6">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <span className="text-sm font-semibold text-slate-900">
                          Version {version.version_number}
                        </span>
                        <StatusBadge status={version.version_status} />
                        {version.version_id === will.current_version_id && (
                          <span className="rounded-full bg-navy-900 px-2.5 py-0.5 text-[11px] font-medium text-white">
                            Current
                          </span>
                        )}
                      </div>
                      <span className="text-xs text-slate-500">
                        {formatDate(version.created_at)}
                      </span>
                    </div>

                    {version.change_notes && (
                      <p className="mt-2 text-xs text-slate-600">
                        <strong>Notes:</strong> {version.change_notes}
                      </p>
                    )}

                    <details className="mt-3">
                      <summary className="cursor-pointer text-xs font-medium text-teal-700 hover:text-teal-800">
                        View version content
                      </summary>
                      <pre className="mt-2 whitespace-pre-wrap rounded-lg border border-slate-200 bg-slate-50 p-3.5 text-xs text-slate-700">
                        {version.content || "No content saved in this version."}
                      </pre>
                    </details>

                    {canEdit &&
                      version.version_id !== will.current_version_id && (
                        <button
                          type="button"
                          onClick={() => handleRestore(version)}
                          disabled={saving || !version.content?.trim()}
                          className="btn-secondary mt-3 py-1.5 text-xs"
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
                          Restore This Version
                        </button>
                      )}
                  </div>
                ))}
              </div>
            </section>
          </div>
        )}

        {/* TAB 2: BENEFICIARIES */}
        {activeTab === "beneficiaries" && (
          <div className="space-y-6">
            {beneficiaryMessage && (
              <AlertBanner
                type={beneficiaryError ? "error" : "success"}
                message={beneficiaryMessage}
                onDismiss={() => setBeneficiaryMessage("")}
              />
            )}

            {canEdit && (
              <section className="surface-card p-6">
                <h2 className="text-base font-semibold text-slate-900">
                  Add Beneficiary
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  If the email matches a registered account, they will
                  automatically see this will in their portal.
                </p>

                <form
                  onSubmit={handleAddBeneficiary}
                  className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
                >
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700">
                      First Name *
                    </label>
                    <input
                      required
                      value={firstName}
                      onChange={(e) => setFirstName(e.target.value)}
                      placeholder="Kavita"
                      className="input-field"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700">
                      Last Name *
                    </label>
                    <input
                      required
                      value={lastName}
                      onChange={(e) => setLastName(e.target.value)}
                      placeholder="Mehta"
                      className="input-field"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700">
                      Relationship *
                    </label>
                    <input
                      required
                      value={relationship}
                      onChange={(e) => setRelationship(e.target.value)}
                      placeholder="Mother / Spouse / Child"
                      className="input-field"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="mb-1 block text-xs font-medium text-slate-700">
                      Email(s) (comma-separated)
                    </label>
                    <input
                      value={emails}
                      onChange={(e) => setEmails(e.target.value)}
                      placeholder="mother@example.com"
                      className="input-field"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700">
                      Phone(s) (comma-separated)
                    </label>
                    <input
                      value={phones}
                      onChange={(e) => setPhones(e.target.value)}
                      placeholder="9876543210"
                      className="input-field"
                    />
                  </div>
                  <div className="sm:col-span-2 lg:col-span-3">
                    <button
                      type="submit"
                      disabled={addingBeneficiary}
                      className="btn-primary"
                    >
                      <Plus className="h-4 w-4" />
                      {addingBeneficiary ? "Adding..." : "Add Beneficiary"}
                    </button>
                  </div>
                </form>
              </section>
            )}

            <section className="surface-card overflow-hidden">
              <div className="border-b border-slate-200 px-6 py-4">
                <h2 className="text-base font-semibold text-slate-900">
                  Named Beneficiaries ({beneficiaries.length})
                </h2>
              </div>

              {beneficiaries.length === 0 ? (
                <div className="p-8 text-center text-sm text-slate-500">
                  No beneficiaries added yet.
                </div>
              ) : (
                <div className="divide-y divide-slate-100">
                  {beneficiaries.map((b) => (
                    <div key={b.beneficiary_id} className="p-6">
                      {editingBeneficiaryId === b.beneficiary_id ? (
                        <form
                          onSubmit={handleUpdateBeneficiary}
                          className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3"
                        >
                          <input
                            required
                            value={editFirstName}
                            onChange={(e) => setEditFirstName(e.target.value)}
                            placeholder="First name"
                            className="input-field"
                          />
                          <input
                            required
                            value={editLastName}
                            onChange={(e) => setEditLastName(e.target.value)}
                            placeholder="Last name"
                            className="input-field"
                          />
                          <input
                            required
                            value={editRelationship}
                            onChange={(e) =>
                              setEditRelationship(e.target.value)
                            }
                            placeholder="Relationship"
                            className="input-field"
                          />
                          <input
                            value={editEmails}
                            onChange={(e) => setEditEmails(e.target.value)}
                            placeholder="Emails (comma-separated)"
                            className="input-field sm:col-span-2"
                          />
                          <input
                            value={editPhones}
                            onChange={(e) => setEditPhones(e.target.value)}
                            placeholder="Phones (comma-separated)"
                            className="input-field"
                          />
                          <div className="flex gap-2 sm:col-span-2 lg:col-span-3">
                            <button
                              type="submit"
                              disabled={savingBeneficiary}
                              className="btn-teal py-1.5 text-xs"
                            >
                              {savingBeneficiary ? "Saving..." : "Save Changes"}
                            </button>
                            <button
                              type="button"
                              onClick={cancelEditingBeneficiary}
                              className="btn-secondary py-1.5 text-xs"
                            >
                              Cancel
                            </button>
                          </div>
                        </form>
                      ) : (
                        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <h3 className="text-sm font-semibold text-slate-900">
                                {b.first_name} {b.last_name}
                              </h3>
                              <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
                                {b.relationship}
                              </span>
                              {b.user_id && (
                                <span className="inline-flex items-center gap-1 rounded-full bg-teal-50 px-2 py-0.5 text-[11px] font-medium text-teal-800">
                                  <CheckCircle2 className="h-3 w-3" />
                                  Account Linked
                                </span>
                              )}
                            </div>
                            <div className="mt-1.5 flex flex-wrap gap-4 text-xs text-slate-500">
                              <span className="inline-flex items-center gap-1">
                                <Mail className="h-3.5 w-3.5 text-slate-400" />
                                {b.emails.length > 0
                                  ? b.emails.join(", ")
                                  : "No email"}
                              </span>
                              <span className="inline-flex items-center gap-1">
                                <Phone className="h-3.5 w-3.5 text-slate-400" />
                                {b.phones.length > 0
                                  ? b.phones.join(", ")
                                  : "No phone"}
                              </span>
                            </div>
                          </div>

                          {canEdit && (
                            <div className="flex gap-2">
                              <button
                                type="button"
                                onClick={() => startEditingBeneficiary(b)}
                                className="btn-secondary py-1.5 text-xs"
                              >
                                <Pencil className="h-3.5 w-3.5" />
                                Edit
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteBeneficiary(b)}
                                disabled={
                                  deletingBeneficiaryId === b.beneficiary_id
                                }
                                className="btn-danger py-1.5 text-xs"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                                Delete
                              </button>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}

        {/* TAB 3: EXECUTORS */}
        {activeTab === "executors" && (
          <div className="space-y-6">
            {executorMessage && (
              <AlertBanner
                type={executorError ? "error" : "success"}
                message={executorMessage}
                onDismiss={() => setExecutorMessage("")}
              />
            )}

            {canEdit && (
              <section className="surface-card p-6">
                <h2 className="text-base font-semibold text-slate-900">
                  Appoint Executor
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Executors appointed by email can accept/decline and review
                  claims once the will is finalized.
                </p>

                <form
                  onSubmit={handleAddExecutor}
                  className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
                >
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700">
                      Executor Name *
                    </label>
                    <input
                      required
                      value={executorName}
                      onChange={(e) => setExecutorName(e.target.value)}
                      placeholder="Vikram Sharma"
                      className="input-field"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700">
                      Role
                    </label>
                    <input
                      value={executorRole}
                      onChange={(e) => setExecutorRole(e.target.value)}
                      placeholder="Primary Executor"
                      className="input-field"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700">
                      Appointment Date
                    </label>
                    <input
                      type="date"
                      value={appointmentDate}
                      onChange={(e) => setAppointmentDate(e.target.value)}
                      className="input-field"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="mb-1 block text-xs font-medium text-slate-700">
                      Executor Email *
                    </label>
                    <input
                      required
                      type="email"
                      value={executorEmail}
                      onChange={(e) => setExecutorEmail(e.target.value)}
                      placeholder="executor@example.com"
                      className="input-field"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700">
                      Phone
                    </label>
                    <input
                      value={executorPhone}
                      onChange={(e) => setExecutorPhone(e.target.value)}
                      placeholder="9876543210"
                      className="input-field"
                    />
                  </div>
                  <div className="sm:col-span-2 lg:col-span-3">
                    <button
                      type="submit"
                      disabled={addingExecutor}
                      className="btn-primary"
                    >
                      <Plus className="h-4 w-4" />
                      {addingExecutor ? "Appointing..." : "Appoint Executor"}
                    </button>
                  </div>
                </form>
              </section>
            )}

            <section className="surface-card overflow-hidden">
              <div className="border-b border-slate-200 px-6 py-4">
                <h2 className="text-base font-semibold text-slate-900">
                  Appointed Executors ({executors.length})
                </h2>
              </div>

              {executors.length === 0 ? (
                <div className="p-8 text-center text-sm text-slate-500">
                  No executors appointed yet.
                </div>
              ) : (
                <div className="divide-y divide-slate-100">
                  {executors.map((ex) => (
                    <div
                      key={ex.executor_id}
                      className="flex flex-col justify-between gap-4 p-6 sm:flex-row sm:items-center"
                    >
                      <div>
                        <div className="flex flex-wrap items-center gap-2.5">
                          <h3 className="text-sm font-semibold text-slate-900">
                            {ex.executor_name}
                          </h3>
                          <span className="rounded bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600">
                            {ex.executor_role}
                          </span>
                          <StatusBadge status={ex.status} />
                        </div>
                        <div className="mt-1.5 flex flex-wrap gap-4 text-xs text-slate-500">
                          <span className="inline-flex items-center gap-1">
                            <Mail className="h-3.5 w-3.5 text-slate-400" />
                            {ex.emails.join(", ") || "No email"}
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <Phone className="h-3.5 w-3.5 text-slate-400" />
                            {ex.phones.join(", ") || "No phone"}
                          </span>
                          {ex.appointment_date && (
                            <span className="inline-flex items-center gap-1">
                              <Calendar className="h-3.5 w-3.5 text-slate-400" />
                              {String(ex.appointment_date).slice(0, 10)}
                            </span>
                          )}
                        </div>
                      </div>

                      {canEdit && (
                        <button
                          type="button"
                          onClick={() => handleDeleteExecutor(ex.executor_id)}
                          className="btn-danger py-1.5 text-xs"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Remove
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}

        {/* TAB 4: ASSET ALLOCATIONS */}
        {activeTab === "allocations" && (
          <div className="space-y-6">
            {allocationMessage && (
              <AlertBanner
                type={allocationError ? "error" : "success"}
                message={allocationMessage}
                onDismiss={() => setAllocationMessage("")}
              />
            )}

            {canEdit && (
              <section className="surface-card p-6">
                <h2 className="text-base font-semibold text-slate-900">
                  {editingAllocationId
                    ? "Edit Asset Allocation"
                    : "Allocate Asset Share"}
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  MySQL triggers automatically compute estimated amount and
                  prevent allocations exceeding your owned percentage.
                </p>

                <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700">
                      Asset *
                    </label>
                    <select
                      value={selectedAssetId}
                      onChange={(e) => setSelectedAssetId(e.target.value)}
                      className="input-field"
                    >
                      <option value="">Select asset...</option>
                      {assets.map((a) => (
                        <option key={a.asset_id} value={a.asset_id}>
                          {a.asset_name} ({a.ownership_percentage}% owned)
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700">
                      Beneficiary *
                    </label>
                    <select
                      value={selectedBeneficiaryId}
                      onChange={(e) => setSelectedBeneficiaryId(e.target.value)}
                      className="input-field"
                    >
                      <option value="">Select beneficiary...</option>
                      {beneficiaries.map((b) => (
                        <option
                          key={b.beneficiary_id}
                          value={b.beneficiary_id}
                        >
                          {b.first_name} {b.last_name} ({b.relationship})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700">
                      Share Percentage (%) *
                    </label>
                    <input
                      type="number"
                      min="0.01"
                      max="100"
                      step="0.01"
                      value={allocationPercentage}
                      onChange={(e) => setAllocationPercentage(e.target.value)}
                      placeholder="e.g. 50"
                      className="input-field"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700">
                      Notes
                    </label>
                    <input
                      value={allocationNotes}
                      onChange={(e) => setAllocationNotes(e.target.value)}
                      placeholder="Optional settlement notes"
                      className="input-field"
                    />
                  </div>
                </div>

                {selectedAsset && (
                  <div className="mt-4 flex flex-wrap gap-6 rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-600 tabular-nums">
                    <span>
                      Remaining Available:{" "}
                      <strong className="text-slate-900">
                        {remainingOwnership.toFixed(2)}%
                      </strong>
                    </span>
                    <span>
                      Estimated Share Value:{" "}
                      <strong className="text-teal-700">
                        ₹
                        {estimatedAllocationAmount.toLocaleString("en-IN", {
                          maximumFractionDigits: 2,
                        })}
                      </strong>
                    </span>
                  </div>
                )}

                <div className="mt-4 flex flex-wrap gap-3">
                  <button
                    type="button"
                    onClick={handleSaveAllocation}
                    disabled={savingAllocation}
                    className="btn-primary"
                  >
                    <Plus className="h-4 w-4" />
                    {savingAllocation
                      ? "Saving..."
                      : editingAllocationId
                        ? "Update Allocation"
                        : "Add Allocation"}
                  </button>
                  {editingAllocationId && (
                    <button
                      type="button"
                      onClick={handleCancelAllocationEdit}
                      className="btn-secondary"
                    >
                      Cancel Edit
                    </button>
                  )}
                </div>
              </section>
            )}

            <section className="surface-card overflow-hidden">
              <div className="border-b border-slate-200 px-6 py-4">
                <h2 className="text-base font-semibold text-slate-900">
                  Recorded Bequest Allocations ({allocations.length})
                </h2>
              </div>

              {allocations.length === 0 ? (
                <div className="p-8 text-center text-sm text-slate-500">
                  No asset allocations recorded for this will version yet.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                      <tr>
                        <th className="px-4 py-3">Asset</th>
                        <th className="px-4 py-3">Beneficiary</th>
                        <th className="px-4 py-3">Share</th>
                        <th className="px-4 py-3">Estimated Amount</th>
                        <th className="px-4 py-3">Status</th>
                        {canEdit && (
                          <th className="px-4 py-3 text-right">Actions</th>
                        )}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {allocations.map((al) => (
                        <tr
                          key={al.settlement_id}
                          className="hover:bg-slate-50/70"
                        >
                          <td className="px-4 py-3 font-medium text-slate-900">
                            {al.asset_name}
                          </td>
                          <td className="px-4 py-3 text-slate-700">
                            {al.first_name} {al.last_name}{" "}
                            <span className="text-xs text-slate-400">
                              ({al.relationship})
                            </span>
                          </td>
                          <td className="px-4 py-3 font-semibold text-slate-900 tabular-nums">
                            {al.share_percentage}%
                          </td>
                          <td className="px-4 py-3 font-semibold text-teal-700 tabular-nums">
                            ₹{Number(al.estimated_amount).toLocaleString("en-IN")}
                          </td>
                          <td className="px-4 py-3">
                            <StatusBadge status={al.settlement_status} />
                          </td>
                          {canEdit && (
                            <td className="px-4 py-3">
                              <div className="flex justify-end gap-2">
                                <button
                                  type="button"
                                  onClick={() => handleEditAllocation(al)}
                                  className="btn-secondary py-1 text-xs"
                                >
                                  Edit
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleDeleteAllocation(al.settlement_id)
                                  }
                                  className="btn-danger py-1 text-xs"
                                >
                                  Delete
                                </button>
                              </div>
                            </td>
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </div>
        )}
      </div>
    </AppShell>
  );
}
