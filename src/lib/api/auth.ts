import type { ApiResult } from "./types";

export type Profile = {
  id: string;
  full_name?: string | null;
  email?: string | null;
  platform_preferences?: string[] | null;
  project_type?: string | null;
  is_email_verified?: boolean | null;
};

export type Session = {
  userId: string;
  email: string | null;
  accessToken?: string | null;
  refreshToken?: string | null;
  profile?: Profile | null;
  workspaceName?: string | null;
};

export type AuthResponse = ApiResult<{ session: Session }>;
