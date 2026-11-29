
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

type Will = {
  will_id: number;
  will_title: string;
  status: string;
  current_version_id: number | null;
};

export default function DashboardPage() {
  const [wills, setWills] = useState<Will[]>([]);
  const [title, setTitle] = useState("");
  const [message, setMessage] = useState("Loading...");
  const [creating, setCreating] = useState(false);

  async function load() {
    try {
      const response = await fetch("/api/wills");
      const data = await response.json();

      if (response.ok) {
        setWills(data.wills ?? []);
        setMessage("");
      } else {
        setMessage(data.error || "Please log in.");
      }
    } catch {
      setMessage("Could not connect to the server.");
    }
  }

  useEffect(() => {
    void load();
  }, []);

  async function create(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setCreating(true);
    setMessage("");

    try {
      const response = await fetch("/api/wills", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title }),
      });

      const data = await response.json();
      setMessage(data.message || data.error || "Done.");

      if (response.ok) {
        setTitle("");
        await load();
      }
    } catch {
      setMessage("Could not create the will. Please try again.");
    } finally {
      setCreating(false);
    }
  }

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    window.location.href = "/login";
  }

  return (
    <main>
      <h1>Dashboard</h1>

      <div className="card">
        <h2>Quick Navigation</h2>

        <p>
          <Link
            href="/dashboard/assets"
            style={{
              color: "#2563eb",
              textDecoration: "underline",
              fontWeight: "bold",
            }}
          >
            Manage My Assets →
          </Link>
        </p>
      </div>

      <div className="card">
        <h2>Create a will draft</h2>

        <form onSubmit={create}>
          <label>
            Will title
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={150}
              required
            />
          </label>

          <button type="submit" disabled={creating}>
            {creating ? "Creating..." : "Create draft"}
          </button>
        </form>

        <p>{message}</p>
      </div>

      <div className="card">
        <h2>Your wills</h2>

        {wills.length === 0 ? (
          <p>No wills yet, or please log in.</p>
        ) : (
          <ul>
            {wills.map((will) => (
              <li key={will.will_id}>
                <a
                  href={`/dashboard/wills/${will.will_id}`}
                  style={{
                    color: "#2563eb",
                    textDecoration: "underline",
                    cursor: "pointer",
                  }}
                >
                  {will.will_title}
                </a>
                {" — "}
                {will.status}
                {" (ID "}
                {will.will_id}
                {")"}
              </li>
            ))}
          </ul>
        )}

        <button type="button" onClick={logout}>
          Log out
        </button>
      </div>
    </main>
  );
}
