import { NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabase/server";

export async function POST(req: Request) {
  try {
    const { provider, redirectTo } = await req.json();

    if (!provider) {
      return NextResponse.json({ error: "Missing provider" }, { status: 400 });
    }

    const origin = req.headers.get("origin") || "";
    const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || origin;
    const { data, error } = await supabaseServer.auth.signInWithOAuth({
      provider,
      options: {
        redirectTo: redirectTo || `${siteUrl}/on-boarding`,
      },
    });

    if (error || !data?.url) {
      return NextResponse.json({ error: error?.message ?? "OAuth start failed" }, { status: 400 });
    }

    return NextResponse.json({ data: { url: data.url } });
  } catch (err) {
    console.error("[AUTH_OAUTH_ERROR]", err);
    return NextResponse.json({ error: "OAuth start failed" }, { status: 500 });
  }
}
