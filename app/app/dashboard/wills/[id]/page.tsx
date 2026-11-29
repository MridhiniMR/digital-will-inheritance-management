
"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";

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

export default function WillDetailsPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();

  const [will, setWill] = useState<Will | null>(null);
  const [versions, setVersions] = useState<Version[]>([]);
  const [beneficiaries, setBeneficiaries] = useState<Beneficiary[]>([]);
  // Asset allocation state
  const [assets, setAssets] = useState<Asset[]>([]);
  const [allocations, setAllocations] = useState<Allocation[]>([]);
  const [selectedAssetId, setSelectedAssetId] = useState("");
  const [selectedBeneficiaryId, setSelectedBeneficiaryId] = useState("");
  const [allocationPercentage, setAllocationPercentage] = useState("");
  const [allocationNotes, setAllocationNotes] = useState("");
  const [allocationMessage, setAllocationMessage] = useState("");
  const [allocationError, setAllocationError] = useState(false);
  const [savingAllocation, setSavingAllocation] = useState(false);
  const [editingAllocationId, setEditingAllocationId] = useState<number | null>(null);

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
  const [editingBeneficiaryId, setEditingBeneficiaryId] = useState<number | null>(null);
  const [editFirstName, setEditFirstName] = useState("");
  const [editLastName, setEditLastName] = useState("");
  const [editRelationship, setEditRelationship] = useState("");
  const [editEmails, setEditEmails] = useState("");
  const [editPhones, setEditPhones] = useState("");
  const [savingBeneficiary, setSavingBeneficiary] = useState(false);
  const [deletingBeneficiaryId, setDeletingBeneficiaryId] = useState<number | null>(null);



  async function loadBeneficiaries() {
    try {
      const response = await fetch(
        `/api/wills/${params.id}/beneficiaries`
      );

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
    const response = await fetch(
      `/api/wills/${params.id}/allocations`
    );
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
      const response = await fetch(`/api/wills/${params.id}`);
      const data = await response.json();

      if (!response.ok) {
        setMessage(data.error || "Could not load will details.");
        return;
      }

      const loadedVersions: Version[] = data.versions ?? [];

      setWill(data.will);
      setVersions(loadedVersions);
      setContent(data.content ?? "");

      setSelectedVersionA(
        loadedVersions[0]?.version_id.toString() ?? ""
      );

      setSelectedVersionB(
        loadedVersions[1]?.version_id.toString() ?? ""
      );

      setMessage("");

      await Promise.all([
      loadBeneficiaries(),
      loadAssets(),
      loadAllocations()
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

  async function saveVersion(
    versionContent: string,
    notes: string
  ) {
    const response = await fetch(`/api/wills/${params.id}`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        content: versionContent,
        changeNotes: notes
      })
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
        error instanceof Error
          ? error.message
          : "Could not save changes."
      );
    } finally {
      setSaving(false);
    }
  }

  // Finalize the current draft will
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
      const response = await fetch(
        `/api/wills/${params.id}/finalize`,
        {
          method: "POST"
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.message || "Could not finalize this will."
        );
      }

      await loadWill();

      setFinalizeError(false);
      setFinalizeMessage(
        "Will finalized successfully. Editing is now disabled."
      );
    } catch (error) {
      setFinalizeError(true);
      setFinalizeMessage(
        error instanceof Error
          ? error.message
          : "Could not finalize this will."
      );
    } finally {
      setFinalizing(false);
    }
  }

  async function handleRestore(version: Version) {
    if (!will || will.status !== "DRAFT") return;

    if (!version.content?.trim()) {
      setSaveError(true);
      setSaveMessage(
        "This version has no saved content to restore."
      );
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
        `Version ${version.version_number} restored successfully. ` +
        `A new Version ${data.version_number} was created.`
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
      const response = await fetch(
        `/api/wills/${params.id}/beneficiaries`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            first_name: firstName,
            last_name: lastName,
            relationship,
            emails: emailList,
            phones: phoneList
          })
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.error || "Could not add beneficiary."
        );
      }

      setFirstName("");
      setLastName("");
      setRelationship("");
      setEmails("");
      setPhones("");

      await loadBeneficiaries();

      setBeneficiaryError(false);
      setBeneficiaryMessage(
        "Beneficiary added successfully."
      );
    } catch (error) {
      setBeneficiaryError(true);
      setBeneficiaryMessage(
        error instanceof Error
          ? error.message
          : "Could not add beneficiary."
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
          emails: editEmails.split(",").map((item) => item.trim()).filter(Boolean),
          phones: editPhones.split(",").map((item) => item.trim()).filter(Boolean)
        })
      });

      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not update beneficiary.");

      cancelEditingBeneficiary();
      await loadBeneficiaries();
      setBeneficiaryError(false);
      setBeneficiaryMessage("Beneficiary updated successfully.");
    } catch (error) {
      setBeneficiaryError(true);
      setBeneficiaryMessage(
        error instanceof Error ? error.message : "Could not update beneficiary."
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
        body: JSON.stringify({ beneficiary_id: beneficiary.beneficiary_id })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not delete beneficiary.");

      if (editingBeneficiaryId === beneficiary.beneficiary_id) {
        cancelEditingBeneficiary();
      }
      await loadBeneficiaries();
      setBeneficiaryError(false);
      setBeneficiaryMessage("Beneficiary deleted successfully.");
    } catch (error) {
      setBeneficiaryError(true);
      setBeneficiaryMessage(
        error instanceof Error ? error.message : "Could not delete beneficiary."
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
    setAllocationMessage("Please select an asset, beneficiary, and percentage.");
    return;
  }

  setSavingAllocation(true);
  setAllocationError(false);
  setAllocationMessage("");

  try {
    const response = await fetch(
      `/api/wills/${params.id}/allocations`,
      {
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
      }
    );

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
      <main>
        <h1>Will Details</h1>
        <div className="card">
          <p>{message}</p>
          <button onClick={() => router.push("/dashboard")}>
            Back to Dashboard
          </button>
        </div>
      </main>
    );
  }

  if (!will) {
    return <main><p>Loading...</p></main>;
  }

  const canEdit = will.status === "DRAFT";

  return (
    <main>
      <button
        type="button"
        onClick={() => router.push("/dashboard")}
      >
        ← Back to Dashboard
      </button>

      <h1>{will.will_title}</h1>

      {/* Will Information */}
      <div className="card">
        <h2>Will Information</h2>

        <p><strong>Will ID:</strong> {will.will_id}</p>
        <p><strong>Title:</strong> {will.will_title}</p>
        <p><strong>Status:</strong> {will.status}</p>
        <p><strong>Created:</strong> {formatDate(will.created_at)}</p>
        <p>
          <strong>Current Version ID:</strong>{" "}
          {will.current_version_id ?? "Not available"}
        </p>

        {will.status === "FINALIZED" && (
          <p>
            <strong>Finalized On:</strong>{" "}
            {formatDate(currentVersion?.finalized_at ?? null)}
          </p>
        )}

        {canEdit && (
          <div style={{ marginTop: "20px" }}>
            <p>
              Review your will and beneficiaries before finalizing.
              Finalization will lock this will against further changes.
            </p>

            <button
              type="button"
              onClick={handleFinalize}
              disabled={finalizing || saving || savingBeneficiary || addingBeneficiary}
              style={{
                backgroundColor: "#15803d",
                color: "white",
                padding: "10px 18px",
                border: "none",
                borderRadius: "6px",
                cursor: finalizing ? "not-allowed" : "pointer"
              }}
            >
              {finalizing ? "Finalizing..." : "Finalize Will"}
            </button>
          </div>
        )}

        {finalizeMessage && (
          <p
            role="status"
            style={{
              marginTop: "12px",
              color: finalizeError ? "red" : "green"
            }}
          >
            {finalizeMessage}
          </p>
        )}

        {!canEdit && (
          <p style={{ marginTop: "12px", color: "green" }}>
            This will has been finalized. Editing and beneficiary
            modifications are disabled.
          </p>
        )}
      </div>

      {/* Will Content */}
      <div className="card">
        <h2>Will Content</h2>

        {canEdit ? (
          <>
            <p>
              Edit your will below. Every save creates a new version
              and preserves your previous versions.
            </p>

            <label htmlFor="will-content">
              Will Content
            </label>

            <textarea
              id="will-content"
              value={content}
              onChange={(e) => setContent(e.target.value)}
              rows={12}
              placeholder="Write the contents of your will here..."
              style={{
                width: "100%",
                padding: "12px",
                marginTop: "8px",
                marginBottom: "16px",
                border: "1px solid #ccc",
                borderRadius: "6px",
                fontSize: "15px",
                resize: "vertical"
              }}
            />

            <label htmlFor="change-notes">
              Change Notes
            </label>

            <input
              id="change-notes"
              type="text"
              value={changeNotes}
              onChange={(e) => setChangeNotes(e.target.value)}
              maxLength={500}
              placeholder="Describe what you changed (optional)"
              style={{
                display: "block",
                width: "100%",
                padding: "10px",
                marginTop: "8px",
                marginBottom: "16px",
                border: "1px solid #ccc",
                borderRadius: "6px"
              }}
            />

            <button
              type="button"
              onClick={handleSave}
              disabled={saving}
            >
              {saving ? "Saving..." : "Save Changes"}
            </button>
          </>
        ) : (
          <>
            <p>
              This will is currently {will.status}.
              Editing is unavailable.
            </p>

            <pre
              style={{
                whiteSpace: "pre-wrap",
                overflowWrap: "anywhere"
              }}
            >
              {content || "No content available for this version."}
            </pre>
          </>
        )}

        {saveMessage && (
          <p
            style={{
              marginTop: "12px",
              color: saveError ? "red" : "green"
            }}
          >
            {saveMessage}
          </p>
        )}
      </div>

      {/* Beneficiary Management */}
      <div className="card">
        <h2>Beneficiary Management</h2>

        <p>
          Manage the people who will receive assets or benefits
          under this will.
        </p>

        <h3>Beneficiary List</h3>

        {beneficiaryMessage && (
          <p
            style={{
              color: beneficiaryError ? "red" : "green"
            }}
          >
            {beneficiaryMessage}
          </p>
        )}

        {beneficiaries.length === 0 ? (
          <p>No beneficiaries added yet.</p>
        ) : (
          <div>
            {beneficiaries.map((beneficiary) => (
              <div
                key={beneficiary.beneficiary_id}
                style={{
                  border: "1px solid #ccc",
                  borderRadius: "8px",
                  padding: "16px",
                  marginBottom: "14px"
                }}
              >
                <h3>
                  {beneficiary.first_name} {beneficiary.last_name}
                </h3>

                <p>
                  <strong>Beneficiary ID:</strong>{" "}
                  {beneficiary.beneficiary_id}
                </p>

                <p>
                  <strong>Relationship:</strong>{" "}
                  {beneficiary.relationship}
                </p>

                <p>
                  <strong>Email addresses:</strong>
                </p>

                {beneficiary.emails.length > 0 ? (
                  <ul>
                    {beneficiary.emails.map((email) => (
                      <li key={email}>{email}</li>
                    ))}
                  </ul>
                ) : (
                  <p>No email addresses added.</p>
                )}

                <p>
                  <strong>Phone numbers:</strong>
                </p>

                {beneficiary.phones.length > 0 ? (
                  <ul>
                    {beneficiary.phones.map((phone) => (
                      <li key={phone}>{phone}</li>
                    ))}
                  </ul>
                ) : (
                  <p>No phone numbers added.</p>
                )}

                <p>
                  <strong>Added:</strong>{" "}
                  {formatDate(beneficiary.created_at)}
                </p>

                {canEdit && (
                  <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
                    <button
                      type="button"
                      onClick={() => startEditingBeneficiary(beneficiary)}
                      disabled={savingBeneficiary || deletingBeneficiaryId !== null}
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteBeneficiary(beneficiary)}
                      disabled={deletingBeneficiaryId !== null || savingBeneficiary}
                      style={{ backgroundColor: "#b91c1c", color: "white" }}
                    >
                      {deletingBeneficiaryId === beneficiary.beneficiary_id ? "Deleting..." : "Delete"}
                    </button>
                  </div>
                )}

                {editingBeneficiaryId === beneficiary.beneficiary_id && (
                  <form onSubmit={handleUpdateBeneficiary} style={{ marginTop: "16px" }}>
                    <h4>Edit Beneficiary</h4>
                    <label htmlFor={`edit-first-${beneficiary.beneficiary_id}`}>First Name</label>
                    <input id={`edit-first-${beneficiary.beneficiary_id}`} value={editFirstName} onChange={(e) => setEditFirstName(e.target.value)} maxLength={80} required style={{ display: "block", width: "100%", padding: "10px", margin: "8px 0 14px", border: "1px solid #ccc", borderRadius: "6px" }} />

                    <label htmlFor={`edit-last-${beneficiary.beneficiary_id}`}>Last Name</label>
                    <input id={`edit-last-${beneficiary.beneficiary_id}`} value={editLastName} onChange={(e) => setEditLastName(e.target.value)} maxLength={80} required style={{ display: "block", width: "100%", padding: "10px", margin: "8px 0 14px", border: "1px solid #ccc", borderRadius: "6px" }} />

                    <label htmlFor={`edit-relationship-${beneficiary.beneficiary_id}`}>Relationship</label>
                    <input id={`edit-relationship-${beneficiary.beneficiary_id}`} value={editRelationship} onChange={(e) => setEditRelationship(e.target.value)} maxLength={60} required style={{ display: "block", width: "100%", padding: "10px", margin: "8px 0 14px", border: "1px solid #ccc", borderRadius: "6px" }} />

                    <label htmlFor={`edit-emails-${beneficiary.beneficiary_id}`}>Email Addresses (comma-separated)</label>
                    <input id={`edit-emails-${beneficiary.beneficiary_id}`} value={editEmails} onChange={(e) => setEditEmails(e.target.value)} placeholder="email@example.com, another@example.com" style={{ display: "block", width: "100%", padding: "10px", margin: "8px 0 14px", border: "1px solid #ccc", borderRadius: "6px" }} />

                    <label htmlFor={`edit-phones-${beneficiary.beneficiary_id}`}>Phone Numbers (comma-separated)</label>
                    <input id={`edit-phones-${beneficiary.beneficiary_id}`} value={editPhones} onChange={(e) => setEditPhones(e.target.value)} placeholder="9876543210, 9876543211" style={{ display: "block", width: "100%", padding: "10px", margin: "8px 0 14px", border: "1px solid #ccc", borderRadius: "6px" }} />

                    <button type="submit" disabled={savingBeneficiary}>
                      {savingBeneficiary ? "Saving..." : "Save Changes"}
                    </button>
                    <button type="button" onClick={cancelEditingBeneficiary} disabled={savingBeneficiary} style={{ marginLeft: "8px" }}>
                      Cancel
                    </button>
                  </form>
                )}
              </div>
            ))}
          </div>
        )}

        <hr />

        <h3>Add New Beneficiary</h3>

        {canEdit ? (
          <form onSubmit={handleAddBeneficiary}>
            <label htmlFor="beneficiary-first-name">
              First Name
            </label>

            <input
              id="beneficiary-first-name"
              type="text"
              value={firstName}
              onChange={(e) => setFirstName(e.target.value)}
              maxLength={80}
              required
              placeholder="Enter first name"
              style={{
                display: "block",
                width: "100%",
                padding: "10px",
                margin: "8px 0 16px",
                border: "1px solid #ccc",
                borderRadius: "6px"
              }}
            />

            <label htmlFor="beneficiary-last-name">
              Last Name
            </label>

            <input
              id="beneficiary-last-name"
              type="text"
              value={lastName}
              onChange={(e) => setLastName(e.target.value)}
              maxLength={80}
              required
              placeholder="Enter last name"
              style={{
                display: "block",
                width: "100%",
                padding: "10px",
                margin: "8px 0 16px",
                border: "1px solid #ccc",
                borderRadius: "6px"
              }}
            />

            <label htmlFor="beneficiary-relationship">
              Relationship
            </label>

            <input
              id="beneficiary-relationship"
              type="text"
              value={relationship}
              onChange={(e) => setRelationship(e.target.value)}
              maxLength={60}
              required
              placeholder="Example: Brother, Sister, Parent"
              style={{
                display: "block",
                width: "100%",
                padding: "10px",
                margin: "8px 0 16px",
                border: "1px solid #ccc",
                borderRadius: "6px"
              }}
            />

            <label htmlFor="beneficiary-emails">
              Email Addresses
            </label>

            <input
              id="beneficiary-emails"
              type="text"
              value={emails}
              onChange={(e) => setEmails(e.target.value)}
              placeholder="Enter emails separated by commas"
              style={{
                display: "block",
                width: "100%",
                padding: "10px",
                margin: "8px 0 16px",
                border: "1px solid #ccc",
                borderRadius: "6px"
              }}
            />

            <label htmlFor="beneficiary-phones">
              Phone Numbers
            </label>

            <input
              id="beneficiary-phones"
              type="text"
              value={phones}
              onChange={(e) => setPhones(e.target.value)}
              placeholder="Enter phone numbers separated by commas"
              style={{
                display: "block",
                width: "100%",
                padding: "10px",
                margin: "8px 0 16px",
                border: "1px solid #ccc",
                borderRadius: "6px"
              }}
            />

            <button
              type="submit"
              disabled={addingBeneficiary}
            >
              {addingBeneficiary
                ? "Adding Beneficiary..."
                : "Add Beneficiary"}
            </button>
          </form>
        ) : (
          <p>
            This will is {will.status}. Adding beneficiaries is unavailable.
          </p>
        )}
      </div>
      {/* Asset Allocation */}
<section
  style={{
    marginTop: "24px",
    padding: "24px",
    border: "1px solid #ddd",
    borderRadius: "8px",
  }}
>
  <h2>Asset Allocation</h2>
  <p>Allocate your assets among the beneficiaries of this will.</p>

  {canEdit && (
    <div style={{ marginTop: "16px" }}>
      <label>Choose Asset</label>
      <select
        value={selectedAssetId}
        onChange={(e) => setSelectedAssetId(e.target.value)}
        style={{ display: "block", width: "100%", padding: "8px", marginBottom: "12px" }}
      >
        <option value="">Select an asset</option>
        {assets.map((asset) => (
          <option key={asset.asset_id} value={asset.asset_id}>
            {asset.asset_name}
          </option>
        ))}
      </select>

      {selectedAsset && (
        <div style={{ marginBottom: "12px" }}>
          <p>Type: {selectedAsset.asset_type}</p>
          <p>
            Estimated value:{" "}
            {Number(selectedAsset.estimated_value).toLocaleString("en-IN", {
              style: "currency",
              currency: "INR",
            })}
          </p>
          <p>Ownership: {selectedAsset.ownership_percentage}%</p>
          <p>Already allocated: {allocatedForSelectedAsset}%</p>
          <p>Remaining ownership: {remainingOwnership}%</p>
        </div>
      )}

      <label>Choose Beneficiary</label>
      <select
        value={selectedBeneficiaryId}
        onChange={(e) => setSelectedBeneficiaryId(e.target.value)}
        style={{ display: "block", width: "100%", padding: "8px", marginBottom: "12px" }}
      >
        <option value="">Select a beneficiary</option>
        {beneficiaries.map((beneficiary) => (
          <option
            key={beneficiary.beneficiary_id}
            value={beneficiary.beneficiary_id}
          >
            {beneficiary.first_name} {beneficiary.last_name} (
            {beneficiary.relationship})
          </option>
        ))}
      </select>

      <label>Allocation Percentage (%)</label>
      <input
        type="number"
        min="0.01"
        max={remainingOwnership}
        step="0.01"
        value={allocationPercentage}
        onChange={(e) => setAllocationPercentage(e.target.value)}
        placeholder="Enter percentage"
        style={{ display: "block", width: "100%", padding: "8px", marginBottom: "12px" }}
      />

      {selectedAsset && Number(allocationPercentage) > 0 && (
        <p>
          Estimated allocation amount:{" "}
          {estimatedAllocationAmount.toLocaleString("en-IN", {
            style: "currency",
            currency: "INR",
          })}
        </p>
      )}

      <label>Notes (optional)</label>
      <textarea
        value={allocationNotes}
        onChange={(e) => setAllocationNotes(e.target.value)}
        rows={3}
        placeholder="Add allocation notes"
        style={{ display: "block", width: "100%", padding: "8px", marginBottom: "12px" }}
      />

      {allocationMessage && (
        <p style={{ color: allocationError ? "red" : "green" }}>
          {allocationMessage}
        </p>
      )}

      <button
        onClick={handleSaveAllocation}
        disabled={savingAllocation}
        style={{ padding: "10px 16px", marginRight: "8px" }}
      >
        {savingAllocation
          ? "Saving..."
          : editingAllocationId
            ? "Update Allocation"
            : "Save Allocation"}
      </button>

      {editingAllocationId !== null && (
        <button onClick={handleCancelAllocationEdit} type="button">
          Cancel Edit
        </button>
      )}

      {assets.length === 0 && (
        <p>You have no assets yet. Add an asset before creating an allocation.</p>
      )}

      {beneficiaries.length === 0 && (
        <p>Add a beneficiary to this will before creating an allocation.</p>
      )}
    </div>
  )}

  <h3 style={{ marginTop: "24px" }}>Current Allocations</h3>

  {allocations.length === 0 ? (
    <p>No allocations have been added to this will yet.</p>
  ) : (
    <div style={{ overflowX: "auto" }}>
      <table style={{ width: "100%", borderCollapse: "collapse" }}>
        <thead>
          <tr>
            <th style={{ padding: "8px", textAlign: "left" }}>Beneficiary</th>
            <th style={{ padding: "8px", textAlign: "left" }}>Asset</th>
            <th style={{ padding: "8px", textAlign: "left" }}>Share</th>
            <th style={{ padding: "8px", textAlign: "left" }}>Estimated Amount</th>
            <th style={{ padding: "8px", textAlign: "left" }}>Status</th>
            {canEdit && <th style={{ padding: "8px" }}>Actions</th>}
          </tr>
        </thead>
        <tbody>
          {allocations.map((allocation) => (
            <tr key={allocation.settlement_id}>
              <td style={{ padding: "8px", borderTop: "1px solid #ddd" }}>
                {allocation.first_name} {allocation.last_name}
              </td>
              <td style={{ padding: "8px", borderTop: "1px solid #ddd" }}>
                {allocation.asset_name}
              </td>
              <td style={{ padding: "8px", borderTop: "1px solid #ddd" }}>
                {allocation.share_percentage}%
              </td>
              <td style={{ padding: "8px", borderTop: "1px solid #ddd" }}>
                {Number(allocation.estimated_amount).toLocaleString("en-IN", {
                  style: "currency",
                  currency: "INR",
                })}
              </td>
              <td style={{ padding: "8px", borderTop: "1px solid #ddd" }}>
                {allocation.settlement_status}
              </td>
              {canEdit && (
                <td style={{ padding: "8px", borderTop: "1px solid #ddd" }}>
                  <button
                    onClick={() => handleEditAllocation(allocation)}
                    style={{ marginRight: "8px" }}
                  >
                    Edit
                  </button>
                  <button
                    onClick={() =>
                      handleDeleteAllocation(allocation.settlement_id)
                    }
                  >
                    Delete
                  </button>
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )}
</section>
      {/* Compare Versions */}
      <div className="card">
        <h2>Compare Versions</h2>

        <p>
          Select two versions to view their saved content side by side.
        </p>

        <label htmlFor="version-a">First Version</label>

        <select
          id="version-a"
          value={selectedVersionA}
          onChange={(e) => setSelectedVersionA(e.target.value)}
          style={{
            display: "block",
            width: "100%",
            padding: "10px",
            margin: "8px 0 16px"
          }}
        >
          <option value="">Select a version</option>
          {versions.map((version) => (
            <option
              key={version.version_id}
              value={version.version_id}
            >
              Version {version.version_number}
            </option>
          ))}
        </select>

        <label htmlFor="version-b">Second Version</label>

        <select
          id="version-b"
          value={selectedVersionB}
          onChange={(e) => setSelectedVersionB(e.target.value)}
          style={{
            display: "block",
            width: "100%",
            padding: "10px",
            margin: "8px 0 16px"
          }}
        >
          <option value="">Select a version</option>
          {versions.map((version) => (
            <option
              key={version.version_id}
              value={version.version_id}
            >
              Version {version.version_number}
            </option>
          ))}
        </select>

        {versionA && versionB ? (
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(250px, 1fr))",
              gap: "16px"
            }}
          >
            <div>
              <h3>Version {versionA.version_number}</h3>
              <pre
                style={{
                  whiteSpace: "pre-wrap",
                  overflowWrap: "anywhere",
                  padding: "12px",
                  border: "1px solid #ccc",
                  borderRadius: "6px",
                  minHeight: "120px"
                }}
              >
                {versionA.content || "No content available."}
              </pre>
            </div>

            <div>
              <h3>Version {versionB.version_number}</h3>
              <pre
                style={{
                  whiteSpace: "pre-wrap",
                  overflowWrap: "anywhere",
                  padding: "12px",
                  border: "1px solid #ccc",
                  borderRadius: "6px",
                  minHeight: "120px"
                }}
              >
                {versionB.content || "No content available."}
              </pre>
            </div>
          </div>
        ) : (
          <p>Select two versions to compare their contents.</p>
        )}
      </div>

      {/* Version History */}
      <div className="card">
        <h2>Version History</h2>

        {versions.length === 0 ? (
          <p>No versions available for this will.</p>
        ) : (
          <ul>
            {versions.map((version) => (
              <li key={version.version_id}>
                <h3>Version {version.version_number}</h3>

                <p>
                  <strong>Version ID:</strong> {version.version_id}
                </p>

                <p>
                  <strong>Status:</strong> {version.version_status}
                </p>

                <p>
                  <strong>Created:</strong>{" "}
                  {formatDate(version.created_at)}
                </p>

                <p>
                  <strong>Summary:</strong>{" "}
                  {version.content_summary || "No summary available"}
                </p>

                <p>
                  <strong>Change Notes:</strong>{" "}
                  {version.change_notes || "No change notes"}
                </p>

                <p>
                  <strong>Finalized:</strong>{" "}
                  {formatDate(version.finalized_at)}
                </p>

                <details>
                  <summary>View this version's content</summary>
                  <pre
                    style={{
                      whiteSpace: "pre-wrap",
                      overflowWrap: "anywhere"
                    }}
                  >
                    {version.content || "No content saved in this version."}
                  </pre>
                </details>

                {canEdit &&
                  version.version_id !== will.current_version_id && (
                    <button
                      type="button"
                      onClick={() => handleRestore(version)}
                      disabled={saving || !version.content?.trim()}
                      style={{ marginTop: "10px" }}
                    >
                      Restore This Version
                    </button>
                  )}

                <hr />
              </li>
            ))}
          </ul>
        )}
      </div>
    </main>
  );
}
