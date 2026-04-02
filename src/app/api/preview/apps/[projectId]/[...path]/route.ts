import { NextRequest, NextResponse } from "next/server";
import { proxyPreviewRequest } from "@/lib/preview-proxy-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const handle = async (
  request: NextRequest,
  {
    params,
  }: { params: Promise<{ projectId: string; path: string[] }> }
): Promise<NextResponse> => {
  const { projectId, path } = await params;
  return proxyPreviewRequest({
    request,
    projectId,
    pathSegments: path ?? [],
  });
};

export const GET = handle;
export const POST = handle;
export const PUT = handle;
export const PATCH = handle;
export const DELETE = handle;
export const OPTIONS = handle;
export const HEAD = handle;

