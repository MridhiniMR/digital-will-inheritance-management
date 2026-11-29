
import { NextRequest, NextResponse } from "next/server";
import pool from "@/lib/db";
import { getSession } from "@/lib/auth";

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function POST(
  request: NextRequest,
  { params }: RouteContext
) {
  try {
    // 1. Verify login session
    const session = await getSession();

    if (!session) {
      return NextResponse.json(
        { message: "Unauthorized. Please log in." },
        { status: 401 }
      );
    }

    // 2. Validate will ID
    const { id } = await params;
    const willId = Number(id);

    if (!Number.isSafeInteger(willId) || willId <= 0) {
      return NextResponse.json(
        { message: "Invalid will ID." },
        { status: 400 }
      );
    }

    // 3. Call the existing MySQL stored procedure
    // The procedure verifies ownership and draft status.
    await pool.query(
      "CALL sp_finalize_will(?, ?)",
      [willId, session.userId]
    );

    // 4. Return success
    return NextResponse.json({
      message: "Will finalized successfully.",
      will_id: willId,
      status: "FINALIZED",
    });
  } catch (error: unknown) {
    console.error("Will finalization error:", error);

    const dbError = error as {
      code?: string;
      sqlState?: string;
      message?: string;
    };

    // Handle validation errors raised by the stored procedure
    if (
      dbError.sqlState === "45000" ||
      dbError.code === "ER_SIGNAL_EXCEPTION"
    ) {
      return NextResponse.json(
        {
          message: dbError.message || "Unable to finalize this will.",
        },
        { status: 400 }
      );
    }

    return NextResponse.json(
      { message: "An internal server error occurred." },
      { status: 500 }
    );
  }
}
