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
      return NextResponse.json(
        { error: error?.message ?? "Invalid credentials" },
        { status: 401 }
      );
    }

    const session = data.session;

    // Fetch profile for display purposes
    const { data: profile } = await supabaseServer
      .from("profile")
      .select("*")
      .eq("id", session.user.id)
      .single();

    const fullName = profile?.full_name || (session.user.user_metadata as any)?.full_name || null;
    const workspaceName = fullName ? `${fullName.split(" ")?.[0] ?? fullName}'s Workspace` : null;

    return NextResponse.json({
      data: {
        session: {
          userId: session.user.id,
          email: session.user.email ?? null,
          accessToken: session.access_token,
          refreshToken: session.refresh_token ?? null,
          profile: profile ?? { id: session.user.id, full_name: fullName, email: session.user.email },
          workspaceName,
        },
      },
    });
  } catch (err) {
    console.error("[AUTH_LOGIN_ERROR]", err);
    return NextResponse.json({ error: "Login failed" }, { status: 500 });
  }
}
