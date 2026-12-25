import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import pool from "@/lib/db";
import { RowDataPacket } from "mysql2";

const VECTOR_URL = process.env.VECTOR_SERVICE_URL || "http://127.0.0.1:8000";
const VECTOR_TOKEN = process.env.VECTOR_API_TOKEN || "";

export async function POST(req: Request) {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "Please log in." }, { status: 401 });

  try {
    const body = await req.json().catch(() => ({}));
    const targetWillId = body.will_id ? Number(body.will_id) : null;

    let sql = `
      SELECT
        w.will_id,
        w.user_id,
        w.will_title,
        v.version_id,
        v.version_number,
        v.content_summary,
        v.change_notes
      FROM WILL w
      JOIN WILL_VERSION v ON v.version_id = w.current_version_id
    `;
    const params: (string | number)[] = [];

    if (targetWillId) {
      if (user.role !== "ADMIN") {
        sql += ` WHERE w.will_id = ? AND w.user_id = ?`;
        params.push(targetWillId, user.userId);
      } else {
        sql += ` WHERE w.will_id = ?`;
        params.push(targetWillId);
      }
    } else {
      if (user.role !== "ADMIN") {
        sql += ` WHERE w.user_id = ?`;
        params.push(user.userId);
      }
    }

    const [rows] = await pool.execute<RowDataPacket[]>(sql, params);

    let indexedCount = 0;
    const errors: string[] = [];

    for (const row of rows) {
      const willContent = row.content_summary || `Will: ${row.will_title} (Version ${row.version_number})`;
      try {
        const res = await fetch(`${VECTOR_URL}/index_will`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${VECTOR_TOKEN}`,
          },
          body: JSON.stringify({
            will_id: row.will_id,
            version_id: row.version_id,
            title: row.will_title,
            content: willContent,
            user_id: row.user_id,
          }),
        });

        if (res.ok) {
          indexedCount++;
        } else {
          const err = await res.text();
          errors.push(`Will #${row.will_id}: ${err}`);
        }
      } catch (err) {
        errors.push(`Will #${row.will_id}: ${err instanceof Error ? err.message : String(err)}`);
      }
    }

    return NextResponse.json({
      message: `Indexed ${indexedCount} will(s) into ChromaDB vector store.`,
      total_found: rows.length,
      indexed_count: indexedCount,
      errors: errors.length > 0 ? errors : undefined,
    });
  } catch (error) {
    console.error("Vector sync error:", error);
    return NextResponse.json({ error: "Could not sync wills with ChromaDB." }, { status: 500 });
  }
}
