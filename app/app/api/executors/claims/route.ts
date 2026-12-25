import { NextResponse } from "next/server";
import pool from "@/lib/db";
import { getSession } from "@/lib/auth";
import { RowDataPacket } from "mysql2";

export async function GET() {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "Please log in." }, { status: 401 });

  try {
    let sql = "";
    let params: (string | number)[] = [];

    if (user.role === "ADMIN") {
      sql = `
        SELECT
          ic.claim_id,
          ic.claim_date,
          ic.claim_status,
          ic.claimed_amount,
          ic.remarks,
          ic.reviewed_at,
          w.will_id,
          w.will_title,
          w.status AS will_status,
          CONCAT(b.first_name, ' ', b.last_name) AS beneficiary_name,
          bs.settlement_id,
          bs.share_percentage,
          bs.estimated_amount,
          a.asset_name,
          a.asset_type
        FROM INHERITANCE_CLAIM ic
        JOIN BEQUEST_SETTLEMENT bs ON bs.settlement_id = ic.settlement_id
        JOIN BENEFICIARY b ON b.beneficiary_id = ic.beneficiary_id
        JOIN WILL_VERSION v ON v.version_id = bs.version_id
        JOIN WILL w ON w.will_id = v.will_id
        JOIN ASSET a ON a.asset_id = bs.asset_id
        ORDER BY ic.claim_id DESC
      `;
    } else {
      sql = `
        SELECT
          ic.claim_id,
          ic.claim_date,
          ic.claim_status,
          ic.claimed_amount,
          ic.remarks,
          ic.reviewed_at,
          w.will_id,
          w.will_title,
          w.status AS will_status,
          CONCAT(b.first_name, ' ', b.last_name) AS beneficiary_name,
          bs.settlement_id,
          bs.share_percentage,
          bs.estimated_amount,
          a.asset_name,
          a.asset_type
        FROM INHERITANCE_CLAIM ic
        JOIN BEQUEST_SETTLEMENT bs ON bs.settlement_id = ic.settlement_id
        JOIN BENEFICIARY b ON b.beneficiary_id = ic.beneficiary_id
        JOIN WILL_VERSION v ON v.version_id = bs.version_id
        JOIN WILL w ON w.will_id = v.will_id
        JOIN ASSET a ON a.asset_id = bs.asset_id
        JOIN WILL_EXECUTOR we ON we.will_id = w.will_id
        JOIN EXECUTOR_EMAIL ee ON ee.executor_id = we.executor_id
        WHERE LOWER(ee.email) = LOWER(?)
          AND we.status = 'ACCEPTED'
        ORDER BY ic.claim_id DESC
      `;
      params = [user.email];
    }

    const [rows] = await pool.execute<RowDataPacket[]>(sql, params);
    return NextResponse.json({ claims: rows });
  } catch (error) {
    console.error("Executor claims GET error:", error);
    return NextResponse.json({ error: "Could not retrieve claims." }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "Please log in." }, { status: 401 });

  try {
    const body = await req.json();
    const claimId = Number(body.claim_id);
    const claimStatus = String(body.claim_status ?? "").toUpperCase();
    const remarks = body.remarks ? String(body.remarks).trim().slice(0, 500) : null;

    if (!Number.isSafeInteger(claimId) || claimId <= 0) {
      return NextResponse.json({ error: "Invalid claim ID." }, { status: 400 });
    }
    if (!["UNDER_REVIEW", "APPROVED", "REJECTED", "PAID"].includes(claimStatus)) {
      return NextResponse.json({ error: "Invalid claim status." }, { status: 400 });
    }

    // Check authorization: must be ADMIN or an ACCEPTED executor of the will
    if (user.role !== "ADMIN") {
      const [authRows] = await pool.execute<RowDataPacket[]>(
        `SELECT ic.claim_id
         FROM INHERITANCE_CLAIM ic
         JOIN BEQUEST_SETTLEMENT bs ON bs.settlement_id = ic.settlement_id
         JOIN WILL_VERSION v ON v.version_id = bs.version_id
         JOIN WILL w ON w.will_id = v.will_id
         JOIN WILL_EXECUTOR we ON we.will_id = w.will_id
         JOIN EXECUTOR_EMAIL ee ON ee.executor_id = we.executor_id
         WHERE ic.claim_id = ?
           AND LOWER(ee.email) = LOWER(?)
           AND we.status = 'ACCEPTED'`,
        [claimId, user.email]
      );

      if (authRows.length === 0) {
        return NextResponse.json({ error: "Unauthorized to review this claim." }, { status: 403 });
      }
    }

    // Update claim status & remarks
    // Note: trg_claim_review_timestamp will automatically set reviewed_at = CURRENT_TIMESTAMP
    await pool.execute(
      `UPDATE INHERITANCE_CLAIM
       SET claim_status = ?, remarks = ?
       WHERE claim_id = ?`,
      [claimStatus, remarks, claimId]
    );

    // If claim is approved or paid, optionally update settlement status to COMPLETED
    if (claimStatus === "APPROVED" || claimStatus === "PAID") {
      await pool.execute(
        `UPDATE BEQUEST_SETTLEMENT bs
         JOIN INHERITANCE_CLAIM ic ON ic.settlement_id = bs.settlement_id
         SET bs.settlement_status = 'COMPLETED', bs.settlement_date = CURRENT_DATE
         WHERE ic.claim_id = ?`,
        [claimId]
      );
    }

    const [updatedRows] = await pool.execute<RowDataPacket[]>(
      `SELECT claim_id, claim_status, remarks, reviewed_at FROM INHERITANCE_CLAIM WHERE claim_id = ?`,
      [claimId]
    );

    return NextResponse.json({
      message: `Claim status updated to ${claimStatus}.`,
      claim: updatedRows[0],
    });
  } catch (error) {
    console.error("Executor review claim error:", error);
    return NextResponse.json({ error: "Could not update claim." }, { status: 500 });
  }
}
