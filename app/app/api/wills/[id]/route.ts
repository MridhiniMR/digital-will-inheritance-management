
import { NextResponse } from "next/server";
import pool from "@/lib/db";
import { getSession } from "@/lib/auth";
import { RowDataPacket } from "mysql2";

type WillRow = RowDataPacket & {
  will_id: number;
  user_id: number;
  will_title: string;
  status: string;
  created_at: Date;
  current_version_id: number | null;
};

type VersionRow = RowDataPacket & {
  version_id: number;
  version_number: number;
  created_at: Date;
  version_status: string;
  content_summary: string | null;
  finalized_at: Date | null;
  change_notes: string | null;
};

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

    const sql =
      user.role === "ADMIN"
        ? `SELECT will_id, user_id, will_title, status,
                  created_at, current_version_id
           FROM WILL WHERE will_id = ?`
        : `SELECT will_id, user_id, will_title, status,
                  created_at, current_version_id
           FROM WILL WHERE will_id = ? AND user_id = ?`;

    const values =
      user.role === "ADMIN" ? [id] : [id, user.userId];

    const [willRows] = await pool.execute<WillRow[]>(sql, values);

    if (willRows.length === 0) {
      return NextResponse.json(
        { error: "Will not found or access denied." },
        { status: 404 }
      );
    }

    const will = willRows[0];

    const [versionRows] = await pool.execute<VersionRow[]>(
      `SELECT version_id, version_number, created_at,
              version_status, content_summary,
              finalized_at, change_notes
       FROM WILL_VERSION
       WHERE will_id = ?
       ORDER BY version_number DESC`,
      [id]
    );

    const currentVersion =
      versionRows.find(
        (version) => version.version_id === will.current_version_id
      ) ?? null;

    return NextResponse.json({
      will,
      versions: versionRows.map((v) => ({
        ...v,
        content: v.content_summary ?? "",
      })),
      content: currentVersion?.content_summary ?? "",
    });
  } catch (error) {
    console.error("Will details API error:", error);

    return NextResponse.json(
      { error: "Could not retrieve will details." },
      { status: 500 }
    );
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

  let connection;

  try {
    const { id } = await params;

    if (!/^[1-9]\d*$/.test(id)) {
      return NextResponse.json(
        { error: "Invalid will ID." },
        { status: 400 }
      );
    }

    const body = await request.json();
    const content = body.content;
    const changeNotes = body.changeNotes;

    if (typeof content !== "string" || !content.trim()) {
      return NextResponse.json(
        { error: "Will content cannot be empty." },
        { status: 400 }
      );
    }

    if (
      changeNotes !== undefined &&
      (typeof changeNotes !== "string" || changeNotes.length > 500)
    ) {
      return NextResponse.json(
        { error: "Change notes must be 500 characters or fewer." },
        { status: 400 }
      );
    }

    connection = await pool.getConnection();
    await connection.beginTransaction();

    const sql =
      user.role === "ADMIN"
        ? `SELECT will_id, status, current_version_id
           FROM WILL WHERE will_id = ? FOR UPDATE`
        : `SELECT will_id, status, current_version_id
           FROM WILL
           WHERE will_id = ? AND user_id = ?
           FOR UPDATE`;

    const values =
      user.role === "ADMIN" ? [id] : [id, user.userId];

    const [willRows] = await connection.execute<RowDataPacket[]>(
      sql,
      values
    );

    if (willRows.length === 0) {
      await connection.rollback();

      return NextResponse.json(
        { error: "Will not found or access denied." },
        { status: 404 }
      );
    }

    const will = willRows[0];

    if (will.status !== "DRAFT") {
      await connection.rollback();

      return NextResponse.json(
        { error: "Only draft wills can be edited." },
        { status: 400 }
      );
    }

    const previousVersionId = will.current_version_id;

    const [numberRows] = await connection.execute<RowDataPacket[]>(
      `SELECT COALESCE(MAX(version_number), 0) AS max_version
       FROM WILL_VERSION
       WHERE will_id = ?`,
      [id]
    );

    const nextVersion = Number(numberRows[0].max_version) + 1;

    if (previousVersionId !== null) {
      await connection.execute(
        `UPDATE WILL_VERSION
         SET version_status = 'SUPERSEDED'
         WHERE version_id = ? AND will_id = ?`,
        [previousVersionId, id]
      );
    }

    const [insertResult] = await connection.execute(
      `INSERT INTO WILL_VERSION
       (will_id, version_number, version_status,
        content_summary, change_notes)
       VALUES (?, ?, 'DRAFT', ?, ?)`,
      [
        id,
        nextVersion,
        content,
        changeNotes?.trim() || "Updated draft"
      ]
    );

    const newVersionId = (insertResult as { insertId: number }).insertId;

    // Copy the previous version's asset allocations into the new version.
    // The previous version's allocation records remain unchanged.
    if (previousVersionId !== null) {
      await connection.execute(
        `INSERT INTO BEQUEST_SETTLEMENT
         (
           version_id,
           beneficiary_id,
           asset_id,
           share_percentage,
           estimated_amount,
           settlement_status,
           settlement_date,
           notes
         )
         SELECT
           ?,
           beneficiary_id,
           asset_id,
           share_percentage,
           estimated_amount,
           'PLANNED',
           NULL,
           notes
         FROM BEQUEST_SETTLEMENT
         WHERE version_id = ?`,
        [newVersionId, previousVersionId]
      );
    }

    await connection.execute(
      `UPDATE WILL
       SET current_version_id = ?
       WHERE will_id = ?`,
      [newVersionId, id]
    );

    await connection.commit();

    try {
      const vUrl = process.env.VECTOR_SERVICE_URL;
      const vToken = process.env.VECTOR_API_TOKEN;
      if (vUrl && vToken) {
        void fetch(`${vUrl}/index_will`, {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${vToken}` },
          body: JSON.stringify({
            will_id: Number(id),
            version_id: newVersionId,
            title: will.will_title,
            content,
            user_id: will.user_id,
          }),
        }).catch(() => {});
      }
    } catch {}

    return NextResponse.json({
      message: "Will saved successfully.",
      version_id: newVersionId,
      version_number: nextVersion
    });
  } catch (error) {
    if (connection) {
      await connection.rollback();
    }

    console.error("Will update API error:", error);

    return NextResponse.json(
      { error: "Could not save will changes." },
      { status: 500 }
    );
  } finally {
    connection?.release();
  }
}
