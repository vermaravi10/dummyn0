import { NextRequest, NextResponse } from "next/server";
import { injectPreviewBridgeHtml } from "@/lib/preview-bridge";
import { normalizePreviewTargetUrl } from "@/lib/preview-proxy";

const REQUEST_TIMEOUT_MS = 20000;

const HOP_BY_HOP_HEADERS = new Set([
  "connection",
  "keep-alive",
  "proxy-authenticate",
  "proxy-authorization",
  "te",
  "trailer",
  "transfer-encoding",
  "upgrade",
  "host",
  "content-length",
]);

const stripHopByHopHeaders = (headers: Headers): Headers => {
  const cleaned = new Headers();
  for (const [key, value] of headers.entries()) {
    if (!HOP_BY_HOP_HEADERS.has(key.toLowerCase())) {
      cleaned.set(key, value);
    }
  }
  return cleaned;
};

const extractTargetFromReferer = (
  request: NextRequest,
  projectId: string
): string | null => {
  const referer = request.headers.get("referer");
  if (!referer) return null;

  try {
    const refererUrl = new URL(referer);
    const expectedPrefix = `/api/preview/apps/${encodeURIComponent(projectId)}`;
    if (!refererUrl.pathname.startsWith(expectedPrefix)) {
      return null;
    }
    return normalizePreviewTargetUrl(
      refererUrl.searchParams.get("target") ?? ""
    );
  } catch {
    return null;
  }
};

const resolveTarget = (request: NextRequest, projectId: string): URL | null => {
  const directTarget = normalizePreviewTargetUrl(
    request.nextUrl.searchParams.get("target") ?? ""
  );
  const refererTarget = extractTargetFromReferer(request, projectId);
  const target = directTarget ?? refererTarget;
  if (!target) return null;

  try {
    return new URL(target);
  } catch {
    return null;
  }
};

const resolveUpstreamUrl = (
  target: URL,
  pathSegments: string[],
  request: NextRequest
): URL => {
  if (pathSegments.length === 0) {
    return target;
  }

  const relativePath = pathSegments.join("/");
  const upstream = new URL(`/${relativePath}`, target.origin);

  // Preserve request query params except target.
  for (const [key, value] of request.nextUrl.searchParams.entries()) {
    if (key === "target") continue;
    upstream.searchParams.set(key, value);
  }

  return upstream;
};

const buildLocationNormalizeScript = (
  projectId: string,
  target: URL
): string => {
  const proxyPrefix = `/api/preview/apps/${encodeURIComponent(projectId)}`;
  const targetPath = /^\/apps\/[^/]+\/?$/.test(target.pathname)
    ? "/"
    : target.pathname || "/";

  return `<script data-n0-proxy-location-normalizer>(function(){try{var proxyPrefix=${JSON.stringify(
    proxyPrefix
  )};if(!window.location.pathname.startsWith(proxyPrefix)){return;}var desiredPath=${JSON.stringify(
    targetPath
  )};var next=desiredPath+window.location.search+window.location.hash;window.history.replaceState(window.history.state,"",next);}catch(_e){}})();</script>`;
};

/**
 * Keep React Router / SPA navigations under the preview proxy path and preserve
 * the `target` query param so upstream resolution keeps working.
 */
const buildSpaNavigationBridgeScript = (projectId: string): string => {
  const proxyPrefix = `/api/preview/apps/${encodeURIComponent(projectId)}`;
  return `<script data-n0-proxy-spa-bridge>(function(){try{if(window.__N0_PREVIEW_SPA_BRIDGE__)return;window.__N0_PREVIEW_SPA_BRIDGE__=true;var proxyPrefix=${JSON.stringify(
    proxyPrefix
  )};var qs=window.location.search||"";if(qs.indexOf("target=")<0)return;var proxyQuery=qs.charAt(0)==="?"?qs.slice(1):qs;function withProxyQuery(u){if(!u||u.indexOf("target=")>=0)return u;var join=u.indexOf("?")>=0?"&":"?";return u+join+proxyQuery;}function toProxy(urlStr){if(urlStr==null)return urlStr;var s=String(urlStr);if(s.indexOf(proxyPrefix)===0)return withProxyQuery(s);try{var u=new URL(s,window.location.href);if(u.origin!==window.location.origin)return urlStr;if(u.pathname.indexOf(proxyPrefix)===0)return withProxyQuery(u.pathname+u.search+u.hash);if(u.pathname.indexOf("/api/")===0&&u.pathname.indexOf(proxyPrefix)!==0)return urlStr;var rel=u.pathname.replace(/^\\//,"");var out=proxyPrefix+"/"+rel+u.search+u.hash;return withProxyQuery(out);}catch(_e){return urlStr;}}["pushState","replaceState"].forEach(function(name){var orig=history[name];history[name]=function(state,title,url){if(url==null||url==="")return orig.call(history,state,title,url);return orig.call(history,state,title,toProxy(url));};});document.addEventListener("click",function(e){if(e.defaultPrevented)return;var t=e.target;if(!t||!t.closest)return;var a=t.closest("a[href]");if(!a||a.target==="_blank"||a.getAttribute("download"))return;var href=a.getAttribute("href");if(!href||href.charAt(0)==="#")return;if(/^(mailto:|tel:|javascript:)/i.test(href))return;try{var u=new URL(href,window.location.href);if(u.origin!==window.location.origin)return;if(u.pathname.indexOf(proxyPrefix)===0)return;if(u.pathname.indexOf("/api/")===0&&u.pathname.indexOf(proxyPrefix)!==0)return;e.preventDefault();window.location.assign(withProxyQuery(toProxy(u.pathname+u.search+u.hash)));}catch(_err){}}},false);}catch(_e){}})();</script>`;
};

const rewriteHtmlForProxy = (
  html: string,
  projectId: string,
  target: URL
): string => {
  const proxyPrefix = `/api/preview/apps/${encodeURIComponent(projectId)}`;

  const rewriteAttr = html.replace(
    /(\s(?:src|href|action|poster|data)=["'])\/(?!\/)/gi,
    `$1${proxyPrefix}/`
  );

  const rewriteCssUrls = rewriteAttr.replace(
    /url\((['"]?)\/(?!\/)/gi,
    `url($1${proxyPrefix}/`
  );

  const rewriteSrcSet = rewriteCssUrls.replace(
    /(\ssrcset=["'][^"']*?)\s\/(?!\/)/gi,
    `$1 ${proxyPrefix}/`
  );

  const withBridge = injectPreviewBridgeHtml(rewriteSrcSet);
  const normalizerScript = buildLocationNormalizeScript(projectId, target);
  const spaBridgeScript = buildSpaNavigationBridgeScript(projectId);
  const headScripts = `${normalizerScript}\n${spaBridgeScript}`;

  if (withBridge.includes("</head>")) {
    return withBridge.replace("</head>", `${headScripts}\n</head>`);
  }
  if (withBridge.includes("<body")) {
    return withBridge.replace(/<body([^>]*)>/i, `<body$1>\n${headScripts}`);
  }
  return `${headScripts}\n${withBridge}`;
};

const makeProxyError = (message: string, status = 400): NextResponse =>
  NextResponse.json(
    {
      ok: false,
      error: message,
    },
    { status }
  );

export const proxyPreviewRequest = async ({
  request,
  projectId,
  pathSegments,
}: {
  request: NextRequest;
  projectId: string;
  pathSegments: string[];
}): Promise<NextResponse> => {
  const target = resolveTarget(request, projectId);
  if (!target) {
    return makeProxyError("Missing or invalid target URL for preview proxy.");
  }

  const upstreamUrl = resolveUpstreamUrl(target, pathSegments, request);
  const headers = stripHopByHopHeaders(request.headers);
  headers.set("accept-encoding", "identity");
  headers.set("origin", target.origin);
  headers.set("referer", target.origin);

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const body =
      request.method === "GET" || request.method === "HEAD"
        ? undefined
        : await request.arrayBuffer();

    const upstreamResponse = await fetch(upstreamUrl, {
      method: request.method,
      headers,
      body,
      redirect: "manual",
      signal: controller.signal,
    });

    const responseHeaders = stripHopByHopHeaders(upstreamResponse.headers);
    responseHeaders.delete("x-frame-options");
    responseHeaders.delete("content-security-policy");
    responseHeaders.delete("content-security-policy-report-only");

    const contentType = upstreamResponse.headers.get("content-type") ?? "";
    const isHtml = contentType.toLowerCase().includes("text/html");

    if (isHtml) {
      const html = await upstreamResponse.text();
      const bridgedHtml = rewriteHtmlForProxy(html, projectId, target);
      return new NextResponse(bridgedHtml, {
        status: upstreamResponse.status,
        statusText: upstreamResponse.statusText,
        headers: responseHeaders,
      });
    }

    return new NextResponse(upstreamResponse.body, {
      status: upstreamResponse.status,
      statusText: upstreamResponse.statusText,
      headers: responseHeaders,
    });
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") {
      return makeProxyError("Preview proxy request timed out.", 504);
    }
    return makeProxyError("Preview proxy request failed.", 502);
  } finally {
    clearTimeout(timeout);
  }
};
