import { NextResponse } from "next/server";
import pool from "@/lib/db";
import { getSession } from "@/lib/auth";
import { RowDataPacket } from "mysql2";

export async function GET() {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "Please log in." }, { status: 401 });

  try {
    const [rows] = await pool.execute<RowDataPacket[]>(
      `SELECT
         we.executor_id,
         we.will_id,
         w.will_title,
         w.status AS will_status,
         we.executor_name,
         we.executor_role,
         we.appointment_date,
         we.status AS appointment_status,
         CONCAT(u.first_name, ' ', u.last_name) AS testator_name,
         ue.email AS testator_email
       FROM WILL_EXECUTOR we
       JOIN EXECUTOR_EMAIL ee ON ee.executor_id = we.executor_id
       JOIN WILL w ON w.will_id = we.will_id
       JOIN \`USER\` u ON u.user_id = w.user_id
       JOIN USER_EMAIL ue ON ue.user_id = u.user_id
       WHERE LOWER(ee.email) = LOWER(?)
       ORDER BY we.executor_id DESC`,
      [user.email]
    );

    return NextResponse.json({ executorWills: rows });
  } catch (error) {
    console.error("Executor wills API error:", error);
    return NextResponse.json({ error: "Could not retrieve executor appointments." }, { status: 500 });
  }
}
