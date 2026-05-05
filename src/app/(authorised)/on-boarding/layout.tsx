import { AuthorizedRouteGuard } from "@/components/Auth/AuthorizedRouteGuard";

export default function OnBoardingLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <AuthorizedRouteGuard>{children}</AuthorizedRouteGuard>;
}
