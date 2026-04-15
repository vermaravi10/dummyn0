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
    <main className="home-main-gradient relative min-h-screen overflow-x-hidden bg-background">
      <Header />
      <HeroSection />
    </main>
  );
}
