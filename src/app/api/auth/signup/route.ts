import { NextRequest, NextResponse } from "next/server";

/**
 * Signup API route
 * 
 * Note: This route exists for Next.js type checking purposes.
 * Actual signup is handled client-side via Supabase in src/lib/api/auth.ts
 */
export async function POST(request: NextRequest) {
  // This route is not used - signup is handled client-side
  return NextResponse.json(
    { error: "Signup is handled client-side via Supabase" },
    { status: 404 }
  );
}
