import { SidebarToggle } from "@/components/layout/sidebar-toggle";

export default function Home() {
  return (
    <main className="min-h-screen flex items-center justify-center bg-slate-900">
      <div className="space-y-4 text-center text-white">
        <h1 className="text-3xl font-semibold">Zustand + shadcn test</h1>
        <SidebarToggle />
      </div>
    </main>
  );
}
