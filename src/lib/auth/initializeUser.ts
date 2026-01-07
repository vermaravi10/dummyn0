import { auth } from "./index";

// Thin wrapper maintained for backward compatibility. Delegates to the stable auth facade.
export async function initializeUser(userId: string, fullName?: string, email?: string) {
  const response = await auth.initializeUser(userId, fullName, email);
  return response;
}
