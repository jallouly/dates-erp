"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { createSession } from "@/lib/auth";
import { hashPassword, verifyPassword } from "@/lib/password";
import { roleSchema } from "@/lib/enums";
import { ipAllowed, isLocked, recordFailure, recordSuccess } from "@/lib/rateLimit";

const loginSchema = z.object({
  username: z.string().trim().min(1),
  password: z.string().min(1),
});

// Error codes, not free text, go in the URL so the login page can't be made
// to display attacker-chosen messages. The page maps codes to text.
const INVALID_CREDENTIALS = "invalid";
const LOCKED_OUT = "locked";

function fail(code: string): never {
  redirect(`/login?error=${code}`);
}

// Unknown usernames are checked against a dummy hash so the response time
// doesn't reveal which accounts exist.
let dummyHash: Promise<string> | null = null;
const getDummyHash = () => (dummyHash ??= hashPassword("not-a-real-password-1A"));

export async function loginAction(formData: FormData) {
  const parsed = loginSchema.safeParse({
    username: formData.get("username"),
    password: formData.get("password"),
  });
  if (!parsed.success) {
    fail(INVALID_CREDENTIALS);
  }

  const { username, password } = parsed.data;
  const key = username.toLowerCase();

  const h = await headers();
  const ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "local";
  if (!ipAllowed(ip) || isLocked(key)) {
    fail(LOCKED_OUT);
  }

  const user = await db.user.findUnique({ where: { username } });
  const ok = await verifyPassword(password, user?.passwordHash ?? (await getDummyHash()));
  if (!user || !user.active || !ok) {
    recordFailure(key);
    fail(INVALID_CREDENTIALS);
  }

  recordSuccess(key);
  await createSession({
    userId: user.id,
    username: user.username,
    role: roleSchema.parse(user.role),
  });

  redirect("/");
}
