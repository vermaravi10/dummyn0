import { NextResponse } from "next/server";

// No server-side token store to revoke; respond success to allow client to clear state.
export async function POST() {
  return NextResponse.json({ data: null });
}
