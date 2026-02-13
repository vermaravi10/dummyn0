const PREVIEW_BRIDGE_MARKER = "data-n0-preview-bridge";

const PREVIEW_BRIDGE_SCRIPT = `
<script ${PREVIEW_BRIDGE_MARKER}>
(function () {
  if (window.__N0_PREVIEW_BRIDGE__) return;
  window.__N0_PREVIEW_BRIDGE__ = true;
  document.addEventListener(
    "click",
    function (event) {
      var target = event.target;
      if (!target || !target.closest) return;
      var el = target.closest("[data-n0-id]");
      if (!el) return;
      var nodeId = el.getAttribute("data-n0-id");
      if (!nodeId) return;
      window.parent.postMessage({ type: "n0.preview.click", nodeId: nodeId }, "*");
      if (window.console && window.console.debug) {
        window.console.debug("[n0.preview] click", nodeId);
      }
    },
    true
  );
})();
</script>
`.trim();

export const injectPreviewBridgeHtml = (html: string) => {
  if (!html || html.includes(PREVIEW_BRIDGE_MARKER)) {
    return html;
  }

  if (html.includes("</body>")) {
    return html.replace("</body>", `${PREVIEW_BRIDGE_SCRIPT}\n</body>`);
  }

  if (html.includes("</head>")) {
    return html.replace("</head>", `${PREVIEW_BRIDGE_SCRIPT}\n</head>`);
  }

  return `${html}\n${PREVIEW_BRIDGE_SCRIPT}`;
};

export const injectPreviewBridge = (files: Map<string, string>) => {
  const updated = new Map(files);
  const indexPath =
    updated.has("index.html")
      ? "index.html"
      : Array.from(updated.keys()).find((path) => path.endsWith("/index.html"));

  if (!indexPath) {
    return updated;
  }

  const html = updated.get(indexPath);
  if (!html) {
    return updated;
  }

  updated.set(indexPath, injectPreviewBridgeHtml(html));
  return updated;
};
