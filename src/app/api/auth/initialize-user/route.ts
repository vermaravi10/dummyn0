import { NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabase/server";
import { WORKSPACE_MEMBER_ROLES, WORKSPACE_MEMBER_STATUSES } from "@/lib/constants/api-constants";
/**
 * Initializes a user after signup.
 *
 * Expects JSON body:
 * {
 *   userId: string,
 *   fullName?: string,
 *   email?: string
 * }
 *
 * Creates/updates profile, creates a workspace, and assigns owner role.
 */
export async function POST(req: Request) {
  try {
    const { userId, fullName, email, platformPreferences, projectType } = await req.json();

    if (!userId) {
      return NextResponse.json({ error: "Missing userId" }, { status: 400 });
    }

    // 1) Upsert profile with minimal columns to avoid schema mismatches.
    const profilePayload: Record<string, unknown> = { id: userId };
    // Only include optional fields if they are provided; if your schema lacks these, remove them server-side.
    if (fullName !== undefined) profilePayload.full_name = fullName;
    if (email !== undefined) profilePayload.email = email;
    if (Array.isArray(platformPreferences)) profilePayload.platform_preferences = platformPreferences;
    if (projectType !== undefined) profilePayload.project_type = projectType;
    profilePayload.updated_at = new Date().toISOString();

    const { error: profileError } = await supabaseServer
      .from("profile")
      .upsert(profilePayload, { onConflict: "id" });

    if (profileError) {
      console.error("[INITIALIZE_USER_PROFILE_ERROR]", profileError);
      return NextResponse.json(
        { error: "Failed to create profile", details: profileError?.message },
        { status: 500 }
      );
    }

    // 2) Create workspace using first name if available
    const firstName = fullName?.trim()?.split(" ")?.[0];
    const workspaceName = firstName ? `${firstName}'s Workspace` : "My Workspace";
    const { data: workspace, error: workspaceError } = await supabaseServer
      .from("workspaces")
      .insert({
        name: workspaceName,
        owner_id: userId,
      })
      .select()
      .single();

    if (workspaceError || !workspace) {
      console.error("[INITIALIZE_USER_WORKSPACE_ERROR]", workspaceError);
      return NextResponse.json({ error: "Failed to create workspace" }, { status: 500 });
    }

    // 3) Add owner membership
    const { error: memberError } = await supabaseServer.from("workspace_members").insert({
      workspace_id: workspace.id,
      user_id: userId,
      role: WORKSPACE_MEMBER_ROLES.owner,
      status: WORKSPACE_MEMBER_STATUSES.active,
    });
    // To-Do : Role and Status assignment will be dynamic.
    if (memberError) {
      console.error("[INITIALIZE_USER_MEMBER_ERROR]", memberError);
      return NextResponse.json({ error: "Failed to assign workspace role" }, { status: 500 });
    }

    // 4) Fetch full profile row to return to client
    const { data: profileRow } = await supabaseServer
      .from("profile")
      .select("*")
      .eq("id", userId)
      .single();

    return NextResponse.json({
      data: {
        initialized: true,
        workspaceId: workspace.id,
        workspaceName,
        profile: profileRow ?? null,
      },
    });
  } catch (err) {
    console.error("[INITIALIZE_USER_ERROR]", err);
    return NextResponse.json({ error: "Failed to initialize user" }, { status: 500 });
  }
}
