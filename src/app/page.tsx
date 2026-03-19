"use client";

import { Header } from "@/components/Home/Header";
import HeroSection from "@/components/Home/HeroSection";
import { HomeAnimation } from "@/components/Home/HomeAnimation";
import { useEffect } from "react";
import { clearPlaygroundStores } from "@/lib/store-cleanup";

export default function Home() {
  // Clear playground stores when navigating to home
  useEffect(() => {
    clearPlaygroundStores();
  }, []);

  return (
    <main
      className="relative min-h-screen overflow-x-hidden bg-background"
      style={{
        background:
          "radial-gradient(circle at 50% 35%, rgba(99, 102, 241, 0.08), transparent 60%), linear-gradient(180deg, #f8fafc 0%, #eef2f7 100%)",
      }}
    >
      {/* <HomeAnimation /> */}
      <Header />
      <HeroSection />
    </main>
  );
}
