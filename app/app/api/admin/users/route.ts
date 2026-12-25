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
    const targetUserId = Number(body.user_id);
    const newStatus = body.account_status ? String(body.account_status).toUpperCase() : undefined;
    const newRole = body.role ? String(body.role).toUpperCase() : undefined;

    if (!Number.isSafeInteger(targetUserId) || targetUserId <= 0) {
      return NextResponse.json({ error: "Invalid target user ID." }, { status: 400 });
    }

    if (newStatus && !["ACTIVE", "DISABLED"].includes(newStatus)) {
      return NextResponse.json({ error: "Invalid status value (must be ACTIVE or DISABLED)." }, { status: 400 });
    }

    if (newRole && !["USER", "ADMIN"].includes(newRole)) {
      return NextResponse.json({ error: "Invalid role value (must be USER or ADMIN)." }, { status: 400 });
    }

    // Do not allow an admin to disable their own account
    if (targetUserId === session.userId && newStatus === "DISABLED") {
      return NextResponse.json({ error: "You cannot disable your own admin account." }, { status: 400 });
    }

    if (newStatus) {
      await pool.execute(
        `UPDATE APP_USER_ROLE SET account_status = ? WHERE user_id = ?`,
        [newStatus, targetUserId]
      );
    }

    if (newRole) {
      await pool.execute(
        `UPDATE APP_USER_ROLE SET role = ? WHERE user_id = ?`,
        [newRole, targetUserId]
      );
    }

    return NextResponse.json({ message: "User account updated successfully." });
  } catch (error) {
    console.error("Admin user update error:", error);
    return NextResponse.json({ error: "Could not update user account." }, { status: 500 });
  }
}
