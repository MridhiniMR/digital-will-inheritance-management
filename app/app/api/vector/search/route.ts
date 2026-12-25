import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import pool from "@/lib/db";
import { RowDataPacket } from "mysql2";

const VECTOR_URL = process.env.VECTOR_SERVICE_URL || "http://127.0.0.1:8000";
const VECTOR_TOKEN = process.env.VECTOR_API_TOKEN || "";

type VectorSearchResult = {
  note_id: string;
  text: string;
  metadata: {
    will_id: number;
    title?: string;
    version_id?: number;
    user_id?: number;
  };
  distance: number;
  similarity_score: number;
};

export async function GET(request: Request) {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "Please log in." }, { status: 401 });

  const { searchParams } = new URL(request.url);
  const q = searchParams.get("q")?.trim();
  const willIdParam = searchParams.get("will_id");

  if (!q) {
    return NextResponse.json({ error: "Search query 'q' cannot be empty." }, { status: 400 });
  }

  try {
    // 1. Fetch authorized will IDs for this user from MySQL
    let allowedWillIds: Set<number> = new Set();

    if (user.role === "ADMIN") {
      // Admin is authorized for all wills
      allowedWillIds = new Set(); // Empty set denotes no restriction for admin
    } else {
      // Normal user: Wills they own
      const [ownedRows] = await pool.execute<RowDataPacket[]>(
        `SELECT will_id FROM WILL WHERE user_id = ?`,
        [user.userId]
      );
      // Wills where they are a beneficiary
      const [beneficiaryRows] = await pool.execute<RowDataPacket[]>(
        `SELECT DISTINCT b.will_id
         FROM BENEFICIARY b
         LEFT JOIN BENEFICIARY_EMAIL be ON be.beneficiary_id = b.beneficiary_id
         WHERE b.user_id = ? OR LOWER(be.email) = LOWER(?)`,
        [user.userId, user.email]
      );
      // Wills where they are an executor
      const [executorRows] = await pool.execute<RowDataPacket[]>(
        `SELECT DISTINCT we.will_id
         FROM WILL_EXECUTOR we
         JOIN EXECUTOR_EMAIL ee ON ee.executor_id = we.executor_id
         WHERE LOWER(ee.email) = LOWER(?)`,
        [user.email]
      );

      for (const r of ownedRows) allowedWillIds.add(Number(r.will_id));
      for (const r of beneficiaryRows) allowedWillIds.add(Number(r.will_id));
      for (const r of executorRows) allowedWillIds.add(Number(r.will_id));
    }

    // If specific will_id was requested, check permission
    let targetWillId: number | null = null;
    if (willIdParam) {
      targetWillId = Number(willIdParam);
      if (user.role !== "ADMIN" && !allowedWillIds.has(targetWillId)) {
        return NextResponse.json({ error: "Access denied to search within this will." }, { status: 403 });
      }
    }

    // 2. Query vector service
    let searchUrl = `${VECTOR_URL}/search?q=${encodeURIComponent(q)}&limit=10`;
    if (targetWillId !== null) {
      searchUrl += `&will_id=${targetWillId}`;
    }

    const response = await fetch(searchUrl, {
      headers: {
        Authorization: `Bearer ${VECTOR_TOKEN}`,
      },
    });

    if (!response.ok) {
      const errData = await response.json().catch(() => ({}));
      return NextResponse.json(
        { error: errData.detail || "Vector service unavailable. Is it running?" },
        { status: response.status }
      );
    }

    const data = await response.json();
    const rawResults: VectorSearchResult[] = data.results || [];

    // 3. Security filtering: Enforce authorization against MySQL records
    const authorizedResults =
      user.role === "ADMIN"
        ? rawResults
        : rawResults.filter((item) => {
            const wId = Number(item.metadata?.will_id);
            return allowedWillIds.has(wId);
          });

    return NextResponse.json({
      query: q,
      total_found: authorizedResults.length,
      results: authorizedResults,
    });
  } catch (error) {
    console.error("Vector search API error:", error);
    return NextResponse.json(
      { error: "Could not connect to ChromaDB vector service. Please verify it is running on port 8000." },
      { status: 503 }
    );
  }
}
