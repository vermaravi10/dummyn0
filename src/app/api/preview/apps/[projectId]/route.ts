import { NextRequest, NextResponse } from "next/server";
import { proxyPreviewRequest } from "@/lib/preview-proxy-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const handle = async (
  request: NextRequest,
  { params }: { params: Promise<{ projectId: string }> }
): Promise<NextResponse> => {
  const { projectId } = await params;
  return proxyPreviewRequest({
    request,
    projectId,
    pathSegments: [],
  });
};

export const GET = handle;
export const POST = handle;
export const PUT = handle;
export const PATCH = handle;
export const DELETE = handle;
export const OPTIONS = handle;
export const HEAD = handle;

