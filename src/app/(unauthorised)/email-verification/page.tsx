import { Suspense } from "react";
import { EmailVerificationFlow } from "@/components/Auth/EmailVerificationFlow";

export default function EmailVerificationPage() {
  return (
    <Suspense fallback={null}>
      <EmailVerificationFlow />
    </Suspense>
  );
}
