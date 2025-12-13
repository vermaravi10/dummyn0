import { ResetPageNavbar } from "@/components/Auth/ResetPageNavbar";

export default function ResetPasswordLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <>
      <ResetPageNavbar />
      {children}
    </>
  );
}
