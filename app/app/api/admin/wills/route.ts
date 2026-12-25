import { NextResponse } from "next/server";
import pool from "@/lib/db";
import { getSession } from "@/lib/auth";

export async function POST(req: Request) {
  const session = await getSession();
  if (!session || session.role !== "ADMIN") {
    return NextResponse.json({ error: "Access denied. Admin role required." }, { status: 403 });
  }

  try {
    const body = await req.json();
    const willId = Number(body.will_id);
    const newStatus = String(body.status ?? "").toUpperCase();

    if (!Number.isSafeInteger(willId) || willId <= 0) {
      return NextResponse.json({ error: "Invalid will ID." }, { status: 400 });
    }

    if (!["DRAFT", "PENDING_REVIEW", "FINALIZED", "REVOKED"].includes(newStatus)) {
      return NextResponse.json({ error: "Invalid status value." }, { status: 400 });
    }

    await pool.execute(
      `UPDATE WILL SET status = ? WHERE will_id = ?`,
      [newStatus, willId]
    );

    return NextResponse.json({ message: `Will #${willId} status updated to ${newStatus}.` });
  } catch (error) {
    console.error("Admin will update error:", error);
    return NextResponse.json({ error: "Could not update will status." }, { status: 500 });
  }
}
