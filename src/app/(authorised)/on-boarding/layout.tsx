import { ResetPageNavbar } from "@/components/Auth/ResetPageNavbar";

export default function OnBoardingLayout({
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
