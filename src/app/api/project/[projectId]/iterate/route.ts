import { NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabase/server";

export async function POST(
  req: Request,
  { params }: { params: { projectId: string } }
) {
    console.log('Route Params', params)
  const { projectId } = await params;

  try {
    /** Auth */
    const authHeader = req.headers.get("authorization");
    if (!authHeader) {
      return NextResponse.json({ error: "Missing Authorization header" }, { status: 401 });
    }

    const token = authHeader.replace("Bearer ", "");
    const { data: authData, error: authError } =
      await supabaseServer.auth.getUser(token);

    if (authError || !authData.user) {
      return NextResponse.json({ error: "Invalid user" }, { status: 401 });
    }

    const userId = authData.user.id;

    /** Parse body */
    const { prompt } = await req.json();
    if (!prompt) {
      return NextResponse.json({ error: "Prompt is required" }, { status: 400 });
    }

    /** Ensure project exists */
    // console.log("ITERATE PARAMS:", params);
    // console.log("PROJECT ID:", projectId);

    const { data: project, error: projectError } = await supabaseServer
      .from("projects")
      .select("id")
      .eq("id", projectId)
      .single();

    if (projectError || !project) {
        console.log(projectError, project)
      return NextResponse.json({ error: "Project not found" , details: projectError}, { status: 404 });
    }

    /** Append prompt (immutable history) */
    await supabaseServer.from("project_prompts").insert({
      project_id: projectId,
      prompt,
      model_used: "stub", //TODO: git_commit_sha will be hard-coded till AI model is integrated
    });

    /** Compute next version number */
    const { data: latestVersion } = await supabaseServer
      .from("project_versions")
      .select("version_number")
      .eq("project_id", projectId)
      .order("version_number", { ascending: false })
      .limit(1)
      .single();

    const nextVersionNumber = (latestVersion?.version_number ?? 0) + 1;

    /** 6Upload new snapshot (placeholder) */
    const basePath = `projects/${projectId}/v${nextVersionNumber}`;

    const { error: uploadError } = await supabaseServer.storage
      .from("project-code")
      .upload(
        `${basePath}/README.md`,
        Buffer.from(`# Placeholder Project v${nextVersionNumber}`),
        {
          contentType: "text/markdown",
          upsert: false,
        }
      );

    if (uploadError) throw uploadError;

    /** Insert new version */
    const { data: version, error: versionError } = await supabaseServer
      .from("project_versions")
      .insert({
        project_id: projectId,
        version_number: nextVersionNumber,
        git_commit_sha: `stub-${nextVersionNumber}`, //TODO: git_commit_sha will be hard-coded till git is integrated
        storage_path: basePath,
        entry_point: "src/index.tsx",
      })
      .select()
      .single();

    if (versionError) throw versionError;

    /** Update project pointer */
    await supabaseServer
      .from("projects")
      .update({
        current_version_id: version.id,
      })
      .eq("id", projectId);

    /** Response */
    return NextResponse.json({
      id: projectId,
      currentVersion: {
        versionNumber: nextVersionNumber,
        entryPoint: version.entry_point,
      },
    });
  } catch (error: any) {
    console.error("Iteration failed:", error);
    return NextResponse.json(
      { error: error.message ?? "Internal Server Error" },
      { status: 500 }
    );
  }
}
