import { FloatingCards } from "@/components/Home/FloatingCards";
import { Header } from "@/components/Home/Header";

import HeroSection from "@/components/Home/HeroSection";

export default function Home() {
  return (
    <main
      className="relative min-h-screen  overflow-x-hidden bg-background"
      style={{ backgroundColor: "#E3E8ED" }}
    >
      <Header />
      {/* <FloatingCards /> */}
      <HeroSection />
    </main>
  );
}
