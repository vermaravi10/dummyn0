import { NextRequest, NextResponse } from "next/server";
import { aiProviderPaths, proxyAiAction } from "@/lib/server/ai-orchestrator";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  let payload: Record<string, unknown> | null = null;
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const response = await proxyAiAction(
    aiProviderPaths.multiselect,
    payload ?? {}
  );
  const body = await response.text();

  if (!response.ok) {
    return NextResponse.json(
      { error: "AI provider error", details: body },
      { status: response.status }
    );
  }

  return new NextResponse(body, { status: response.status });
}
