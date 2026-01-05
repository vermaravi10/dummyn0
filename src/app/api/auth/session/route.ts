import { NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabase/server";

export async function GET(req: Request) {
  try {
    const authHeader = req.headers.get("authorization");
    if (!authHeader) {
      return NextResponse.json({ error: "Missing Authorization header" }, { status: 401 });
    }

    const token = authHeader.replace("Bearer ", "");
    const { data, error } = await supabaseServer.auth.getUser(token);

    if (error || !data.user) {
      return NextResponse.json({ error: "Invalid user" }, { status: 401 });
    }

    return NextResponse.json({
      data: {
        session: {
          userId: data.user.id,
          email: data.user.email ?? null,
        },
      },
    });
  } catch (err) {
    console.error("[AUTH_SESSION_ERROR]", err);
    return NextResponse.json({ error: "Failed to fetch session" }, { status: 500 });
  }
}
