import { NextResponse } from "next/server";
import pool from "@/lib/db";
import { getSession } from "@/lib/auth";
import { RowDataPacket } from "mysql2";

export async function POST(req: Request) {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "Please log in." }, { status: 401 });

  try {
    const body = await req.json();
    const executorId = Number(body.executor_id);
    const status = String(body.status ?? "").toUpperCase();

    if (!Number.isSafeInteger(executorId) || executorId <= 0) {
      return NextResponse.json({ error: "Invalid executor ID." }, { status: 400 });
    }
    if (!["ACCEPTED", "DECLINED"].includes(status)) {
      return NextResponse.json({ error: "Status must be either ACCEPTED or DECLINED." }, { status: 400 });
    }

    // Verify executor belongs to this user
    const [rows] = await pool.execute<RowDataPacket[]>(
      `SELECT we.executor_id
       FROM WILL_EXECUTOR we
       JOIN EXECUTOR_EMAIL ee ON ee.executor_id = we.executor_id
       WHERE we.executor_id = ? AND LOWER(ee.email) = LOWER(?)`,
      [executorId, user.email]
    );

    if (rows.length === 0 && user.role !== "ADMIN") {
      return NextResponse.json({ error: "Appointment not found or not assigned to your email." }, { status: 403 });
    }

    await pool.execute(
      `UPDATE WILL_EXECUTOR SET status = ? WHERE executor_id = ?`,
      [status, executorId]
    );

    return NextResponse.json({
      message: `Appointment ${status.toLowerCase()} successfully.`,
      status,
      executor_id: executorId,
    });
  } catch (error) {
    console.error("Executor response error:", error);
    return NextResponse.json({ error: "Could not update appointment status." }, { status: 500 });
  }
}
