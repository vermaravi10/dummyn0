import { Metadata } from "next";
import { AuthorizedRouteGuard } from "@/components/Auth/AuthorizedRouteGuard";

export const metadata: Metadata = {
  title: "Project Playground",
};

export default function ProjectLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <AuthorizedRouteGuard>{children}</AuthorizedRouteGuard>;
}
