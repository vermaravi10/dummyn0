import { NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabase/server";

export async function POST(req: Request) {
  try {
    const { email, password, name } = await req.json();

    if (!email || !password) {
      return NextResponse.json({ error: "Missing credentials" }, { status: 400 });
    }

    // Check if user already exists
    const { data: existingUsers } = await supabaseServer.auth.admin.listUsers({
      email,
    });

    const existingUser = existingUsers?.users?.find((u) => u.email?.toLowerCase() === email.toLowerCase());

    if (existingUser) {
      const { data: profile } = await supabaseServer
        .from("profile")
        .select("*")
        .eq("id", existingUser.id)
        .single();

      if (profile?.full_name) {
        return NextResponse.json(
          { error: "User already registered. Please login.", code: "user_exists" },
          { status: 409 }
        );
      }

      return NextResponse.json(
        {
          error: "User already registered. Please complete your profile.",
          code: "profile_incomplete",
          userId: existingUser.id,
          email: existingUser.email,
        },
        { status: 409 }
      );
    }

    const { data, error } = await supabaseServer.auth.signUp({
      email,
      password,
      options: name ? { data: { full_name: name } } : undefined,
    });

    if (error || !data.user) {
      return NextResponse.json({ error: error }, { status: 400 });
    }

    const session = data.session;

    return NextResponse.json({
      data: {
        session: {
          userId: data.user.id,
          email: data.user.email ?? null,
          accessToken: session?.access_token ?? null,
          refreshToken: session?.refresh_token ?? null,
        },
      },
    });
  } catch (err) {
    console.error("[AUTH_SIGNUP_ERROR]", err);
    return NextResponse.json({ error: "Signup failed" }, { status: 500 });
  }
}
