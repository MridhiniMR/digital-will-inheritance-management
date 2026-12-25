import { NextResponse } from "next/server";
import pool from "@/lib/db";
import { getSession } from "@/lib/auth";
import { RowDataPacket, ResultSetHeader } from "mysql2";

type WillRow = RowDataPacket & {
  will_id: number;
  status: string;
};

type ExecutorRow = RowDataPacket & {
  executor_id: number;
  will_id: number;
  executor_name: string;
  executor_role: string;
  appointment_date: string | null;
  status: string;
  family_member_id: number | null;
};

type ContactRow = RowDataPacket & {
  executor_id: number;
  email?: string;
  phone?: string;
};

async function verifyWillAccess(willId: string, userId: number, role: string) {
  const sql =
    role === "ADMIN"
      ? `SELECT will_id, status FROM WILL WHERE will_id = ?`
      : `SELECT will_id, status FROM WILL WHERE will_id = ? AND user_id = ?`;
  const values = role === "ADMIN" ? [willId] : [willId, userId];
  const [rows] = await pool.execute<WillRow[]>(sql, values);
  return rows[0] ?? null;
}

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "Please log in." }, { status: 401 });

  try {
    const { id } = await params;
    if (!/^[1-9]\d*$/.test(id)) {
      return NextResponse.json({ error: "Invalid will ID." }, { status: 400 });
    }

    const will = await verifyWillAccess(id, user.userId, user.role);
    if (!will) {
      return NextResponse.json({ error: "Will not found or access denied." }, { status: 404 });
    }

    const [executors] = await pool.execute<ExecutorRow[]>(
      `SELECT executor_id, will_id, executor_name, executor_role,
              appointment_date, status, family_member_id
       FROM WILL_EXECUTOR
       WHERE will_id = ?
       ORDER BY executor_id ASC`,
      [id]
    );

    if (executors.length === 0) {
      return NextResponse.json({ executors: [] });
    }

    const executorIds = executors.map((e) => e.executor_id);
    const placeholders = executorIds.map(() => "?").join(",");

    const [emails] = await pool.execute<ContactRow[]>(
      `SELECT executor_id, email FROM EXECUTOR_EMAIL WHERE executor_id IN (${placeholders})`,
      executorIds
    );

    const [phones] = await pool.execute<ContactRow[]>(
      `SELECT executor_id, phone FROM EXECUTOR_PHONE WHERE executor_id IN (${placeholders})`,
      executorIds
    );

    const result = executors.map((ex) => ({
      ...ex,
      emails: emails.filter((em) => em.executor_id === ex.executor_id).map((em) => em.email),
      phones: phones.filter((ph) => ph.executor_id === ex.executor_id).map((ph) => ph.phone),
    }));

    return NextResponse.json({ executors: result });
  } catch (error) {
    console.error("Executor GET error:", error);
    return NextResponse.json({ error: "Could not retrieve executors." }, { status: 500 });
  }
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "Please log in." }, { status: 401 });

  let connection;
  try {
    const { id } = await params;
    if (!/^[1-9]\d*$/.test(id)) {
      return NextResponse.json({ error: "Invalid will ID." }, { status: 400 });
    }

    const body = await request.json();
    const name = String(body.executor_name ?? "").trim();
    const role = String(body.executor_role ?? "Executor").trim() || "Executor";
    const appointmentDate = body.appointment_date ? String(body.appointment_date).slice(0, 10) : null;
    const email = String(body.email ?? "").trim().toLowerCase();
    const phone = String(body.phone ?? "").trim();

    if (!name || name.length > 170) {
      return NextResponse.json({ error: "Executor name is required (max 170 characters)." }, { status: 400 });
    }
    if (email && (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))) {
      return NextResponse.json({ error: "Invalid email address format." }, { status: 400 });
    }
    if (phone && phone.length > 25) {
      return NextResponse.json({ error: "Phone number must be at most 25 characters." }, { status: 400 });
    }

    connection = await pool.getConnection();
    await connection.beginTransaction();

    const [willRows] = await connection.execute<WillRow[]>(
      `SELECT will_id, status FROM WILL WHERE will_id = ? AND user_id = ? FOR UPDATE`,
      [id, user.userId]
    );
    const will = willRows[0];
    if (!will) {
      await connection.rollback();
      return NextResponse.json({ error: "Will not found or unauthorized." }, { status: 404 });
    }
    if (will.status !== "DRAFT") {
      await connection.rollback();
      return NextResponse.json({ error: "Executors can only be added to draft wills." }, { status: 400 });
    }

    const [ins] = await connection.execute<ResultSetHeader>(
      `INSERT INTO WILL_EXECUTOR(will_id, executor_name, executor_role, appointment_date, status)
       VALUES(?, ?, ?, ?, 'PROPOSED')`,
      [id, name, role, appointmentDate]
    );
    const executorId = ins.insertId;

    if (email) {
      await connection.execute(
        `INSERT INTO EXECUTOR_EMAIL(executor_id, email) VALUES(?, ?)`,
        [executorId, email]
      );
    }
    if (phone) {
      await connection.execute(
        `INSERT INTO EXECUTOR_PHONE(executor_id, phone) VALUES(?, ?)`,
        [executorId, phone]
      );
    }

    await connection.commit();
    return NextResponse.json({ message: "Executor appointed successfully.", executor_id: executorId }, { status: 201 });
  } catch (error) {
    if (connection) await connection.rollback();
    console.error("Executor POST error:", error);
    return NextResponse.json({ error: "Could not appoint executor." }, { status: 500 });
  } finally {
    connection?.release();
  }
}

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "Please log in." }, { status: 401 });

  let connection;
  try {
    const { id } = await params;
    const body = await request.json();
    const executorId = Number(body.executor_id);
    const name = String(body.executor_name ?? "").trim();
    const role = String(body.executor_role ?? "Executor").trim();
    const appointmentDate = body.appointment_date ? String(body.appointment_date).slice(0, 10) : null;
    const status = String(body.status ?? "PROPOSED");
    const email = String(body.email ?? "").trim().toLowerCase();
    const phone = String(body.phone ?? "").trim();

    if (!Number.isSafeInteger(executorId) || executorId <= 0) {
      return NextResponse.json({ error: "Invalid executor ID." }, { status: 400 });
    }
    if (!name || name.length > 170) {
      return NextResponse.json({ error: "Executor name is required." }, { status: 400 });
    }
    if (!["PROPOSED", "ACCEPTED", "DECLINED", "REMOVED"].includes(status)) {
      return NextResponse.json({ error: "Invalid status value." }, { status: 400 });
    }

    connection = await pool.getConnection();
    await connection.beginTransaction();

    const [willRows] = await connection.execute<WillRow[]>(
      `SELECT will_id, status FROM WILL WHERE will_id = ? AND user_id = ? FOR UPDATE`,
      [id, user.userId]
    );
    if (willRows.length === 0) {
      await connection.rollback();
      return NextResponse.json({ error: "Will not found or unauthorized." }, { status: 404 });
    }

    await connection.execute(
      `UPDATE WILL_EXECUTOR
       SET executor_name = ?, executor_role = ?, appointment_date = ?, status = ?
       WHERE executor_id = ? AND will_id = ?`,
      [name, role, appointmentDate, status, executorId, id]
    );

    if (email) {
      await connection.execute(`DELETE FROM EXECUTOR_EMAIL WHERE executor_id = ?`, [executorId]);
      await connection.execute(`INSERT INTO EXECUTOR_EMAIL(executor_id, email) VALUES(?, ?)`, [executorId, email]);
    }
    if (phone) {
      await connection.execute(`DELETE FROM EXECUTOR_PHONE WHERE executor_id = ?`, [executorId]);
      await connection.execute(`INSERT INTO EXECUTOR_PHONE(executor_id, phone) VALUES(?, ?)`, [executorId, phone]);
    }

    await connection.commit();
    return NextResponse.json({ message: "Executor updated successfully." });
  } catch (error) {
    if (connection) await connection.rollback();
    console.error("Executor PUT error:", error);
    return NextResponse.json({ error: "Could not update executor." }, { status: 500 });
  } finally {
    connection?.release();
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "Please log in." }, { status: 401 });

  try {
    const { id } = await params;
    const { searchParams } = new URL(request.url);
    const executorId = Number(searchParams.get("executor_id"));

    if (!Number.isSafeInteger(executorId) || executorId <= 0) {
      return NextResponse.json({ error: "Invalid executor ID." }, { status: 400 });
    }

    const [willRows] = await pool.execute<WillRow[]>(
      `SELECT will_id, status FROM WILL WHERE will_id = ? AND user_id = ?`,
      [id, user.userId]
    );
    if (willRows.length === 0) {
      return NextResponse.json({ error: "Will not found or unauthorized." }, { status: 404 });
    }
    if (willRows[0].status !== "DRAFT") {
      return NextResponse.json({ error: "Executors can only be removed from draft wills." }, { status: 400 });
    }

    await pool.execute(`DELETE FROM WILL_EXECUTOR WHERE executor_id = ? AND will_id = ?`, [executorId, id]);
    return NextResponse.json({ message: "Executor removed successfully." });
  } catch (error) {
    console.error("Executor DELETE error:", error);
    return NextResponse.json({ error: "Could not remove executor." }, { status: 500 });
  }
}
