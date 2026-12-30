import { NextResponse, type NextRequest } from "next/server";
import { userClient } from "./lib/session";

// Refreshes the session of someone who is signed in. The database decides what they can read.
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });
  if (!request.cookies.getAll().some((c) => c.name.includes("auth-token"))) return response;
  await userClient({
    getAll: () => request.cookies.getAll(),
    setAll(changes) {
      for (const { name, value } of changes) request.cookies.set(name, value);
      response = NextResponse.next({ request });
      for (const { name, value, options } of changes) response.cookies.set(name, value, options);
    },
  }).auth.getUser();
  return response;
}

export const config = { matcher: ["/library", "/search", "/admin", "/account", "/welcome", "/join/:path*", "/reset-password", "/documents/:path*", "/api/documents", "/api/unanswered"] };
