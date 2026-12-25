import { NextResponse } from "next/server";
import pool from "@/lib/db";
import { getSession } from "@/lib/auth";
import { RowDataPacket } from "mysql2";

export async function GET() {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "Please log in." }, { status: 401 });

  try {
    // Retrieve all wills where this user is named as beneficiary (matched by user_id or email)
    const [wills] = await pool.execute<RowDataPacket[]>(
      `SELECT DISTINCT
         w.will_id,
         w.will_title,
         w.status AS will_status,
         w.current_version_id,
         b.beneficiary_id,
         b.first_name AS beneficiary_first_name,
         b.last_name AS beneficiary_last_name,
         b.relationship,
         CONCAT(u.first_name, ' ', u.last_name) AS testator_name,
         ue.email AS testator_email
       FROM BENEFICIARY b
       LEFT JOIN BENEFICIARY_EMAIL be ON be.beneficiary_id = b.beneficiary_id
       JOIN WILL w ON w.will_id = b.will_id
       JOIN \`USER\` u ON u.user_id = w.user_id
       JOIN USER_EMAIL ue ON ue.user_id = u.user_id
       WHERE b.user_id = ? OR LOWER(be.email) = LOWER(?)
       ORDER BY w.will_id DESC`,
      [user.userId, user.email]
    );

    if (wills.length === 0) {
      return NextResponse.json({ beneficiaryWills: [] });
    }

    const beneficiaryIds = [...new Set(wills.map((w) => w.beneficiary_id))];
    const placeholders = beneficiaryIds.map(() => "?").join(",");

    // Get allocations for these beneficiaries
    const [allocations] = await pool.execute<RowDataPacket[]>(
      `SELECT
         bs.settlement_id,
         bs.version_id,
         bs.beneficiary_id,
         bs.asset_id,
         bs.share_percentage,
         bs.estimated_amount,
         bs.settlement_status,
         bs.notes,
         a.asset_name,
         a.asset_type,
         a.estimated_value AS asset_value,
         a.location AS asset_location
       FROM BEQUEST_SETTLEMENT bs
       JOIN ASSET a ON a.asset_id = bs.asset_id
       WHERE bs.beneficiary_id IN (${placeholders})`,
      beneficiaryIds
    );

    // Get any filed claims for these beneficiaries
    const [claims] = await pool.execute<RowDataPacket[]>(
      `SELECT
         ic.claim_id,
         ic.settlement_id,
         ic.beneficiary_id,
         ic.claim_date,
         ic.claimed_amount,
         ic.claim_status,
         ic.remarks,
         ic.reviewed_at
       FROM INHERITANCE_CLAIM ic
       WHERE ic.beneficiary_id IN (${placeholders})`,
      beneficiaryIds
    );

    const result = wills.map((w) => {
      const willAllocations = allocations
        .filter((al) => al.beneficiary_id === w.beneficiary_id)
        .map((al) => {
          const settlementClaims = claims.filter(
            (cl) => cl.settlement_id === al.settlement_id
          );
          return {
            ...al,
            claims: settlementClaims,
          };
        });

      return {
        ...w,
        allocations: willAllocations,
      };
    });

    return NextResponse.json({ beneficiaryWills: result });
  } catch (error) {
    console.error("Beneficiary wills GET error:", error);
    return NextResponse.json({ error: "Could not retrieve beneficiary wills." }, { status: 500 });
  }
}
