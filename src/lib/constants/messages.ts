type MessageTemplate = string | ((params: any) => string);

const MESSAGE_CATALOG = {
  "auth.login.success": "Logged in successfully.",
  "auth.logout.success": "Logged out successfully.",
  "auth.signup.success.completeProfile":
    "Signup successful. Please complete your profile.",
  "auth.signup.accountExists.completeProfile":
    "Account already exists. Please complete your profile.",
  "auth.password.update.success": "Password updated successfully",
  "auth.profile.complete.warning": "Please complete your profile.",
  "account.profile.copyUrl.failed": "Failed to copy profile URL",
  "account.authenticator.enabled": "Authenticator app enabled",
  "account.phone.enabled": "Phone authentication enabled",
  "account.deleted.success": "Account deleted successfully",
  "workspace.create.success": "Workspace created successfully",
  "workspace.create.failed": "Failed to create workspace",
  "workspace.delete.success": "Workspace deleted successfully",
  "workspace.delete.failed": "Failed to delete workspace",
  "project.create.success": "Project created.",
  "project.build.start.failed": "Failed to start building your project",
  "playground.history.restore.success": "History restored",
  "playground.history.snapshot.load.failed": "Failed to load history snapshot",
  "playground.history.restore.failed": "Failed to restore history",
  "playground.history.loading": "Loading history...",
  "playground.history.empty": "No history available",
  "playground.sidebar.open": "Open sidebar",
  "playground.sidebar.close": "Close sidebar",
  "playground.view.code": "Code",
  "playground.view.restricted.noCode": "Restricted: No code files available",
  "playground.preview.rebuild.title":
    "Rebuild preview (restart webcontainer and regenerate)",
  "playground.preview.rebuilding.title": "Rebuilding preview...",
  "playground.preview.noFilesystem": "No filesystem available",
  "playground.preview.retry.inProgress": "Feature not implemented",
  "playground.preview.updated.success": "Preview updated successfully",
  "playground.publish.action": "Publish",
  "playground.multiselect.disabled": "Multiselect is disabled for now.",
  "playground.multiselect.submit.failed": ({ error }: { error: unknown }) =>
    `Failed to submit options ${String(error)}`,
  "playground.suggestion.projectId.missing": "Project ID not available",
  "playground.suggestion.disabled": "Suggestions are disabled for now.",
  "playground.suggestion.submit.failed": ({ error }: { error: unknown }) =>
    `Failed to submit suggestion: ${String(error)}`,
  "integration.open.configure.success": "Open Integrations to configure.",
  "integration.authorization.success": "Authorization successful",
  "people.role.update.success": "Role updated successfully",
  "people.invite.success": ({ count }: { count: number }) =>
    `Successfully invited ${count} user${count === 1 ? "" : "s"}`,
  "people.remove.one.success": "Successfully removed 1 member",
  "share.remove.one.success": "Removed (1) User Successfully",
  "share.copyLink.failed": "Unable to copy link",
  "share.invite.success": ({ count }: { count: number }) =>
    `Successfully invited ${count} user${count === 1 ? "" : "s"} to the project`,
  "error.auth.emailNotConfirmed": "Please verify your email before logging in.",
  "error.auth.userExists": "Account already exists. Please log in.",
  "error.auth.sessionExpired": "Session expired. Please log in again.",
  "error.auth.unauthorized": "You are not authorized. Please log in again.",
  "error.auth.forbidden": "You do not have permission to perform this action.",
  "error.request.invalid": "Invalid request. Please check your input.",
  "error.resource.notFound": "Requested resource was not found.",
  "error.storage.conflict":
    "This resource already exists. Please try a different value.",
  "error.network.unavailable":
    "Network error. Please check your connection and try again.",
  "error.server.unexpected": "Server error. Please try again in a moment.",
  "generic.retry.error": "Something went wrong. Please try again.",
} as const satisfies Record<string, MessageTemplate>;

type MessageCatalog = typeof MESSAGE_CATALOG;

export type MessageKey = keyof MessageCatalog;
export type MessageParams<K extends MessageKey> = MessageCatalog[K] extends (
  params: infer P,
) => string
  ? P
  : never;

export function msg<K extends MessageKey>(
  key: K,
  ...args: MessageCatalog[K] extends (params: any) => string
    ? [params: MessageParams<K>]
    : []
): string {
  const entry = MESSAGE_CATALOG[key];
  if (typeof entry === "function") {
    const formatter = entry as (params: MessageParams<K>) => string;
    return formatter(args[0] as MessageParams<K>);
  }
  return entry;
}

export { MESSAGE_CATALOG };
