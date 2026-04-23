import { UnauthorisedRouteGuard } from "@/components/Auth/UnauthorisedRouteGuard";

export default function UnauthorisedLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <UnauthorisedRouteGuard>{children}</UnauthorisedRouteGuard>;
}
