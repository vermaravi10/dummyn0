"use client";

interface GithubInstallAuthMockProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onInstallAuthorize?: () => void;
  zIndexClassName?: string;
}

export function GithubInstallAuthMock({
  open,
  onOpenChange,
  onInstallAuthorize,
  zIndexClassName = "z-[1420]",
}: GithubInstallAuthMockProps) {
  if (!open) return null;

  return (
    <div
      className={`fixed inset-0 ${zIndexClassName} bg-black/65 flex items-center justify-center p-4`}
    >
      <div className="w-full max-w-[430px] rounded-xl border border-[#1D2C40] bg-[#0E1C2B] shadow-2xl overflow-hidden">
        <div className="h-7 bg-[#1A2838] px-3 flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#FF5F57]" />
            <span className="h-2.5 w-2.5 rounded-full bg-[#FFBD2E]" />
            <span className="h-2.5 w-2.5 rounded-full bg-[#28C840]" />
          </div>
          <p className="text-[10px] text-white/90">Installing n0.app</p>
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            className="text-white/70 text-xs px-1"
            aria-label="Close installation mock"
          >
            x
          </button>
        </div>

        <div className="p-3 border-b border-[#1E3146]">
          <div className="h-6 rounded bg-[#1A2838] text-[10px] px-2 flex items-center text-white/70">
            github.com/apps/n0-app/installations/new/permissions...
          </div>
        </div>

        <div className="p-4 space-y-3 text-[#C9D4E0]">
          <div className="mx-auto h-14 w-14 rounded-full bg-white/90" />
          <p className="text-center text-xl font-semibold text-white">
            Install & Authorize N0.app
          </p>

          <div className="rounded-lg border border-[#1E3146] p-3 space-y-2 text-[11px]">
            <p className="text-white/90">Install & Authorize on your organization</p>
            <p>All repositories</p>
            <p>Read access to metadata</p>
            <p>Read and write access to administration, code, and workflows</p>
          </div>

          <div className="flex items-center gap-2 pt-1">
            <button
              type="button"
              onClick={() => {
                onOpenChange(false);
                onInstallAuthorize?.();
              }}
              className="h-8 flex-1 rounded bg-[#16A34A] text-xs font-medium text-white"
            >
              Install & Authorize
            </button>
            <button
              type="button"
              onClick={() => onOpenChange(false)}
              className="h-8 flex-1 rounded bg-[#25384C] text-xs text-white"
            >
              Cancel
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
