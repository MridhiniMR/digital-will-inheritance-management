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
    const claimId = Number(body.claim_id);
    const claimStatus = String(body.claim_status ?? "").toUpperCase();
    const remarks = body.remarks ? String(body.remarks).trim().slice(0, 500) : null;

    if (!Number.isSafeInteger(claimId) || claimId <= 0) {
      return NextResponse.json({ error: "Invalid claim ID." }, { status: 400 });
    }

    if (!["SUBMITTED", "UNDER_REVIEW", "APPROVED", "REJECTED", "PAID"].includes(claimStatus)) {
      return NextResponse.json({ error: "Invalid claim status value." }, { status: 400 });
    }

    // Update claim - trg_claim_review_timestamp will set reviewed_at = CURRENT_TIMESTAMP
    await pool.execute(
      `UPDATE INHERITANCE_CLAIM SET claim_status = ?, remarks = ? WHERE claim_id = ?`,
      [claimStatus, remarks, claimId]
    );

    if (claimStatus === "APPROVED" || claimStatus === "PAID") {
      await pool.execute(
        `UPDATE BEQUEST_SETTLEMENT bs
         JOIN INHERITANCE_CLAIM ic ON ic.settlement_id = bs.settlement_id
         SET bs.settlement_status = 'COMPLETED', bs.settlement_date = CURRENT_DATE
         WHERE ic.claim_id = ?`,
        [claimId]
      );
    }

    return NextResponse.json({ message: `Claim #${claimId} status updated to ${claimStatus}.` });
  } catch (error) {
    console.error("Admin claim update error:", error);
    return NextResponse.json({ error: "Could not update claim." }, { status: 500 });
  }
}
