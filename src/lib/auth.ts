import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { db } from "./db";
import { roleSchema, type Role } from "./enums";

const SESSION_COOKIE = "session";
const SESSION_TTL_SECONDS = 60 * 60 * 8; // 8 hour session timeout

function secret() {
  const value = process.env.JWT_SECRET;
  if (!value) {
    throw new Error("JWT_SECRET is not set");
  }
  return new TextEncoder().encode(value);
}

export interface SessionPayload {
  userId: string;
  username: string;
  role: Role;
}

export async function createSession(payload: SessionPayload) {
  const token = await new SignJWT({ ...payload })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${SESSION_TTL_SECONDS}s`)
    .sign(secret());

  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  });
}

// The JWT proves who the user is; the database decides what they may do *now*.
// Re-reading the user on every request means a deactivated account or a changed
// role takes effect immediately instead of when the 8-hour token expires.
// cache() keeps it to one query per request.
export const getSession = cache(async (): Promise<SessionPayload | null> => {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;

  let userId: unknown;
  try {
    const { payload } = await jwtVerify(token, secret(), { algorithms: ["HS256"] });
    userId = payload.userId;
  } catch {
    return null;
  }
  if (typeof userId !== "string") return null;

  const user = await db.user.findUnique({
    where: { id: userId },
    select: { id: true, username: true, role: true, active: true },
  });
  if (!user || !user.active) return null;
  const role = roleSchema.safeParse(user.role);
  if (!role.success) return null;
  return { userId: user.id, username: user.username, role: role.data };
});

export async function destroySession() {
  (await cookies()).delete(SESSION_COOKIE);
}

export async function requireSession(): Promise<SessionPayload> {
  const session = await getSession();
  if (!session) {
    redirect("/session-expired");
  }
  return session;
}
