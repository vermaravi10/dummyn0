export const NEST_API_ERROR_CODES = {
  invalidContract: "invalid_contract",
  missingUserId: "missing_user_id",
  unauthorized: "unauthorized",
  requestInvalid: "request_invalid",
} as const;

export const NEST_API_ERROR_MESSAGES = {
  missingUserIdentifier: "Missing user identifier",
  missingUserId: "Missing userId",
  noActiveSession: "No active session",
  workspaceIdRequired: "Workspace id is required",
  workspaceNameRequired: "Workspace name is required",
  workspaceSlugGenerationFailed: "Workspace slug could not be generated",
  invalidWorkspaceResponse: "Invalid workspace response",
  missingProjectId: "Missing projectId",
  promptRequired: "Prompt is required",
  missingRequiredFields: "Missing required fields",
  invalidProjectResponse: "Invalid project response",
  invalidProjectVersionResponse: "Invalid project version response",
  invalidProjectSummaryResponse: "Invalid project summary response",
  invalidPromptHistoryResponse: "Invalid Prompt history response",
} as const;

