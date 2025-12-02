"use client";

import { useUIStore } from "@/stores/ui-store";
import { Button } from "@/components/ui/button";

export function SidebarToggle() {
  const sidebarOpen = useUIStore((state) => {
    return state.sidebarOpen;
  });
  const toggleSidebar = useUIStore((state) => state.toggleSidebar);

  console.log("🚀 ~ SidebarToggle ~ sidebarOpen:", sidebarOpen);
  return (
    <Button variant="default" onClick={toggleSidebar}>
      {sidebarOpen ? "Hide sidebar" : "Show sidebar"}
    </Button>
  );
}
