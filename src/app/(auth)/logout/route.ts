import { type NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";

export async function POST(req: NextRequest) {
  const authRes = await auth.api.signOut({
    headers: req.headers,
    asResponse: true,
  });

  const res = NextResponse.redirect(new URL("/login", req.url));
  for (const cookie of authRes.headers.getSetCookie()) {
    res.headers.append("set-cookie", cookie);
  }
  return res;
}
