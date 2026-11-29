
import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import pool from "@/lib/db";
import { RowDataPacket } from "mysql2";

const secretText = process.env.JWT_SECRET;

if (!secretText || secretText.length < 32) {
  throw new Error("JWT_SECRET must be configured with at least 32 characters.");
}

const secret = new TextEncoder().encode(secretText);

export type SessionUser = {
  userId: number;
  email: string;
  role: "USER" | "ADMIN";
};

export async function createSession(user: SessionUser) {
  const token = await new SignJWT(user)
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("8h")
    .sign(secret);

  const cookieStore = await cookies();

  cookieStore.set("will_session", token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 8 * 60 * 60,
  });
}

export async function getSession(): Promise<SessionUser | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get("will_session")?.value;

  if (!token) return null;

  try {
    const { payload } = await jwtVerify(token, secret);

    if (
      typeof payload.userId !== "number" ||
      typeof payload.email !== "string"
    ) {
      return null;
    }

    type RoleRow = RowDataPacket & {
      role: "USER" | "ADMIN";
      account_status: string;
      email: string;
    };

    const [rows] = await pool.execute<RoleRow[]>(
      `SELECT r.role, r.account_status, ue.email
       FROM APP_USER_ROLE r
       JOIN USER_EMAIL ue ON ue.user_id = r.user_id
       WHERE r.user_id = ? AND ue.email = ?
       LIMIT 1`,
      [payload.userId, payload.email]
    );

    const current = rows[0];

    if (!current || current.account_status !== "ACTIVE") {
      return null;
    }

    return {
      userId: payload.userId,
      email: current.email,
      role: current.role,
    };
  } catch {
    return null;
  }
}

export async function clearSession() {
  const cookieStore = await cookies();

  cookieStore.set("will_session", "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
}
