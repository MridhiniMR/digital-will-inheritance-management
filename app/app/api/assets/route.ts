
import { NextRequest, NextResponse } from "next/server";
import { RowDataPacket, ResultSetHeader } from "mysql2";
import pool from "@/lib/db";
import { getSession } from "@/lib/auth";

const ASSET_TYPES = [
  "PROPERTY",
  "BANK_ACCOUNT",
  "INVESTMENT",
  "VEHICLE",
  "JEWELLERY",
  "OTHER",
] as const;

type AssetRow = RowDataPacket & {
  asset_id: number;
  asset_name: string;
  asset_type: string;
  description: string | null;
  estimated_value: number | null;
  location: string | null;
  acquisition_date: string | null;
  created_at: string;
  ownership_percentage: number;
  ownership_type: string;
};

function validAssetId(value: unknown): number | null {
  const id = Number(value);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

function validOptionalText(
  value: unknown,
  maxLength: number
): string | null | undefined {
  if (value === undefined || value === null || value === "") {
    return null;
  }

  if (typeof value !== "string" || value.length > maxLength) {
    return undefined;
  }

  return value.trim() || null;
}

function validDate(value: unknown): string | null | undefined {
  if (value === undefined || value === null || value === "") {
    return null;
  }

  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return undefined;
  }

  const parsed = new Date(`${value}T00:00:00Z`);

  if (
    Number.isNaN(parsed.getTime()) ||
    parsed.toISOString().slice(0, 10) !== value
  ) {
    return undefined;
  }

  return value;
}

export async function GET(request: NextRequest) {
  try {
    const session = await getSession();

    if (!session) {
      return NextResponse.json(
        { message: "Unauthorized. Please log in." },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(request.url);
    const viewAll = session.role === "ADMIN" && searchParams.get("all") === "true";

    const sql = viewAll
      ? `SELECT
            a.asset_id,
            a.asset_name,
            a.asset_type,
            a.description,
            a.estimated_value,
            a.location,
            a.acquisition_date,
            a.created_at,
            ao.ownership_percentage,
            ao.ownership_type,
            ao.user_id,
            CONCAT(u.first_name, ' ', u.last_name) AS owner_name
         FROM ASSET a
         LEFT JOIN ASSET_OWNERSHIP ao ON a.asset_id = ao.asset_id
         LEFT JOIN \`USER\` u ON u.user_id = ao.user_id
         ORDER BY a.created_at DESC`
      : `SELECT
            a.asset_id,
            a.asset_name,
            a.asset_type,
            a.description,
            a.estimated_value,
            a.location,
            a.acquisition_date,
            a.created_at,
            ao.ownership_percentage,
            ao.ownership_type
         FROM ASSET a
         INNER JOIN ASSET_OWNERSHIP ao
            ON a.asset_id = ao.asset_id
         WHERE ao.user_id = ?
         ORDER BY a.created_at DESC`;

    const values = viewAll ? [] : [session.userId];
    const [assets] = await pool.execute<AssetRow[]>(sql, values);

    const assetIds = assets.map((a) => a.asset_id);
    let documents: { asset_id: number; document_reference: string }[] = [];
    if (assetIds.length > 0) {
      const placeholders = assetIds.map(() => "?").join(",");
      const [docRows] = await pool.execute<RowDataPacket[]>(
        `SELECT asset_id, document_reference FROM ASSET_DOCUMENT WHERE asset_id IN (${placeholders})`,
        assetIds
      );
      documents = docRows as { asset_id: number; document_reference: string }[];
    }

    const result = assets.map((a) => ({
      ...a,
      documents: documents
        .filter((d) => d.asset_id === a.asset_id)
        .map((d) => d.document_reference),
    }));

    return NextResponse.json({ assets: result });
  } catch (error) {
    console.error("Fetch assets error:", error);

    return NextResponse.json(
      { message: "Unable to fetch assets." },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  let connection;

  try {
    const session = await getSession();

    if (!session) {
      return NextResponse.json(
        { message: "Unauthorized. Please log in." },
        { status: 401 }
      );
    }

    const body = await request.json();

    const {
      asset_name,
      asset_type,
      description,
      estimated_value,
      location,
      acquisition_date,
      ownership_percentage,
      ownership_type,
    } = body;

    if (
      typeof asset_name !== "string" ||
      !asset_name.trim() ||
      asset_name.trim().length > 150
    ) {
      return NextResponse.json(
        { message: "Asset name is required and must be under 150 characters." },
        { status: 400 }
      );
    }

    const type = asset_type ?? "OTHER";

    if (!ASSET_TYPES.includes(type)) {
      return NextResponse.json(
        { message: "Invalid asset type." },
        { status: 400 }
      );
    }

    let value: number | null = null;

    if (
      estimated_value !== undefined &&
      estimated_value !== null &&
      estimated_value !== ""
    ) {
      value = Number(estimated_value);

      if (
        !Number.isFinite(value) ||
        value < 0 ||
        value > 9999999999999.99
      ) {
        return NextResponse.json(
          { message: "Estimated value must be a valid non-negative amount." },
          { status: 400 }
        );
      }
    }

    const percentage =
      ownership_percentage === undefined || ownership_percentage === null
        ? 100
        : Number(ownership_percentage);

    if (
      !Number.isFinite(percentage) ||
      percentage <= 0 ||
      percentage > 100
    ) {
      return NextResponse.json(
        { message: "Ownership percentage must be greater than 0 and at most 100." },
        { status: 400 }
      );
    }

    const ownerType =
      typeof ownership_type === "string" && ownership_type.trim()
        ? ownership_type.trim()
        : "SOLE";

    if (ownerType.length > 50) {
      return NextResponse.json(
        { message: "Ownership type must be at most 50 characters." },
        { status: 400 }
      );
    }

    const cleanDescription = validOptionalText(description, 65535);
    const cleanLocation = validOptionalText(location, 255);
    const date = validDate(acquisition_date);

    if (
      cleanDescription === undefined ||
      cleanLocation === undefined ||
      date === undefined
    ) {
      return NextResponse.json(
        { message: "Invalid description, location, or acquisition date." },
        { status: 400 }
      );
    }

    connection = await pool.getConnection();
    await connection.beginTransaction();

    const [assetResult] = await connection.execute<ResultSetHeader>(
      `INSERT INTO ASSET
        (asset_name, asset_type, description, estimated_value, location, acquisition_date)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        asset_name.trim(),
        type,
        cleanDescription,
        value,
        cleanLocation,
        date,
      ]
    );

    const assetId = assetResult.insertId;

    await connection.execute(
      `INSERT INTO ASSET_OWNERSHIP
        (asset_id, user_id, ownership_percentage, ownership_type)
       VALUES (?, ?, ?, ?)`,
      [assetId, session.userId, percentage, ownerType]
    );

    const documentRef = typeof body.document_reference === "string" ? body.document_reference.trim() : "";
    if (documentRef) {
      await connection.execute(
        `INSERT INTO ASSET_DOCUMENT (asset_id, document_reference) VALUES (?, ?)`,
        [assetId, documentRef]
      );
    }

    await connection.commit();

    return NextResponse.json(
      {
        message: "Asset added successfully.",
        asset_id: assetId,
      },
      { status: 201 }
    );
  } catch (error) {
    if (connection) {
      await connection.rollback();
    }

    console.error("Add asset error:", error);

    return NextResponse.json(
      { message: "Unable to add asset." },
      { status: 500 }
    );
  } finally {
    connection?.release();
  }
}

export async function PUT(request: NextRequest) {
  let connection;

  try {
    const session = await getSession();

    if (!session) {
      return NextResponse.json(
        { message: "Unauthorized. Please log in." },
        { status: 401 }
      );
    }

    const body = await request.json();
    const assetId = validAssetId(body.asset_id);

    if (!assetId) {
      return NextResponse.json(
        { message: "A valid asset ID is required." },
        { status: 400 }
      );
    }

    const {
      asset_name,
      asset_type,
      description,
      estimated_value,
      location,
      acquisition_date,
      ownership_percentage,
      ownership_type,
    } = body;

    if (
      typeof asset_name !== "string" ||
      !asset_name.trim() ||
      asset_name.trim().length > 150
    ) {
      return NextResponse.json(
        { message: "Asset name is required and must be under 150 characters." },
        { status: 400 }
      );
    }

    if (!ASSET_TYPES.includes(asset_type)) {
      return NextResponse.json(
        { message: "Invalid asset type." },
        { status: 400 }
      );
    }

    let value: number | null = null;

    if (
      estimated_value !== undefined &&
      estimated_value !== null &&
      estimated_value !== ""
    ) {
      value = Number(estimated_value);

      if (
        !Number.isFinite(value) ||
        value < 0 ||
        value > 9999999999999.99
      ) {
        return NextResponse.json(
          { message: "Invalid estimated value." },
          { status: 400 }
        );
      }
    }

    const percentage = Number(ownership_percentage);

    if (
      !Number.isFinite(percentage) ||
      percentage <= 0 ||
      percentage > 100
    ) {
      return NextResponse.json(
        { message: "Invalid ownership percentage." },
        { status: 400 }
      );
    }

    if (
      typeof ownership_type !== "string" ||
      !ownership_type.trim() ||
      ownership_type.trim().length > 50
    ) {
      return NextResponse.json(
        { message: "Invalid ownership type." },
        { status: 400 }
      );
    }

    const cleanDescription = validOptionalText(description, 65535);
    const cleanLocation = validOptionalText(location, 255);
    const date = validDate(acquisition_date);

    if (
      cleanDescription === undefined ||
      cleanLocation === undefined ||
      date === undefined
    ) {
      return NextResponse.json(
        { message: "Invalid description, location, or acquisition date." },
        { status: 400 }
      );
    }

    connection = await pool.getConnection();
    await connection.beginTransaction();

    const [ownershipRows] = await connection.execute<RowDataPacket[]>(
      `SELECT ownership_id
       FROM ASSET_OWNERSHIP
       WHERE asset_id = ? AND user_id = ?
       FOR UPDATE`,
      [assetId, session.userId]
    );

    if (ownershipRows.length === 0) {
      await connection.rollback();

      return NextResponse.json(
        { message: "Asset not found or not owned by this user." },
        { status: 404 }
      );
    }

    // Check whether this asset is already used in an inheritance settlement.
const [currentAssetRows] = await connection.execute<RowDataPacket[]>(
  `SELECT estimated_value
   FROM ASSET
   WHERE asset_id = ?
   FOR UPDATE`,
  [assetId]
);

const [currentOwnershipRows] = await connection.execute<RowDataPacket[]>(
  `SELECT ownership_percentage
   FROM ASSET_OWNERSHIP
   WHERE asset_id = ? AND user_id = ?`,
  [assetId, session.userId]
);

const [settlementRows] = await connection.execute<RowDataPacket[]>(
  `SELECT settlement_id
   FROM BEQUEST_SETTLEMENT
   WHERE asset_id = ?
   LIMIT 1`,
  [assetId]
);

if (currentAssetRows.length === 0 || currentOwnershipRows.length === 0) {
  await connection.rollback();

  return NextResponse.json(
    { message: "Asset information could not be found." },
    { status: 404 }
  );
}

if (settlementRows.length > 0) {
  const currentValue = currentAssetRows[0].estimated_value;
  const currentPercentage =
    currentOwnershipRows[0].ownership_percentage;

  const valueChanged =
    currentValue === null
      ? value !== null
      : value === null ||
        Number(currentValue).toFixed(2) !== Number(value).toFixed(2);

  const ownershipChanged =
    Number(currentPercentage).toFixed(2) !==
    Number(percentage).toFixed(2);

  if (valueChanged || ownershipChanged) {
    await connection.rollback();

    return NextResponse.json(
      {
        message:
          "Estimated value and ownership percentage cannot be changed because this asset is already linked to an inheritance settlement.",
      },
      { status: 409 }
    );
  }
}

    await connection.execute(
      `UPDATE ASSET
       SET asset_name = ?,
           asset_type = ?,
           description = ?,
           estimated_value = ?,
           location = ?,
           acquisition_date = ?
       WHERE asset_id = ?`,
      [
        asset_name.trim(),
        asset_type,
        cleanDescription,
        value,
        cleanLocation,
        date,
        assetId,
      ]
    );

    await connection.execute(
      `UPDATE ASSET_OWNERSHIP
       SET ownership_percentage = ?,
           ownership_type = ?
       WHERE asset_id = ? AND user_id = ?`,
      [
        percentage,
        ownership_type.trim(),
        assetId,
        session.userId,
      ]
    );

    const documentRef = typeof body.document_reference === "string" ? body.document_reference.trim() : "";
    if (documentRef) {
      await connection.execute(`DELETE FROM ASSET_DOCUMENT WHERE asset_id = ?`, [assetId]);
      await connection.execute(
        `INSERT INTO ASSET_DOCUMENT (asset_id, document_reference) VALUES (?, ?)`,
        [assetId, documentRef]
      );
    }

    await connection.commit();

    return NextResponse.json({
      message: "Asset updated successfully.",
      asset_id: assetId,
    });
  } catch (error) {
    if (connection) {
      await connection.rollback();
    }

    console.error("Update asset error:", error);

    return NextResponse.json(
      { message: "Unable to update asset." },
      { status: 500 }
    );
  } finally {
    connection?.release();
  }
}

export async function DELETE(request: NextRequest) {
  let connection;

  try {
    const session = await getSession();

    if (!session) {
      return NextResponse.json(
        { message: "Unauthorized. Please log in." },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(request.url);
    const assetId = validAssetId(searchParams.get("asset_id"));

    if (!assetId) {
      return NextResponse.json(
        { message: "A valid asset_id query parameter is required." },
        { status: 400 }
      );
    }

    connection = await pool.getConnection();
    await connection.beginTransaction();

    const [ownershipRows] = await connection.execute<RowDataPacket[]>(
      `SELECT ownership_id
       FROM ASSET_OWNERSHIP
       WHERE asset_id = ? AND user_id = ?
       FOR UPDATE`,
      [assetId, session.userId]
    );

    if (ownershipRows.length === 0) {
      await connection.rollback();

      return NextResponse.json(
        { message: "Asset not found or not owned by this user." },
        { status: 404 }
      );
    }

    const [settlementRows] = await connection.execute<RowDataPacket[]>(
      `SELECT settlement_id
       FROM BEQUEST_SETTLEMENT
       WHERE asset_id = ?
       LIMIT 1`,
      [assetId]
    );

    if (settlementRows.length > 0) {
      await connection.rollback();

      return NextResponse.json(
        {
          message:
            "This asset cannot be deleted because it is linked to an inheritance settlement.",
        },
        { status: 409 }
      );
    }

    const [deleteResult] = await connection.execute<ResultSetHeader>(
      `DELETE FROM ASSET
       WHERE asset_id = ?`,
      [assetId]
    );

    if (deleteResult.affectedRows === 0) {
      await connection.rollback();

      return NextResponse.json(
        { message: "Asset could not be deleted." },
        { status: 404 }
      );
    }

    await connection.commit();

    return NextResponse.json({
      message: "Asset deleted successfully.",
      asset_id: assetId,
    });
  } catch (error) {
    if (connection) {
      await connection.rollback();
    }

    console.error("Delete asset error:", error);

    return NextResponse.json(
      { message: "Unable to delete asset." },
      { status: 500 }
    );
  } finally {
    connection?.release();
  }
}
