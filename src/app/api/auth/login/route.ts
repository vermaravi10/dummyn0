import { NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabase/server";

export async function POST(req: Request) {
  try {
    const { email, password } = await req.json();

    if (!email || !password) {
      return NextResponse.json({ error: "Missing credentials" }, { status: 400 });
    }

    const { data, error } = await supabaseServer.auth.signInWithPassword({ email, password });

    if (error || !data.session?.user) {
      return NextResponse.json({ error: "Invalid credentials" }, { status: 401 });
    }

    return NextResponse.json({
      data: {
        session: {
          userId: data.session.user.id,
          email: data.session.user.email ?? null,
        },
      },
    });
  } catch (err) {
    console.error("[AUTH_LOGIN_ERROR]", err);
    return NextResponse.json({ error: "Login failed" }, { status: 500 });
  }
}
