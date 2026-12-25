"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Landmark,
  IndianRupee,
  Plus,
  Pencil,
  Trash2,
  MapPin,
  FileCheck2,
  ArrowLeft,
} from "lucide-react";
import { AppShell, ShellUser } from "@/components/AppShell";
import { MetricCard } from "@/components/MetricCard";
import { AlertBanner } from "@/components/AlertBanner";

type Asset = {
  asset_id: number;
  asset_name: string;
  asset_type: string;
  description: string | null;
  estimated_value: number | null;
  location: string | null;
  acquisition_date: string | null;
  ownership_percentage: number;
  ownership_type: string;
  documents?: string[];
};

const ASSET_TYPES = [
  "PROPERTY",
  "BANK_ACCOUNT",
  "INVESTMENT",
  "VEHICLE",
  "JEWELLERY",
  "OTHER",
];

const emptyForm = {
  asset_name: "",
  asset_type: "PROPERTY",
  description: "",
  estimated_value: "",
  location: "",
  acquisition_date: "",
  ownership_percentage: "100",
  ownership_type: "SOLE",
  document_reference: "",
};

export default function AssetsPage() {
  const [user, setUser] = useState<ShellUser | null>(null);
  const [assets, setAssets] = useState<Asset[]>([]);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function loadAssets() {
    setLoading(true);
    setError("");

    try {
      const [meRes, assetsRes] = await Promise.all([
        fetch("/api/auth/me"),
        fetch("/api/assets"),
      ]);
      if (meRes.ok) {
        const meData = await meRes.json();
        setUser(meData.user ?? null);
      }

      const data = await assetsRes.json();
      if (!assetsRes.ok) {
        throw new Error(data.message || "Failed to load assets.");
      }
      setAssets(data.assets || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load assets.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAssets();
  }, []);

  function handleChange(
    event: React.ChangeEvent<
      HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
    >
  ) {
    const { name, value } = event.target;
    setForm((previous) => ({ ...previous, [name]: value }));
  }

  function resetForm() {
    setForm(emptyForm);
    setEditingId(null);
  }

  function startEditing(asset: Asset) {
    setEditingId(asset.asset_id);
    setForm({
      asset_name: asset.asset_name,
      asset_type: asset.asset_type,
      description: asset.description || "",
      estimated_value:
        asset.estimated_value === null ? "" : String(asset.estimated_value),
      location: asset.location || "",
      acquisition_date: asset.acquisition_date
        ? asset.acquisition_date.slice(0, 10)
        : "",
      ownership_percentage: String(asset.ownership_percentage),
      ownership_type: asset.ownership_type,
      document_reference: asset.documents?.[0] || "",
    });
    setMessage("");
    setError("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setMessage("");
    setError("");

    const payload = {
      ...form,
      estimated_value:
        form.estimated_value === "" ? null : Number(form.estimated_value),
      ownership_percentage: Number(form.ownership_percentage),
    };

    try {
      const response = await fetch("/api/assets", {
        method: editingId ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          editingId ? { ...payload, asset_id: editingId } : payload
        ),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.message || "Unable to save asset.");
      }

      setMessage(
        editingId ? "Asset updated successfully." : "Asset added successfully."
      );
      resetForm();
      await loadAssets();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to save asset.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(asset: Asset) {
    const confirmed = window.confirm(
      `Are you sure you want to delete "${asset.asset_name}"?`
    );
    if (!confirmed) return;

    setMessage("");
    setError("");

    try {
      const response = await fetch(
        `/api/assets?asset_id=${asset.asset_id}`,
        { method: "DELETE" }
      );
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.message || "Unable to delete asset.");
      }
      setMessage("Asset deleted successfully.");
      await loadAssets();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to delete asset.");
    }
  }

  const totalValue = assets.reduce(
    (total, asset) =>
      total +
      Number(asset.estimated_value || 0) *
        (Number(asset.ownership_percentage || 0) / 100),
    0
  );

  return (
    <AppShell
      user={user}
      title="Asset & Ownership Registry"
      subtitle="Catalog properties, accounts, investments, and supporting deed references."
      actions={
        <Link href="/dashboard" className="btn-secondary">
          <ArrowLeft className="h-4 w-4" />
          Back to Overview
        </Link>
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

        <div className="grid gap-4 sm:grid-cols-2">
          <MetricCard
            label="Registered Assets"
            value={assets.length}
            icon={Landmark}
            accent="navy"
            subtext="Linked to your ownership ledger"
          />
          <MetricCard
            label="Estimated Owned Value"
            value={`₹${totalValue.toLocaleString("en-IN", {
              maximumFractionDigits: 2,
            })}`}
            icon={IndianRupee}
            accent="teal"
            subtext="Weighted by your ownership percentage"
          />
        </div>

        {/* Add / Edit Form */}
        <section className="surface-card p-6">
          <h2 className="text-base font-semibold text-slate-900">
            {editingId ? "Edit Asset Record" : "Register New Asset"}
          </h2>
          <p className="mt-0.5 text-sm text-slate-500">
            Database triggers enforce that combined ownership across all owners
            cannot exceed 100%.
          </p>

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700">
                  Asset Name *
                </label>
                <input
                  required
                  name="asset_name"
                  value={form.asset_name}
                  onChange={handleChange}
                  maxLength={150}
                  placeholder="e.g. Family Apartment"
                  className="input-field"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700">
                  Asset Type *
                </label>
                <select
                  name="asset_type"
                  value={form.asset_type}
                  onChange={handleChange}
                  className="input-field"
                >
                  {ASSET_TYPES.map((type) => (
                    <option key={type} value={type}>
                      {type.replaceAll("_", " ")}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700">
                  Estimated Value (₹)
                </label>
                <input
                  type="number"
                  name="estimated_value"
                  value={form.estimated_value}
                  onChange={handleChange}
                  min="0"
                  step="0.01"
                  placeholder="e.g. 5000000"
                  className="input-field"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700">
                  Location
                </label>
                <input
                  name="location"
                  value={form.location}
                  onChange={handleChange}
                  placeholder="e.g. Bengaluru"
                  className="input-field"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700">
                  Ownership Percentage *
                </label>
                <input
                  required
                  type="number"
                  name="ownership_percentage"
                  value={form.ownership_percentage}
                  onChange={handleChange}
                  min="0.01"
                  max="100"
                  step="0.01"
                  className="input-field"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700">
                  Ownership Type *
                </label>
                <input
                  required
                  name="ownership_type"
                  value={form.ownership_type}
                  onChange={handleChange}
                  maxLength={50}
                  placeholder="SOLE or JOINT"
                  className="input-field"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700">
                  Acquisition Date
                </label>
                <input
                  type="date"
                  name="acquisition_date"
                  value={form.acquisition_date}
                  onChange={handleChange}
                  className="input-field"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="mb-1.5 block text-xs font-medium text-slate-700">
                  Document Reference
                </label>
                <input
                  name="document_reference"
                  value={form.document_reference}
                  onChange={handleChange}
                  maxLength={255}
                  placeholder="e.g. DEED-2024-001 or Account Ref"
                  className="input-field"
                />
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700">
                Description
              </label>
              <textarea
                name="description"
                value={form.description}
                onChange={handleChange}
                rows={2}
                placeholder="Additional details about this asset"
                className="input-field"
              />
            </div>

            <div className="flex flex-wrap gap-3 pt-1">
              <button
                type="submit"
                disabled={saving}
                className="btn-primary"
              >
                <Plus className="h-4 w-4" />
                {saving
                  ? "Saving..."
                  : editingId
                    ? "Update Asset"
                    : "Register Asset"}
              </button>

              {editingId && (
                <button
                  type="button"
                  onClick={resetForm}
                  className="btn-secondary"
                >
                  Cancel Edit
                </button>
              )}
            </div>
          </form>
        </section>

        {/* Assets List */}
        <section className="surface-card overflow-hidden">
          <div className="border-b border-slate-200 px-6 py-4">
            <h2 className="text-base font-semibold text-slate-900">
              My Registered Assets ({assets.length})
            </h2>
          </div>

          <div className="p-6">
            {loading ? (
              <p className="text-sm text-slate-500">Loading assets...</p>
            ) : assets.length === 0 ? (
              <div className="rounded-xl bg-slate-50 p-8 text-center">
                <Landmark className="mx-auto h-8 w-8 text-slate-300" />
                <p className="mt-2 text-sm font-medium text-slate-700">
                  No assets registered yet
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Add your first asset using the form above to allocate shares
                  in your wills.
                </p>
              </div>
            ) : (
              <div className="grid gap-4 md:grid-cols-2">
                {assets.map((asset) => (
                  <div
                    key={asset.asset_id}
                    className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 shadow-sm transition-shadow hover:shadow-md"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <span className="inline-block rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-slate-600">
                            {asset.asset_type.replaceAll("_", " ")}
                          </span>
                          <h3 className="mt-1.5 text-base font-semibold text-slate-900">
                            {asset.asset_name}
                          </h3>
                        </div>
                        <p className="text-right text-base font-semibold text-navy-900 tabular-nums">
                          {asset.estimated_value === null
                            ? "—"
                            : `₹${Number(asset.estimated_value).toLocaleString("en-IN")}`}
                        </p>
                      </div>

                      {asset.description && (
                        <p className="mt-2 text-xs leading-relaxed text-slate-600">
                          {asset.description}
                        </p>
                      )}

                      <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-slate-500">
                        <span>
                          Ownership:{" "}
                          <strong className="text-slate-800">
                            {asset.ownership_percentage}% ({asset.ownership_type})
                          </strong>
                        </span>
                        {asset.location && (
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="h-3.5 w-3.5 text-slate-400" />
                            {asset.location}
                          </span>
                        )}
                        {asset.documents && asset.documents.length > 0 && (
                          <span className="inline-flex items-center gap-1 text-teal-700">
                            <FileCheck2 className="h-3.5 w-3.5" />
                            {asset.documents.join(", ")}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="mt-4 flex items-center justify-end gap-2 border-t border-slate-100 pt-3">
                      <button
                        type="button"
                        onClick={() => startEditing(asset)}
                        className="btn-secondary py-1.5 text-xs"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(asset)}
                        className="btn-danger py-1.5 text-xs"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Delete
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      </div>
    </AppShell>
  );
}
