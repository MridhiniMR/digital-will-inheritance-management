
"use client";

import { useEffect, useState } from "react";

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
};

export default function AssetsPage() {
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
      const response = await fetch("/api/assets");
      const data = await response.json();

      if (!response.ok) {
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
      total + Number(asset.estimated_value || 0) *
        (Number(asset.ownership_percentage || 0) / 100),
    0
  );

  return (
    <main className="mx-auto max-w-6xl p-6">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900">
          Asset Management
        </h1>
        <p className="mt-2 text-gray-600">
          Manage your properties, investments, vehicles and other assets.
        </p>
      </div>

      <div className="mb-8 grid gap-4 sm:grid-cols-2">
        <div className="rounded-xl border bg-white p-5 shadow-sm">
          <p className="text-sm text-gray-500">Total Assets</p>
          <p className="mt-2 text-3xl font-bold text-gray-900">
            {assets.length}
          </p>
        </div>

        <div className="rounded-xl border bg-white p-5 shadow-sm">
          <p className="text-sm text-gray-500">
            Estimated Owned Value
          </p>
          <p className="mt-2 text-3xl font-bold text-gray-900">
            ₹{totalValue.toLocaleString("en-IN", {
              maximumFractionDigits: 2,
            })}
          </p>
        </div>
      </div>

      <section className="mb-8 rounded-xl border bg-white p-6 shadow-sm">
        <h2 className="mb-5 text-xl font-semibold text-gray-900">
          {editingId ? "Edit Asset" : "Add New Asset"}
        </h2>

        {message && (
          <p className="mb-4 rounded-lg bg-green-50 p-3 text-sm text-green-700">
            {message}
          </p>
        )}

        {error && (
          <p className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">
            {error}
          </p>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-sm font-medium">
                Asset Name *
              </label>
              <input
                required
                name="asset_name"
                value={form.asset_name}
                onChange={handleChange}
                maxLength={150}
                placeholder="e.g. Family Apartment"
                className="w-full rounded-lg border p-3"
              />
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium">
                Asset Type *
              </label>
              <select
                name="asset_type"
                value={form.asset_type}
                onChange={handleChange}
                className="w-full rounded-lg border p-3"
              >
                {ASSET_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {type.replaceAll("_", " ")}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium">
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
                className="w-full rounded-lg border p-3"
              />
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium">
                Location
              </label>
              <input
                name="location"
                value={form.location}
                onChange={handleChange}
                placeholder="e.g. Bangalore"
                className="w-full rounded-lg border p-3"
              />
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium">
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
                className="w-full rounded-lg border p-3"
              />
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium">
                Ownership Type *
              </label>
              <input
                required
                name="ownership_type"
                value={form.ownership_type}
                onChange={handleChange}
                maxLength={50}
                placeholder="e.g. SOLE or JOINT"
                className="w-full rounded-lg border p-3"
              />
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium">
                Acquisition Date
              </label>
              <input
                type="date"
                name="acquisition_date"
                value={form.acquisition_date}
                onChange={handleChange}
                className="w-full rounded-lg border p-3"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium">
              Description
            </label>
            <textarea
              name="description"
              value={form.description}
              onChange={handleChange}
              rows={3}
              placeholder="Additional details about this asset"
              className="w-full rounded-lg border p-3"
            />
          </div>

          <div className="flex flex-wrap gap-3">
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-blue-600 px-5 py-3 font-medium text-white hover:bg-blue-700 disabled:opacity-50"
            >
              {saving
                ? "Saving..."
                : editingId
                  ? "Update Asset"
                  : "Add Asset"}
            </button>

            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="rounded-lg border px-5 py-3 hover:bg-gray-50"
              >
                Cancel Edit
              </button>
            )}
          </div>
        </form>
      </section>

      <section className="rounded-xl border bg-white p-6 shadow-sm">
        <h2 className="mb-5 text-xl font-semibold text-gray-900">
          My Assets
        </h2>

        {loading ? (
          <p className="text-gray-500">Loading assets...</p>
        ) : assets.length === 0 ? (
          <p className="rounded-lg bg-gray-50 p-6 text-center text-gray-600">
            No assets found. Add your first asset using the form above.
          </p>
        ) : (
          <div className="space-y-4">
            {assets.map((asset) => (
              <div
                key={asset.asset_id}
                className="rounded-lg border p-5"
              >
                <div className="flex flex-col justify-between gap-4 sm:flex-row">
                  <div>
                    <h3 className="text-lg font-semibold text-gray-900">
                      {asset.asset_name}
                    </h3>
                    <p className="mt-1 text-sm text-gray-500">
                      {asset.asset_type.replaceAll("_", " ")}
                    </p>
                    {asset.description && (
                      <p className="mt-2 text-sm text-gray-700">
                        {asset.description}
                      </p>
                    )}
                    {asset.location && (
                      <p className="mt-2 text-sm text-gray-600">
                        Location: {asset.location}
                      </p>
                    )}
                    <p className="mt-2 text-sm text-gray-600">
                      Ownership: {asset.ownership_percentage}% (
                      {asset.ownership_type})
                    </p>
                  </div>

                  <div className="sm:text-right">
                    <p className="text-lg font-bold text-gray-900">
                      {asset.estimated_value === null
                        ? "Value not provided"
                        : `₹${Number(asset.estimated_value).toLocaleString(
                            "en-IN"
                          )}`}
                    </p>
                    <div className="mt-3 flex gap-2 sm:justify-end">
                      <button
                        onClick={() => startEditing(asset)}
                        className="rounded-lg border px-4 py-2 text-sm hover:bg-gray-50"
                      >
                        Edit
                      </button>
                      <button
                        onClick={() => handleDelete(asset)}
                        className="rounded-lg bg-red-600 px-4 py-2 text-sm text-white hover:bg-red-700"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
