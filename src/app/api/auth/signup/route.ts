import { NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabase/server";

export async function POST(req: Request) {
  try {
    const { email, password, name } = await req.json();

    if (!email || !password) {
      return NextResponse.json({ error: "Missing credentials" }, { status: 400 });
    }

    const { data, error } = await supabaseServer.auth.signUp({
      email,
      password,
      options: name ? { data: { full_name: name } } : undefined,
    });

    if (error || !data.user) {
      return NextResponse.json({ error: "Signup failed" }, { status: 400 });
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
    console.error("[AUTH_SIGNUP_ERROR]", err);
    return NextResponse.json({ error: "Signup failed" }, { status: 500 });
  }
}
