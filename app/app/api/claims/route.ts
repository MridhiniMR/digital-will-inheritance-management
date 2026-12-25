import { NextResponse } from "next/server";
import pool from "@/lib/db";
import { getSession } from "@/lib/auth";
import { RowDataPacket, ResultSetHeader } from "mysql2";

export async function GET() {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "Please log in." }, { status: 401 });

  try {
    const [claims] = await pool.execute<RowDataPacket[]>(
      `SELECT
         ic.claim_id,
         ic.settlement_id,
         ic.beneficiary_id,
         ic.claim_date,
         ic.claimed_amount,
         ic.claim_status,
         ic.remarks,
         ic.reviewed_at,
         w.will_id,
         w.will_title,
         w.status AS will_status,
         CONCAT(u.first_name, ' ', u.last_name) AS testator_name,
         a.asset_name,
         a.asset_type,
         bs.share_percentage,
         bs.estimated_amount
       FROM INHERITANCE_CLAIM ic
       JOIN BEQUEST_SETTLEMENT bs ON bs.settlement_id = ic.settlement_id
       JOIN BENEFICIARY b ON b.beneficiary_id = ic.beneficiary_id
       LEFT JOIN BENEFICIARY_EMAIL be ON be.beneficiary_id = b.beneficiary_id
       JOIN WILL_VERSION v ON v.version_id = bs.version_id
       JOIN WILL w ON w.will_id = v.will_id
       JOIN \`USER\` u ON u.user_id = w.user_id
       JOIN ASSET a ON a.asset_id = bs.asset_id
       WHERE b.user_id = ? OR LOWER(be.email) = LOWER(?)
       ORDER BY ic.claim_id DESC`,
      [user.userId, user.email]
    );

    return NextResponse.json({ claims });
  } catch (error) {
    console.error("Claims GET error:", error);
    return NextResponse.json({ error: "Could not retrieve claims." }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "Please log in." }, { status: 401 });

  try {
    const body = await req.json();
    const settlementId = Number(body.settlement_id);
    const claimedAmount = body.claimed_amount !== undefined && body.claimed_amount !== null && body.claimed_amount !== ""
      ? Number(body.claimed_amount)
      : null;
    const remarks = body.remarks ? String(body.remarks).trim().slice(0, 500) : null;

    if (!Number.isSafeInteger(settlementId) || settlementId <= 0) {
      return NextResponse.json({ error: "Invalid settlement ID." }, { status: 400 });
    }
    if (claimedAmount !== null && (!Number.isFinite(claimedAmount) || claimedAmount < 0)) {
      return NextResponse.json({ error: "Claimed amount cannot be negative." }, { status: 400 });
    }

    // Check that settlement belongs to this user as a beneficiary, and will is FINALIZED
    const [settlements] = await pool.execute<RowDataPacket[]>(
      `SELECT
         bs.settlement_id,
         bs.beneficiary_id,
         bs.estimated_amount,
         w.status AS will_status
       FROM BEQUEST_SETTLEMENT bs
       JOIN BENEFICIARY b ON b.beneficiary_id = bs.beneficiary_id
       LEFT JOIN BENEFICIARY_EMAIL be ON be.beneficiary_id = b.beneficiary_id
       JOIN WILL_VERSION v ON v.version_id = bs.version_id
       JOIN WILL w ON w.will_id = v.will_id
       WHERE bs.settlement_id = ?
         AND (b.user_id = ? OR LOWER(be.email) = LOWER(?))`,
      [settlementId, user.userId, user.email]
    );

    if (settlements.length === 0) {
      return NextResponse.json(
        { error: "Settlement allocation not found or not allocated to your account." },
        { status: 404 }
      );
    }

    const settlement = settlements[0];

    if (settlement.will_status !== "FINALIZED") {
      return NextResponse.json(
        { error: "Inheritance claims can only be submitted for FINALIZED wills." },
        { status: 400 }
      );
    }

    // Check if there is already an active claim for this settlement
    const [existingClaims] = await pool.execute<RowDataPacket[]>(
      `SELECT claim_id, claim_status
       FROM INHERITANCE_CLAIM
       WHERE settlement_id = ? AND claim_status IN ('SUBMITTED', 'UNDER_REVIEW', 'APPROVED', 'PAID')`,
      [settlementId]
    );

    if (existingClaims.length > 0) {
      return NextResponse.json(
        { error: "A claim has already been submitted for this bequest settlement." },
        { status: 409 }
      );
    }

    const finalClaimAmount = claimedAmount !== null ? claimedAmount : settlement.estimated_amount;

    const [ins] = await pool.execute<ResultSetHeader>(
      `INSERT INTO INHERITANCE_CLAIM
       (settlement_id, beneficiary_id, claim_date, claimed_amount, claim_status, remarks)
       VALUES (?, ?, CURRENT_DATE, ?, 'SUBMITTED', ?)`,
      [settlementId, settlement.beneficiary_id, finalClaimAmount, remarks]
    );

    // Update settlement status to IN_PROGRESS
    await pool.execute(
      `UPDATE BEQUEST_SETTLEMENT SET settlement_status = 'IN_PROGRESS' WHERE settlement_id = ?`,
      [settlementId]
    );

    return NextResponse.json(
      {
        message: "Inheritance claim submitted successfully.",
        claim_id: ins.insertId,
      },
      { status: 201 }
    );
  } catch (error: unknown) {
    console.error("Claims POST error:", error);
    const dbErr = error as { sqlState?: string; message?: string };
    if (dbErr.sqlState === "45000") {
      return NextResponse.json({ error: dbErr.message || "Constraint validation failed." }, { status: 400 });
    }
    return NextResponse.json({ error: "Could not submit inheritance claim." }, { status: 500 });
  }
}
