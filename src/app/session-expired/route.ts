import { NextResponse } from "next/server";

// Reached when a still-valid JWT belongs to a user who was deactivated or
// deleted: clear the cookie, then go to the login page.
export async function GET(request: Request) {
  const res = NextResponse.redirect(new URL("/login", request.url));
  res.cookies.delete("session");
  return res;
}
