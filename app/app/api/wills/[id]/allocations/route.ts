
import { getSession } from "@/lib/auth";
import pool from "@/lib/db";
import type {
  PoolConnection,
  RowDataPacket,
  ResultSetHeader,
} from "mysql2/promise";

type Session = NonNullable<Awaited<ReturnType<typeof getSession>>>;

type WillRow = RowDataPacket & {
  will_id: number;
  user_id: number;
  current_version_id: number | null;
  status: string;
};

type VersionRow = RowDataPacket & {
  version_id: number;
  version_status: string;
};

type AssetRow = RowDataPacket & {
  asset_id: number;
  estimated_value: number | string | null;
  ownership_percentage: number | string;
};

type AllocationRow = RowDataPacket & {
  settlement_id: number;
  beneficiary_id: number;
  asset_id: number;
  share_percentage: number | string;
};

function parsePositiveId(value: unknown): number | null {
  const id = Number(value);

  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

function parsePercentage(value: unknown): number | null {
  const percentage = Number(value);

  if (
    !Number.isFinite(percentage) ||
    percentage <= 0 ||
    percentage > 100
  ) {
    return null;
  }

  return percentage;
}

function validNotes(value: unknown): string | null | undefined {
  if (value === undefined || value === null || value === "") {
    return null;
  }

  if (typeof value !== "string" || value.length > 500) {
    return undefined;
  }

  return value.trim() || null;
}

async function getWill(
  connection: PoolConnection,
  willId: number,
  session: Session,
  lock: boolean
): Promise<WillRow | null> {
  const lockClause = lock ? " FOR UPDATE" : "";

  const [rows] = await connection.execute<WillRow[]>(
    `SELECT will_id, user_id, current_version_id, status
     FROM WILL
     WHERE will_id = ?${lockClause}`,
    [willId]
  );

  const will = rows[0];

  if (!will) {
    return null;
  }

  if (
    session.role !== "ADMIN" &&
    Number(will.user_id) !== Number(session.userId)
  ) {
    return null;
  }

  return will;
}

async function checkCurrentDraftVersion(
  connection: PoolConnection,
  will: WillRow
): Promise<boolean> {
  if (will.status !== "DRAFT" || !will.current_version_id) {
    return false;
  }

  const [versions] = await connection.execute<VersionRow[]>(
    `SELECT version_id, version_status
     FROM WILL_VERSION
     WHERE version_id = ? AND will_id = ?
     FOR UPDATE`,
    [will.current_version_id, will.will_id]
  );

  return (
    versions.length > 0 &&
    versions[0].version_status === "DRAFT"
  );
}

async function getOwnedAsset(
  connection: PoolConnection,
  assetId: number,
  userId: number
): Promise<AssetRow | null> {
  const [rows] = await connection.execute<AssetRow[]>(
    `SELECT
       a.asset_id,
       a.estimated_value,
       ao.ownership_percentage
     FROM ASSET a
     JOIN ASSET_OWNERSHIP ao
       ON ao.asset_id = a.asset_id
     WHERE a.asset_id = ?
       AND ao.user_id = ?
     FOR UPDATE`,
    [assetId, userId]
  );

  return rows[0] ?? null;
}

async function validateAllocation(
  connection: PoolConnection,
  versionId: number,
  beneficiaryId: number,
  assetId: number,
  sharePercentage: number,
  userId: number,
  excludedSettlementId?: number
): Promise<
  | { valid: true; estimatedAmount: number }
  | { valid: false; message: string; status: number }
> {
  // The beneficiary must belong to this will version's will.
  const [beneficiaries] = await connection.execute<RowDataPacket[]>(
    `SELECT b.beneficiary_id
     FROM BENEFICIARY b
     JOIN WILL_VERSION v ON v.will_id = b.will_id
     WHERE b.beneficiary_id = ?
       AND v.version_id = ?
     FOR UPDATE`,
    [beneficiaryId, versionId]
  );

  if (beneficiaries.length === 0) {
    return {
      valid: false,
      message: "The selected beneficiary does not belong to this will.",
      status: 400,
    };
  }

  // The asset must belong to the logged-in user.
  const asset = await getOwnedAsset(connection, assetId, userId);

  if (!asset) {
    return {
      valid: false,
      message: "The selected asset was not found in your assets.",
      status: 404,
    };
  }

  if (asset.estimated_value === null) {
    return {
      valid: false,
      message: "Add an estimated value to this asset before allocating it.",
      status: 400,
    };
  }

  // Prevent duplicate allocation rows for the same beneficiary and asset.
  const duplicateParams: (number)[] = [
    versionId,
    beneficiaryId,
    assetId,
  ];

  let duplicateSql = `
    SELECT settlement_id
    FROM BEQUEST_SETTLEMENT
    WHERE version_id = ?
      AND beneficiary_id = ?
      AND asset_id = ?
  `;

  if (excludedSettlementId !== undefined) {
    duplicateSql += " AND settlement_id <> ?";
    duplicateParams.push(excludedSettlementId);
  }

  duplicateSql += " LIMIT 1 FOR UPDATE";

  const [duplicates] = await connection.execute<RowDataPacket[]>(
    duplicateSql,
    duplicateParams
  );

  if (duplicates.length > 0) {
    return {
      valid: false,
      message: "This beneficiary already has an allocation for this asset.",
      status: 409,
    };
  }

  // Calculate the total percentage already allocated for this asset
  // in the current version.
  const sumParams: number[] = [versionId, assetId];

  let sumSql = `
    SELECT COALESCE(SUM(share_percentage), 0) AS allocated_percentage
    FROM BEQUEST_SETTLEMENT
    WHERE version_id = ?
      AND asset_id = ?
  `;

  if (excludedSettlementId !== undefined) {
    sumSql += " AND settlement_id <> ?";
    sumParams.push(excludedSettlementId);
  }

  const [sumRows] = await connection.execute<RowDataPacket[]>(
    sumSql,
    sumParams
  );

  const alreadyAllocated = Number(sumRows[0].allocated_percentage);
  const ownershipPercentage = Number(asset.ownership_percentage);

  if (
    alreadyAllocated + sharePercentage >
    ownershipPercentage + 0.000001
  ) {
    return {
      valid: false,
      message: `Allocation exceeds your remaining ownership. You own ${ownershipPercentage}% and have already allocated ${alreadyAllocated}%.`,
      status: 400,
    };
  }

  const estimatedAmount =
    (Number(asset.estimated_value) * sharePercentage) / 100;

  return {
    valid: true,
    estimatedAmount: Number(estimatedAmount.toFixed(2)),
  };
}

// GET: Fetch allocations for the current version of a will.
export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSession();

    if (!session) {
      return Response.json(
        { error: "Unauthorized." },
        { status: 401 }
      );
    }

    const { id } = await params;
    const willId = parsePositiveId(id);

    if (!willId) {
      return Response.json(
        { error: "Invalid will ID." },
        { status: 400 }
      );
    }

    const [wills] = await pool.execute<WillRow[]>(
      `SELECT will_id, user_id, current_version_id, status
       FROM WILL
       WHERE will_id = ?`,
      [willId]
    );

    const will = wills[0];

    if (
      !will ||
      (session.role !== "ADMIN" &&
        Number(will.user_id) !== Number(session.userId))
    ) {
      return Response.json(
        { error: "Will not found or access denied." },
        { status: 404 }
      );
    }

    if (!will.current_version_id) {
      return Response.json({ allocations: [] });
    }

    const [allocations] = await pool.execute<RowDataPacket[]>(
      `SELECT
         bs.settlement_id,
         bs.version_id,
         bs.beneficiary_id,
         b.first_name,
         b.last_name,
         b.relationship,
         bs.asset_id,
         a.asset_name,
         a.estimated_value AS asset_value,
         bs.share_percentage,
         bs.estimated_amount,
         bs.settlement_status,
         bs.notes
       FROM BEQUEST_SETTLEMENT bs
       JOIN BENEFICIARY b
         ON b.beneficiary_id = bs.beneficiary_id
       JOIN ASSET a
         ON a.asset_id = bs.asset_id
       WHERE bs.version_id = ?
       ORDER BY bs.settlement_id DESC`,
      [will.current_version_id]
    );

    return Response.json({
      will_id: willId,
      version_id: will.current_version_id,
      allocations,
    });
  } catch (error) {
    console.error("GET allocations error:", error);

    return Response.json(
      { error: "Failed to fetch allocations." },
      { status: 500 }
    );
  }
}

// POST: Create an allocation.
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  let connection: PoolConnection | undefined;

  try {
    const session = await getSession();

    if (!session) {
      return Response.json(
        { error: "Unauthorized." },
        { status: 401 }
      );
    }

    const { id } = await params;
    const willId = parsePositiveId(id);

    if (!willId) {
      return Response.json(
        { error: "Invalid will ID." },
        { status: 400 }
      );
    }

    let body: Record<string, unknown>;

    try {
      body = await request.json();
    } catch {
      return Response.json(
        { error: "Invalid request body." },
        { status: 400 }
      );
    }

    const beneficiaryId = parsePositiveId(body.beneficiary_id);
    const assetId = parsePositiveId(body.asset_id);
    const sharePercentage = parsePercentage(body.share_percentage);
    const notes = validNotes(body.notes);

    if (!beneficiaryId || !assetId || sharePercentage === null) {
      return Response.json(
        { error: "Valid beneficiary_id, asset_id and share_percentage are required." },
        { status: 400 }
      );
    }

    if (notes === undefined) {
      return Response.json(
        { error: "Notes must not exceed 500 characters." },
        { status: 400 }
      );
    }

    connection = await pool.getConnection();
    await connection.beginTransaction();

    const will = await getWill(connection, willId, session, true);

    if (!will) {
      await connection.rollback();
      return Response.json(
        { error: "Will not found or access denied." },
        { status: 404 }
      );
    }

    if (!(await checkCurrentDraftVersion(connection, will))) {
      await connection.rollback();
      return Response.json(
        { error: "Allocations can only be added to the current draft version." },
        { status: 400 }
      );
    }

    const validation = await validateAllocation(
      connection,
      will.current_version_id!,
      beneficiaryId,
      assetId,
      sharePercentage,
      Number(session.userId)
    );

    if (!validation.valid) {
      await connection.rollback();
      return Response.json(
        { error: validation.message },
        { status: validation.status }
      );
    }

    const [result] = await connection.execute<ResultSetHeader>(
      `INSERT INTO BEQUEST_SETTLEMENT
       (
         version_id,
         beneficiary_id,
         asset_id,
         share_percentage,
         estimated_amount,
         settlement_status,
         notes
       )
       VALUES (?, ?, ?, ?, ?, 'PLANNED', ?)`,
      [
        will.current_version_id,
        beneficiaryId,
        assetId,
        sharePercentage,
        validation.estimatedAmount,
        notes,
      ]
    );

    await connection.commit();

    return Response.json(
      {
        message: "Allocation created successfully.",
        settlement_id: result.insertId,
        estimated_amount: validation.estimatedAmount,
      },
      { status: 201 }
    );
  } catch (error) {
    if (connection) await connection.rollback();

    console.error("POST allocations error:", error);

    return Response.json(
      { error: "Failed to create allocation." },
      { status: 500 }
    );
  } finally {
    connection?.release();
  }
}

// PUT: Update an existing allocation.
export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  let connection: PoolConnection | undefined;

  try {
    const session = await getSession();

    if (!session) {
      return Response.json(
        { error: "Unauthorized." },
        { status: 401 }
      );
    }

    const { id } = await params;
    const willId = parsePositiveId(id);

    if (!willId) {
      return Response.json(
        { error: "Invalid will ID." },
        { status: 400 }
      );
    }

    let body: Record<string, unknown>;

    try {
      body = await request.json();
    } catch {
      return Response.json(
        { error: "Invalid request body." },
        { status: 400 }
      );
    }

    const settlementId = parsePositiveId(body.settlement_id);
    const beneficiaryId = parsePositiveId(body.beneficiary_id);
    const assetId = parsePositiveId(body.asset_id);
    const sharePercentage = parsePercentage(body.share_percentage);
    const notes = validNotes(body.notes);

    if (
      !settlementId ||
      !beneficiaryId ||
      !assetId ||
      sharePercentage === null
    ) {
      return Response.json(
        { error: "Valid settlement_id, beneficiary_id, asset_id and share_percentage are required." },
        { status: 400 }
      );
    }

    if (notes === undefined) {
      return Response.json(
        { error: "Notes must not exceed 500 characters." },
        { status: 400 }
      );
    }

    connection = await pool.getConnection();
    await connection.beginTransaction();

    const will = await getWill(connection, willId, session, true);

    if (!will) {
      await connection.rollback();
      return Response.json(
        { error: "Will not found or access denied." },
        { status: 404 }
      );
    }

    if (!(await checkCurrentDraftVersion(connection, will))) {
      await connection.rollback();
      return Response.json(
        { error: "Only allocations in the current draft version can be updated." },
        { status: 400 }
      );
    }

    const [existingRows] = await connection.execute<AllocationRow[]>(
      `SELECT settlement_id, beneficiary_id, asset_id, share_percentage
       FROM BEQUEST_SETTLEMENT
       WHERE settlement_id = ?
         AND version_id = ?
       FOR UPDATE`,
      [settlementId, will.current_version_id]
    );

    if (existingRows.length === 0) {
      await connection.rollback();
      return Response.json(
        { error: "Allocation not found in the current version." },
        { status: 404 }
      );
    }

    const validation = await validateAllocation(
      connection,
      will.current_version_id!,
      beneficiaryId,
      assetId,
      sharePercentage,
      Number(session.userId),
      settlementId
    );

    if (!validation.valid) {
      await connection.rollback();
      return Response.json(
        { error: validation.message },
        { status: validation.status }
      );
    }

    await connection.execute(
      `UPDATE BEQUEST_SETTLEMENT
       SET beneficiary_id = ?,
           asset_id = ?,
           share_percentage = ?,
           estimated_amount = ?,
           notes = ?
       WHERE settlement_id = ?
         AND version_id = ?`,
      [
        beneficiaryId,
        assetId,
        sharePercentage,
        validation.estimatedAmount,
        notes,
        settlementId,
        will.current_version_id,
      ]
    );

    await connection.commit();

    return Response.json({
      message: "Allocation updated successfully.",
      estimated_amount: validation.estimatedAmount,
    });
  } catch (error) {
    if (connection) await connection.rollback();

    console.error("PUT allocations error:", error);

    return Response.json(
      { error: "Failed to update allocation." },
      { status: 500 }
    );
  } finally {
    connection?.release();
  }
}

// DELETE: Remove an allocation from the current draft version.
export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  let connection: PoolConnection | undefined;

  try {
    const session = await getSession();

    if (!session) {
      return Response.json(
        { error: "Unauthorized." },
        { status: 401 }
      );
    }

    const { id } = await params;
    const willId = parsePositiveId(id);

    if (!willId) {
      return Response.json(
        { error: "Invalid will ID." },
        { status: 400 }
      );
    }

    const url = new URL(request.url);
    const settlementId = parsePositiveId(
      url.searchParams.get("settlement_id")
    );

    if (!settlementId) {
      return Response.json(
        { error: "A valid settlement_id query parameter is required." },
        { status: 400 }
      );
    }

    connection = await pool.getConnection();
    await connection.beginTransaction();

    const will = await getWill(connection, willId, session, true);

    if (!will) {
      await connection.rollback();
      return Response.json(
        { error: "Will not found or access denied." },
        { status: 404 }
      );
    }

    if (!(await checkCurrentDraftVersion(connection, will))) {
      await connection.rollback();
      return Response.json(
        { error: "Only allocations in the current draft version can be deleted." },
        { status: 400 }
      );
    }

    const [existingRows] = await connection.execute<RowDataPacket[]>(
      `SELECT settlement_id
       FROM BEQUEST_SETTLEMENT
       WHERE settlement_id = ?
         AND version_id = ?
       FOR UPDATE`,
      [settlementId, will.current_version_id]
    );

    if (existingRows.length === 0) {
      await connection.rollback();
      return Response.json(
        { error: "Allocation not found in the current version." },
        { status: 404 }
      );
    }

    await connection.execute(
      `DELETE FROM BEQUEST_SETTLEMENT
       WHERE settlement_id = ?
         AND version_id = ?`,
      [settlementId, will.current_version_id]
    );

    await connection.commit();

    return Response.json({
      message: "Allocation deleted successfully.",
    });
  } catch (error) {
    if (connection) await connection.rollback();

    console.error("DELETE allocations error:", error);

    return Response.json(
      { error: "Failed to delete allocation." },
      { status: 500 }
    );
  } finally {
    connection?.release();
  }
}
