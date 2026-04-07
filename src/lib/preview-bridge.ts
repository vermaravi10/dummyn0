const PREVIEW_BRIDGE_MARKER = "data-n0-preview-bridge";

const PREVIEW_BRIDGE_SCRIPT = `
<script ${PREVIEW_BRIDGE_MARKER}>
(function () {
  if (window.__N0_PREVIEW_BRIDGE__) return;
  window.__N0_PREVIEW_BRIDGE__ = true;
  function getNodeTextFingerprint(el) {
    if (!el || !el.childNodes || el.childNodes.length !== 1) return "";
    var first = el.childNodes[0];
    if (!first || first.nodeType !== Node.TEXT_NODE) return "";
    var value = (first.nodeValue || "").trim();
    return value || "";
  }
  function getFingerprint(el) {
    if (!el || !el.tagName) return null;
    var parent = el.parentElement;
    var parentTag = parent && parent.tagName ? parent.tagName.toLowerCase() : "root";
    var index = 0;
    if (parent && parent.children) {
      var children = parent.children;
      for (var i = 0; i < children.length; i += 1) {
        if (children[i] === el) {
          index = i;
          break;
        }
      }
    }
    var childCount = el.children ? el.children.length : 0;
    var text = getNodeTextFingerprint(el);
    return (
      String(el.tagName).toLowerCase() +
      "|" +
      parentTag +
      "|" +
      childCount +
      "|" +
      text +
      "|" +
      index
    );
  }
  function toRect(el) {
    if (!el || !el.getBoundingClientRect) return null;
    var rect = el.getBoundingClientRect();
    return {
      left: rect.left,
      top: rect.top,
      width: rect.width,
      height: rect.height
    };
  }
  function isNonEditableTag(tag) {
    if (!tag) return true;
    return (
      tag === "html" ||
      tag === "head" ||
      tag === "body" ||
      tag === "script" ||
      tag === "style" ||
      tag === "meta" ||
      tag === "link" ||
      tag === "title" ||
      tag === "svg" ||
      tag === "path" ||
      tag === "g" ||
      tag === "defs" ||
      tag === "clippath" ||
      tag === "canvas" ||
      tag === "video" ||
      tag === "audio" ||
      tag === "source" ||
      tag === "track" ||
      tag === "iframe"
    );
  }
  function getResolvedTarget(target) {
    if (!target || !target.tagName) return null;
    var selfTag = String(target.tagName || "").toLowerCase();
    if (isNonEditableTag(selfTag)) {
      return target;
    }
    var identified = target.closest ? target.closest("[data-n0-id]") : null;
    return identified || target || null;
  }
  function isEditableTarget(target) {
    var resolved = getResolvedTarget(target);
    if (!resolved || !resolved.tagName) return false;
    var tag = String(resolved.tagName || "").toLowerCase();
    if (isNonEditableTag(tag)) return false;
    if (resolved.closest && resolved.closest("[data-n0-noneditable='true']")) return false;
    return true;
  }
  function getNonEditableReason(target) {
    var resolved = getResolvedTarget(target);
    if (!resolved || !resolved.tagName) return "Element could not be resolved for editing.";
    var tag = String(resolved.tagName || "").toLowerCase();
    if (isNonEditableTag(tag)) {
      return "This element type is not editable in visual mode.";
    }
    if (resolved.closest && resolved.closest("[data-n0-noneditable='true']")) {
      return "Dynamic elements can't be edited visually. Use chat to update this section.";
    }
    return "This element is not editable in visual mode.";
  }
  function getElementAtPoint(x, y) {
    if (typeof x !== "number" || typeof y !== "number") return null;
    var target = document.elementFromPoint(x, y);
    if (!target || !target.tagName) return null;
    return target;
  }
  function postHoverResult(target) {
    if (!target) {
      window.parent.postMessage({ type: "hover-result", rect: null }, "*");
      return;
    }
    var resolved = getResolvedTarget(target);
    var editable = isEditableTarget(target);
    window.parent.postMessage(
      {
        type: "hover-result",
        tagName: String((resolved && resolved.tagName) || "element").toLowerCase(),
        rect: toRect(resolved),
        editable: editable,
        nonEditableReason: editable ? undefined : getNonEditableReason(target),
      },
      "*"
    );
  }
  function postHitTestResult(target) {
    if (!target) {
      window.parent.postMessage({ type: "hit-test-result", rect: null }, "*");
      return;
    }
    var identified = target.closest ? target.closest("[data-n0-id]") : null;
    var source = identified || target;
    var nodeId = identified ? identified.getAttribute("data-n0-id") : null;
    var fingerprint = getFingerprint(source);
    var editable = isEditableTarget(source);
    var styles = null;
    var textContent = null;
    if (source && source.nodeType === 1 && window.getComputedStyle) {
      var computed = window.getComputedStyle(source);
      styles = {
        color: computed.color || "",
        backgroundColor: computed.backgroundColor || "",
        fontSize: computed.fontSize || "",
        fontWeight: computed.fontWeight || "",
        paddingTop: computed.paddingTop || "",
        paddingRight: computed.paddingRight || "",
        paddingBottom: computed.paddingBottom || "",
        paddingLeft: computed.paddingLeft || "",
        marginTop: computed.marginTop || "",
        marginRight: computed.marginRight || "",
        marginBottom: computed.marginBottom || "",
        marginLeft: computed.marginLeft || "",
      };
      textContent = (source.textContent || "").trim();
    }
    window.parent.postMessage(
      {
        type: "hit-test-result",
        tagName: String(source.tagName || "element").toLowerCase(),
        rect: toRect(source),
        nodeId: nodeId || undefined,
        fingerprint: fingerprint || undefined,
        editable: editable,
        nonEditableReason: editable ? undefined : getNonEditableReason(source),
        styleSnapshot: styles || undefined,
        textContent: textContent || undefined,
      },
      "*"
    );
  }
  document.addEventListener(
    "click",
    function (event) {
      var target = event.target;
      if (!target || !target.closest) return;
      var el = target.closest("[data-n0-id]");
      var fingerprintSource = el || target;
      var nodeId = el ? el.getAttribute("data-n0-id") : null;
      var fingerprint = getFingerprint(fingerprintSource);
      var editable = isEditableTarget(fingerprintSource);
      if (!nodeId && !fingerprint) return;
      window.parent.postMessage(
        {
          type: "n0.preview.click",
          nodeId: nodeId || undefined,
          fingerprint: fingerprint || undefined,
          editable: editable,
          nonEditableReason: editable ? undefined : getNonEditableReason(fingerprintSource),
        },
        "*"
      );
      if (window.console && window.console.debug) {
        window.console.debug("[n0.preview] click", nodeId || "(fingerprint)");
      }
    },
    true
  );
  window.addEventListener("message", function (event) {
    var payload = event && event.data;
    if (!payload || typeof payload !== "object") return;
    if (payload.mode === "visual-hover") {
      postHoverResult(getElementAtPoint(Number(payload.x), Number(payload.y)));
      return;
    }
    if (payload.mode === "visual-edit") {
      postHitTestResult(getElementAtPoint(Number(payload.x), Number(payload.y)));
    }
  });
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
