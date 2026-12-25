
import { NextResponse } from "next/server";
import pool from "@/lib/db";
import { getSession } from "@/lib/auth";
import { RowDataPacket, ResultSetHeader } from "mysql2";

type WillRow = RowDataPacket & {
  will_id: number;
  status: string;
};

type BeneficiaryRow = RowDataPacket & {
  beneficiary_id: number;
  will_id: number;
  first_name: string;
  last_name: string;
  relationship: string;
  user_id: number | null;
  family_member_id: number | null;
  created_at: Date;
};

type ContactRow = RowDataPacket & {
  beneficiary_id: number;
  email?: string;
  phone?: string;
};

type BeneficiaryBody = {
  beneficiary_id?: unknown;
  first_name?: unknown;
  last_name?: unknown;
  relationship?: unknown;
  emails?: unknown;
  phones?: unknown;
};

type DbConnection = Awaited<ReturnType<typeof pool.getConnection>>;

function validContactList(
  value: unknown,
  type: "email" | "phone"
): string[] | null {
  if (value === undefined) return [];

  if (!Array.isArray(value)) return null;

  const values: string[] = [];

  for (const item of value) {
    if (typeof item !== "string") return null;

    const cleaned = item.trim();

    if (!cleaned) return null;

    if (type === "email") {
      if (
        cleaned.length > 254 ||
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleaned)
      ) {
        return null;
      }
    } else {
      if (
        cleaned.length > 25 ||
        !/^[+0-9().\-\s]+$/.test(cleaned)
      ) {
        return null;
      }
    }

    if (!values.includes(cleaned)) {
      values.push(cleaned);
    }
  }

  return values;
}

function validBeneficiaryId(value: unknown): number | null {
  const id = Number(value);

  if (!Number.isSafeInteger(id) || id <= 0) {
    return null;
  }

  return id;
}

async function findWill(
  executor: typeof pool | DbConnection,
  id: string,
  user: { userId: number; role: string }
) {
  const sql =
    user.role === "ADMIN"
      ? `SELECT will_id, status FROM WILL WHERE will_id = ?`
      : `SELECT will_id, status FROM WILL
         WHERE will_id = ? AND user_id = ?`;

  const values =
    user.role === "ADMIN" ? [id] : [id, user.userId];

  const [rows] = await executor.execute<WillRow[]>(sql, values);

  return rows[0] ?? null;
}

async function lockWill(
  connection: DbConnection,
  id: string,
  user: { userId: number; role: string }
) {
  const sql =
    user.role === "ADMIN"
      ? `SELECT will_id, status FROM WILL
         WHERE will_id = ? FOR UPDATE`
      : `SELECT will_id, status FROM WILL
         WHERE will_id = ? AND user_id = ? FOR UPDATE`;

  const values =
    user.role === "ADMIN" ? [id] : [id, user.userId];

  const [rows] = await connection.execute<WillRow[]>(sql, values);

  return rows[0] ?? null;
}

async function getBeneficiaryContacts(ids: number[]) {
  if (ids.length === 0) {
    return { emails: [], phones: [] };
  }

  const placeholders = ids.map(() => "?").join(",");

  const [emails] = await pool.execute<ContactRow[]>(
    `SELECT beneficiary_id, email
     FROM beneficiary_email
     WHERE beneficiary_id IN (${placeholders})`,
    ids
  );

  const [phones] = await pool.execute<ContactRow[]>(
    `SELECT beneficiary_id, phone
     FROM beneficiary_phone
     WHERE beneficiary_id IN (${placeholders})`,
    ids
  );

  return { emails, phones };
}

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getSession();

  if (!user) {
    return NextResponse.json(
      { error: "Please log in." },
      { status: 401 }
    );
  }

  try {
    const { id } = await params;

    if (!/^[1-9]\d*$/.test(id)) {
      return NextResponse.json(
        { error: "Invalid will ID." },
        { status: 400 }
      );
    }

    const will = await findWill(pool, id, user);

    if (!will) {
      return NextResponse.json(
        { error: "Will not found or access denied." },
        { status: 404 }
      );
    }

    const [beneficiaries] =
      await pool.execute<BeneficiaryRow[]>(
        `SELECT beneficiary_id, will_id, first_name,
                last_name, relationship, user_id,
                family_member_id, created_at
         FROM beneficiary
         WHERE will_id = ?
         ORDER BY beneficiary_id DESC`,
        [id]
      );

    if (beneficiaries.length === 0) {
      return NextResponse.json({ beneficiaries: [] });
    }

    const beneficiaryIds = beneficiaries.map(
      (item) => item.beneficiary_id
    );

    const contacts = await getBeneficiaryContacts(beneficiaryIds);

    const result = beneficiaries.map((beneficiary) => ({
      ...beneficiary,
      emails: contacts.emails
        .filter(
          (item) => item.beneficiary_id === beneficiary.beneficiary_id
        )
        .map((item) => item.email),
      phones: contacts.phones
        .filter(
          (item) => item.beneficiary_id === beneficiary.beneficiary_id
        )
        .map((item) => item.phone)
    }));

    return NextResponse.json({ beneficiaries: result });
  } catch (error) {
    console.error("Beneficiary GET API error:", error);

    return NextResponse.json(
      { error: "Could not retrieve beneficiaries." },
      { status: 500 }
    );
  }
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getSession();

  if (!user) {
    return NextResponse.json(
      { error: "Please log in." },
      { status: 401 }
    );
  }

  let connection: DbConnection | undefined;

  try {
    const { id } = await params;

    if (!/^[1-9]\d*$/.test(id)) {
      return NextResponse.json(
        { error: "Invalid will ID." },
        { status: 400 }
      );
    }

    const body = (await request.json()) as BeneficiaryBody;

    const firstName =
      typeof body.first_name === "string"
        ? body.first_name.trim()
        : "";

    const lastName =
      typeof body.last_name === "string"
        ? body.last_name.trim()
        : "";

    const relationship =
      typeof body.relationship === "string"
        ? body.relationship.trim()
        : "";

    if (
      !firstName ||
      firstName.length > 80 ||
      !lastName ||
      lastName.length > 80 ||
      !relationship ||
      relationship.length > 60
    ) {
      return NextResponse.json(
        {
          error:
            "First name, last name and relationship are required and must fit the database limits."
        },
        { status: 400 }
      );
    }

    const emails = validContactList(body.emails, "email");
    const phones = validContactList(body.phones, "phone");

    if (emails === null || phones === null) {
      return NextResponse.json(
        { error: "Please provide valid email addresses and phone numbers." },
        { status: 400 }
      );
    }

    connection = await pool.getConnection();
    await connection.beginTransaction();

    const will = await lockWill(connection, id, user);

    if (!will) {
      await connection.rollback();

      return NextResponse.json(
        { error: "Will not found or access denied." },
        { status: 404 }
      );
    }

    if (will.status !== "DRAFT") {
      await connection.rollback();

      return NextResponse.json(
        { error: "Beneficiaries can only be added to draft wills." },
        { status: 400 }
      );
    }

    let linkedUserId: number | null = null;
    if (emails.length > 0) {
      const placeholders = emails.map(() => "?").join(",");
      const [matchedUsers] = await connection.execute<RowDataPacket[]>(
        `SELECT user_id FROM USER_EMAIL WHERE email IN (${placeholders}) LIMIT 1`,
        emails
      );
      if (matchedUsers.length > 0) {
        linkedUserId = Number(matchedUsers[0].user_id);
      }
    }

    const [insertResult] = await connection.execute<ResultSetHeader>(
      `INSERT INTO beneficiary
       (will_id, first_name, last_name, relationship, user_id)
       VALUES (?, ?, ?, ?, ?)`,
      [id, firstName, lastName, relationship, linkedUserId]
    );

    const beneficiaryId = insertResult.insertId;

    for (const email of emails) {
      await connection.execute(
        `INSERT INTO beneficiary_email (beneficiary_id, email)
         VALUES (?, ?)`,
        [beneficiaryId, email]
      );
    }

    for (const phone of phones) {
      await connection.execute(
        `INSERT INTO beneficiary_phone (beneficiary_id, phone)
         VALUES (?, ?)`,
        [beneficiaryId, phone]
      );
    }

    await connection.commit();

    return NextResponse.json(
      {
        message: "Beneficiary added successfully.",
        beneficiary_id: beneficiaryId
      },
      { status: 201 }
    );
  } catch (error) {
    if (connection) await connection.rollback();

    console.error("Beneficiary POST API error:", error);

    return NextResponse.json(
      { error: "Could not add beneficiary." },
      { status: 500 }
    );
  } finally {
    connection?.release();
  }
}

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getSession();

  if (!user) {
    return NextResponse.json(
      { error: "Please log in." },
      { status: 401 }
    );
  }

  let connection: DbConnection | undefined;

  try {
    const { id } = await params;

    if (!/^[1-9]\d*$/.test(id)) {
      return NextResponse.json(
        { error: "Invalid will ID." },
        { status: 400 }
      );
    }

    const body = (await request.json()) as BeneficiaryBody;
    const beneficiaryId = validBeneficiaryId(body.beneficiary_id);

    if (!beneficiaryId) {
      return NextResponse.json(
        { error: "Invalid beneficiary ID." },
        { status: 400 }
      );
    }

    const firstName =
      typeof body.first_name === "string"
        ? body.first_name.trim()
        : "";

    const lastName =
      typeof body.last_name === "string"
        ? body.last_name.trim()
        : "";

    const relationship =
      typeof body.relationship === "string"
        ? body.relationship.trim()
        : "";

    if (
      !firstName ||
      firstName.length > 80 ||
      !lastName ||
      lastName.length > 80 ||
      !relationship ||
      relationship.length > 60
    ) {
      return NextResponse.json(
        { error: "Please provide valid first name, last name and relationship." },
        { status: 400 }
      );
    }

    const emails = validContactList(body.emails, "email");
    const phones = validContactList(body.phones, "phone");

    if (emails === null || phones === null) {
      return NextResponse.json(
        { error: "Please provide valid email addresses and phone numbers." },
        { status: 400 }
      );
    }

    connection = await pool.getConnection();
    await connection.beginTransaction();

    const will = await lockWill(connection, id, user);

    if (!will) {
      await connection.rollback();

      return NextResponse.json(
        { error: "Will not found or access denied." },
        { status: 404 }
      );
    }

    if (will.status !== "DRAFT") {
      await connection.rollback();

      return NextResponse.json(
        { error: "Beneficiaries can only be edited in draft wills." },
        { status: 400 }
      );
    }

    const [beneficiaryRows] =
      await connection.execute<BeneficiaryRow[]>(
        `SELECT beneficiary_id, will_id, first_name,
                last_name, relationship, user_id,
                family_member_id, created_at
         FROM beneficiary
         WHERE beneficiary_id = ? AND will_id = ?
         FOR UPDATE`,
        [beneficiaryId, id]
      );

    if (beneficiaryRows.length === 0) {
      await connection.rollback();

      return NextResponse.json(
        { error: "Beneficiary not found in this will." },
        { status: 404 }
      );
    }

    let linkedUserId: number | null = null;
    if (emails.length > 0) {
      const placeholders = emails.map(() => "?").join(",");
      const [matchedUsers] = await connection.execute<RowDataPacket[]>(
        `SELECT user_id FROM USER_EMAIL WHERE email IN (${placeholders}) LIMIT 1`,
        emails
      );
      if (matchedUsers.length > 0) {
        linkedUserId = Number(matchedUsers[0].user_id);
      }
    }

    await connection.execute(
      `UPDATE beneficiary
       SET first_name = ?, last_name = ?, relationship = ?, user_id = ?
       WHERE beneficiary_id = ? AND will_id = ?`,
      [firstName, lastName, relationship, linkedUserId, beneficiaryId, id]
    );

    await connection.execute(
      `DELETE FROM beneficiary_email WHERE beneficiary_id = ?`,
      [beneficiaryId]
    );

    await connection.execute(
      `DELETE FROM beneficiary_phone WHERE beneficiary_id = ?`,
      [beneficiaryId]
    );

    for (const email of emails) {
      await connection.execute(
        `INSERT INTO beneficiary_email (beneficiary_id, email)
         VALUES (?, ?)`,
        [beneficiaryId, email]
      );
    }

    for (const phone of phones) {
      await connection.execute(
        `INSERT INTO beneficiary_phone (beneficiary_id, phone)
         VALUES (?, ?)`,
        [beneficiaryId, phone]
      );
    }

    await connection.commit();

    return NextResponse.json({
      message: "Beneficiary updated successfully.",
      beneficiary_id: beneficiaryId
    });
  } catch (error) {
    if (connection) await connection.rollback();

    console.error("Beneficiary PUT API error:", error);

    return NextResponse.json(
      { error: "Could not update beneficiary." },
      { status: 500 }
    );
  } finally {
    connection?.release();
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getSession();

  if (!user) {
    return NextResponse.json(
      { error: "Please log in." },
      { status: 401 }
    );
  }

  let connection: DbConnection | undefined;

  try {
    const { id } = await params;

    if (!/^[1-9]\d*$/.test(id)) {
      return NextResponse.json(
        { error: "Invalid will ID." },
        { status: 400 }
      );
    }

    const body = (await request.json()) as BeneficiaryBody;
    const beneficiaryId = validBeneficiaryId(body.beneficiary_id);

    if (!beneficiaryId) {
      return NextResponse.json(
        { error: "Invalid beneficiary ID." },
        { status: 400 }
      );
    }

    connection = await pool.getConnection();
    await connection.beginTransaction();

    const will = await lockWill(connection, id, user);

    if (!will) {
      await connection.rollback();

      return NextResponse.json(
        { error: "Will not found or access denied." },
        { status: 404 }
      );
    }

    if (will.status !== "DRAFT") {
      await connection.rollback();

      return NextResponse.json(
        { error: "Beneficiaries can only be deleted from draft wills." },
        { status: 400 }
      );
    }

    const [result] = await connection.execute<ResultSetHeader>(
      `DELETE FROM beneficiary
       WHERE beneficiary_id = ? AND will_id = ?`,
      [beneficiaryId, id]
    );

    if (result.affectedRows === 0) {
      await connection.rollback();

      return NextResponse.json(
        { error: "Beneficiary not found in this will." },
        { status: 404 }
      );
    }

    await connection.commit();

    return NextResponse.json({
      message: "Beneficiary deleted successfully.",
      beneficiary_id: beneficiaryId
    });
  } catch (error) {
    if (connection) await connection.rollback();

    console.error("Beneficiary DELETE API error:", error);

    return NextResponse.json(
      { error: "Could not delete beneficiary." },
      { status: 500 }
    );
  } finally {
    connection?.release();
  }
}
