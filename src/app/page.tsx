"use client";

import { Header } from "@/components/Home/Header";
import HeroSection from "@/components/Home/HeroSection";
import { HomeBackground } from "@/components/Home/HomeBackground";
import { useEffect } from "react";
import { clearPlaygroundStores } from "@/lib/store-cleanup";

export default function Home() {
  // Clear playground stores when navigating to home
  useEffect(() => {
    clearPlaygroundStores();
  }, []);

  return (
    <main className="relative min-h-screen overflow-x-hidden bg-background">
      <HomeBackground />
      <Header />
      <HeroSection />
    </main>
  );
}
