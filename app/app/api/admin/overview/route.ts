import { NextResponse } from "next/server";
import pool from "@/lib/db";
import { getSession } from "@/lib/auth";
import { RowDataPacket } from "mysql2";

export async function GET() {
  const session = await getSession();
  if (!session || session.role !== "ADMIN") {
    return NextResponse.json({ error: "Access denied. Admin role required." }, { status: 403 });
  }

  try {
    // 1. User stats
    const [userStats] = await pool.execute<RowDataPacket[]>(`
      SELECT
        COUNT(*) AS total_users,
        SUM(CASE WHEN r.account_status = 'ACTIVE' THEN 1 ELSE 0 END) AS active_users,
        SUM(CASE WHEN r.account_status = 'DISABLED' THEN 1 ELSE 0 END) AS disabled_users,
        SUM(CASE WHEN r.role = 'ADMIN' THEN 1 ELSE 0 END) AS admin_users,
        SUM(CASE WHEN r.role = 'USER' THEN 1 ELSE 0 END) AS regular_users
      FROM \`USER\` u
      JOIN APP_USER_ROLE r ON r.user_id = u.user_id
    `);

    // 2. Will stats
    const [willStats] = await pool.execute<RowDataPacket[]>(`
      SELECT
        COUNT(*) AS total_wills,
        SUM(CASE WHEN status = 'DRAFT' THEN 1 ELSE 0 END) AS draft_wills,
        SUM(CASE WHEN status = 'FINALIZED' THEN 1 ELSE 0 END) AS finalized_wills,
        SUM(CASE WHEN status = 'REVOKED' THEN 1 ELSE 0 END) AS revoked_wills
      FROM WILL
    `);

    // 3. Asset stats
    const [assetStats] = await pool.execute<RowDataPacket[]>(`
      SELECT
        COUNT(*) AS total_assets,
        COALESCE(SUM(estimated_value), 0) AS total_asset_value,
        COALESCE(AVG(estimated_value), 0) AS avg_asset_value
      FROM ASSET
    `);

    // 4. Claim stats
    const [claimStats] = await pool.execute<RowDataPacket[]>(`
      SELECT
        COUNT(*) AS total_claims,
        SUM(CASE WHEN claim_status = 'SUBMITTED' THEN 1 ELSE 0 END) AS submitted_claims,
        SUM(CASE WHEN claim_status = 'UNDER_REVIEW' THEN 1 ELSE 0 END) AS review_claims,
        SUM(CASE WHEN claim_status = 'APPROVED' THEN 1 ELSE 0 END) AS approved_claims,
        SUM(CASE WHEN claim_status = 'REJECTED' THEN 1 ELSE 0 END) AS rejected_claims,
        SUM(CASE WHEN claim_status = 'PAID' THEN 1 ELSE 0 END) AS paid_claims,
        COALESCE(SUM(claimed_amount), 0) AS total_claimed_amount
      FROM INHERITANCE_CLAIM
    `);

    // 5. Recent/Top users
    const [users] = await pool.execute<RowDataPacket[]>(`
      SELECT
        u.user_id,
        u.first_name,
        u.last_name,
        ue.email,
        up.phone,
        r.role,
        r.account_status,
        u.created_at,
        COUNT(DISTINCT w.will_id) AS will_count
      FROM \`USER\` u
      LEFT JOIN USER_EMAIL ue ON ue.user_id = u.user_id
      LEFT JOIN USER_PHONE up ON up.user_id = u.user_id
      LEFT JOIN APP_USER_ROLE r ON r.user_id = u.user_id
      LEFT JOIN WILL w ON w.user_id = u.user_id
      GROUP BY u.user_id, ue.email, up.phone, r.role, r.account_status, u.created_at
      ORDER BY u.user_id DESC
      LIMIT 100
    `);

    // 6. Recent wills
    const [wills] = await pool.execute<RowDataPacket[]>(`
      SELECT
        w.will_id,
        w.will_title,
        w.status,
        w.created_at,
        w.current_version_id,
        CONCAT(u.first_name, ' ', u.last_name) AS owner_name,
        ue.email AS owner_email,
        COUNT(DISTINCT v.version_id) AS version_count,
        COUNT(DISTINCT b.beneficiary_id) AS beneficiary_count
      FROM WILL w
      JOIN \`USER\` u ON u.user_id = w.user_id
      JOIN USER_EMAIL ue ON ue.user_id = u.user_id
      LEFT JOIN WILL_VERSION v ON v.will_id = w.will_id
      LEFT JOIN BENEFICIARY b ON b.will_id = w.will_id
      GROUP BY w.will_id, w.will_title, w.status, w.created_at, w.current_version_id, u.first_name, u.last_name, ue.email
      ORDER BY w.will_id DESC
      LIMIT 100
    `);

    // 7. Recent claims using the V_CLAIM_OVERVIEW database view!
    const [claims] = await pool.execute<RowDataPacket[]>(`
      SELECT
        claim_id,
        claim_date,
        claim_status,
        claimed_amount,
        beneficiary,
        settlement_id,
        asset_name
      FROM V_CLAIM_OVERVIEW
      ORDER BY claim_id DESC
      LIMIT 100
    `);

    return NextResponse.json({
      metrics: {
        users: userStats[0],
        wills: willStats[0],
        assets: assetStats[0],
        claims: claimStats[0],
      },
      users,
      wills,
      claims,
    });
  } catch (error) {
    console.error("Admin overview API error:", error);
    return NextResponse.json({ error: "Could not retrieve admin overview data." }, { status: 500 });
  }
}
