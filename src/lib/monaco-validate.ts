/**
 * Client-side syntax validation using Monaco markers (syntax-only where TS/JS semantic is off).
 */

function languageFromPath(path: string): string {
  const ext = path.split(".").pop()?.toLowerCase() || "";
  const map: Record<string, string> = {
    ts: "typescript",
    tsx: "typescript",
    js: "javascript",
    jsx: "javascript",
    json: "json",
    css: "css",
    scss: "scss",
    less: "less",
    html: "html",
    md: "markdown",
    yaml: "yaml",
    yml: "yaml",
    xml: "xml",
    svg: "xml",
  };
  return map[ext] || "plaintext";
}

/** JSON.parse check for .json files (instant, no Monaco worker). */
function validateJsonFile(path: string, content: string): string | null {
  try {
    JSON.parse(content);
    return null;
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    return `${path}: ${msg}`;
  }
}

export interface MonacoValidationError {
  path: string;
  message: string;
}

/**
 * Validates dirty files. Uses JSON.parse for json; Monaco markers for code languages.
 */
export async function validateDirtyFilesWithMonaco(
  monaco: {
    Uri: { parse: (s: string) => unknown };
    editor: {
      createModel: (
        v: string,
        lang: string,
        uri: unknown,
      ) => { dispose: () => void };
      getModelMarkers: (filter: { resource: unknown }) => Array<{
        severity: number;
        message: string;
        startLineNumber: number;
        startColumn: number;
      }>;
    };
    MarkerSeverity: { Error: number };
  },
  files: Array<{ path: string; content: string }>,
): Promise<MonacoValidationError[]> {
  const out: MonacoValidationError[] = [];
  const errorSev = monaco.MarkerSeverity.Error;

  for (const file of files) {
    const lang = languageFromPath(file.path);

    if (lang === "json") {
      const jsonErr = validateJsonFile(file.path, file.content);
      if (jsonErr) {
        out.push({ path: file.path, message: jsonErr });
      }
      continue;
    }

    if (lang === "plaintext") {
      continue;
    }

    const uriStr = `inmemory://validate/${encodeURIComponent(file.path)}`;
    const uri = monaco.Uri.parse(uriStr);
    const model = monaco.editor.createModel(file.content, lang, uri);

    await new Promise((r) => setTimeout(r, 280));

    const markers = monaco.editor.getModelMarkers({ resource: uri });
    for (const m of markers) {
      if (m.severity === errorSev) {
        out.push({
          path: file.path,
          message: `${file.path} (${m.startLineNumber}:${m.startColumn}): ${m.message}`,
        });
      }
    }
    model.dispose();
  }

  return out;
}
