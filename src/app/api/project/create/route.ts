import { NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabase/server";
import { PROJECT_STATUSES } from "@/lib/constants/api-constants";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { workspaceId, prompt } = body;

    const authHeader = req.headers.get("authorization");
    if (!authHeader) {
      return NextResponse.json({ error: "Missing Authorization header" }, { status: 401 });
    }

    const token = authHeader.replace("Bearer ", "");
    const { data, error } = await supabaseServer.auth.getUser(token);
    console.log(data, error)
    if (error || !data.user) {
      return NextResponse.json({ error: "Invalid user" }, { status: 401 });
    }

    const userId = data.user.id;

    if (!workspaceId || !prompt || !userId) {
      return NextResponse.json(
        { error: "Missing required fields" },
        { status: 400 }
      );
    }

    /** Create project */
    const { data: project, error: projectError } = await supabaseServer
      .from("projects")
      .insert({
        workspace_id: workspaceId,
        name: "Untitled Project", //TODO: Project Name is hard-coded for phase-1
        status: PROJECT_STATUSES.generating,
        created_by: userId,
      })
      .select()
      .single();

    if (projectError) throw projectError;

    /** Store prompt */
    await supabaseServer.from("project_prompts").insert({
      project_id: project.id,
      prompt,
      model_used: "stub",
    });

    /** Create placeholder storage snapshot */
    const versionNumber = 1;
    const basePath = `projects/${project.id}/v${versionNumber}`;

    await supabaseServer.storage
      .from("project-code")
      .upload(
        `${basePath}/README.md`,
        Buffer.from("# Placeholder Project"),
        {
          contentType: "text/markdown",
          upsert: false,
        }
      );

    /**Insert project version */
    const { data: version, error: versionError } = await supabaseServer
      .from("project_versions")
      .insert({
        project_id: project.id,
        version_number: versionNumber,
        git_commit_sha: "STUB_PHASE_1", //ToDo: git_commit_sha will not be hard-coded once git integrated
        storage_path: basePath,
        entry_point: "src/index.tsx",
      })
      .select()
      .single();

    if (versionError) throw versionError;

    /**Update project */
    await supabaseServer
      .from("projects")
      .update({
        current_version_id: version.id,
        status: PROJECT_STATUSES.ready,
      })
      .eq("id", project.id);

    /** response */
    return NextResponse.json({
      id: project.id,
      name: project.name,
      status: PROJECT_STATUSES.ready,
      currentVersion: {
        versionNumber,
        entryPoint: version.entry_point,
      },
    });
  } catch (error: any) {
    console.error("Create project failed:", error);
    return NextResponse.json(
      { error: error.message ?? "Internal Server Error" },
      { status: 500 }
    );
  }
}
