import { updateSession } from "@/lib/supabase/middleware";
import type { NextRequest } from "next/server";

/** Next.js 16 request proxy: refresh Supabase Auth cookies before rendering. */
export async function proxy(request: NextRequest) {
  return updateSession(request);
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
