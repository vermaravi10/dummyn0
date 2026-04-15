"use client";

import React from "react";
import {
  FloatingCardsContainer,
  FloatingCard,
  MobileFloatingCard,
} from "./style";
import Image from "next/image";
import { assetPath } from "@/lib/assetPath";

interface CardData {
  id: number;
  position: {
    top?: string;
    left?: string;
    right?: string;
    bottom?: string;
  };
  rotation: number;
  delay: number;
  backgroundColor: string;
  variant: "design" | "code" | "dashboard" | "content";
}

const cardsData: CardData[] = [
  // Card 1 - Far left
  {
    id: 1,
    position: { top: "55%", left: "calc(50% - 600px - 130px)" },
    rotation: -60,

    delay: 0.45,
    backgroundColor: "#F0F9FF",
    variant: "design",
  },
  // Card 2
  {
    id: 2,
    position: { top: "38%", left: "calc(50% - 600px)" },
    rotation: -45,

    delay: 0.75,
    backgroundColor: "#FFF7ED",
    variant: "content",
  },
  // Card 3
  {
    id: 3,
    position: { top: "23%", left: "calc(50% - 460px)" },
    rotation: -30,

    delay: 0.15,
    backgroundColor: "#F5F3FF",
    variant: "code",
  },
  // Card 4
  {
    id: 4,
    position: { top: "12%", left: "calc(50% - 280px)" },
    rotation: -15,

    delay: 0.95,
    backgroundColor: "#ECFDF5",
    variant: "dashboard",
  },
  // Card 5 - Center
  {
    id: 5,
    position: { top: "8%", left: "calc(50% - 60px)" },
    rotation: 0,

    delay: 0.3,
    backgroundColor: "#FEF2F2",
    variant: "design",
  },
  // Card 6
  {
    id: 6,
    position: { top: "12%", right: "calc(50% - 280px)" },
    rotation: 15,

    delay: 0,
    backgroundColor: "#FFF1F2",
    variant: "content",
  },
  // Card 7
  {
    id: 7,
    position: { top: "23%", right: "calc(50% - 460px)" },
    rotation: 30,

    delay: 0.6,
    backgroundColor: "#F0FDFA",
    variant: "code",
  },
  // Card 8
  {
    id: 8,
    position: { top: "38%", right: "calc(50% - 600px)" },
    rotation: 45,

    delay: 1.05,
    backgroundColor: "#F5F5FF",
    variant: "dashboard",
  },
  // Card 9 - Far right
  {
    id: 9,
    position: { top: "55%", right: "calc(50% - 600px - 130px)" },
    rotation: 60,

    delay: 0.8,
    backgroundColor: "#E0F2FE",
    variant: "content",
  },
];

// Mobile cards - smaller arch for mobile devices
const mobileCardsData: CardData[] = [
  {
    id: 1,
    position: { top: "15%", left: "2%" },
    rotation: -12,

    delay: 0,
    backgroundColor: "#F0F9FF",
    variant: "design",
  },
  {
    id: 2,
    position: { top: "8%", left: "15%" },
    rotation: -5,

    delay: 0.3,
    backgroundColor: "#FFF7ED",
    variant: "content",
  },
  {
    id: 3,
    position: { top: "4%", left: "calc(50% - 45px)" },
    rotation: 0,

    delay: 0.6,
    backgroundColor: "#F5F3FF",
    variant: "code",
  },
  {
    id: 4,
    position: { top: "8%", right: "15%" },
    rotation: 5,

    delay: 0.9,
    backgroundColor: "#ECFDF5",
    variant: "dashboard",
  },
  {
    id: 5,
    position: { top: "15%", right: "2%" },
    rotation: 12,

    delay: 1.2,
    backgroundColor: "#FEF2F2",
    variant: "design",
  },
];

const renderCardContent = (variant: string) => {
  switch (variant) {
    case "design":
      return (
        <>
          <div className="card-image-placeholder" />
          <div className="card-text-lines">
            <div className="card-line" />
            <div className="card-line short" />
          </div>
        </>
      );
    case "code":
      return (
        <>
          <div className="card-header" />
          <div className="card-code-lines">
            <div className="code-line" />
            <div className="code-line medium" />
            <div className="code-line short" />
            <div className="code-line" />
          </div>
        </>
      );
    case "dashboard":
      return (
        <>
          <div className="card-header" />
          <div className="card-chart" />
          <div className="card-stats">
            <div className="stat-item" />
            <div className="stat-item" />
          </div>
        </>
      );
    case "content":
      return (
        <>
          <div className="card-avatar" />
          <div className="card-text-block">
            <div className="card-line" />
            <div className="card-line short" />
            <div className="card-line medium" />
          </div>
        </>
      );
    default:
      return null;
  }
};

export const FloatingCards: React.FC = () => {
  return (
    <>
      {/* Desktop Floating Cards */}
      {/* <FloatingCardsContainer className="desktop-cards">
        {cardsData?.map((card) => (
          <FloatingCard
            key={card.id}
            $position={card?.position}
            $rotation={card?.rotation}
            $size={{ width: "105px", height: "115px" }}
            $delay={card.delay}
            $backgroundColor={card.backgroundColor}
          >
            <div className="card-content">
              <Image
                src={assetPath("/assets/card3.png")}
                alt="card1"
                width={105}
                height={115}
              />
            </div>
          </FloatingCard>
        ))}
      </FloatingCardsContainer> */}

      {/* Mobile Floating Cards */}
      {/* <FloatingCardsContainer className="mobile-cards">
        {mobileCardsData?.map((card) => (
          <MobileFloatingCard
            key={card.id}
            $position={card.position}
            $rotation={card.rotation}
            $size={{ width: "65px", height: "78px" }}
            $delay={card.delay}
            $backgroundColor={card.backgroundColor}
          >
            <div className="card-content">
              {renderCardContent(card.variant)}
            </div>
          </MobileFloatingCard>
        ))}
      </FloatingCardsContainer> */}
    </>
  );
};
