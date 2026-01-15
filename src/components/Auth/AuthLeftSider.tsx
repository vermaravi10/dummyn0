"use client";

import Image from "next/image";
import Link from "next/link";
import { assetPath } from "@/lib/assetPath";

const cards = [
  { id: 1, image: assetPath("/n0/ui/assets/card1.png") },
  { id: 2, image: assetPath("/n0/ui/assets/card2.png") },
  { id: 3, image: assetPath("/n0/ui/assets/card3.png") },
  { id: 4, image: assetPath("/n0/ui/assets/card4.png") },
  { id: 5, image: assetPath("/n0/ui/assets/card5.png") },
  { id: 6, image: assetPath("/n0/ui/assets/card6.png") },
  { id: 7, image: assetPath("/n0/ui/assets/card1.png") },
  { id: 8, image: assetPath("/n0/ui/assets/card2.png") },
];

export function AuthLeftSider() {
  return (
    <div className="rounded-[20px] w-full h-full flex items-center justify-center bg-[#E3E8ED] relative overflow-hidden">
      <div className="relative w-full flex flex-col items-center">
        <div className="flex justify-start items-center w-full mb-[clamp(1rem,3vh,2rem)] pl-2">
          <Link href={"/"} aria-label="Go to home page">
            <Image
              src={assetPath("/n0/ui/assets/YottaLogo.svg")}
              alt="Yotta logo"
              width={53.619}
              height={34.869}
              className="md:mt-8 md:ml-4 md:h-12 md:w-auto"
              loading="eager"
            />
          </Link>
        </div>
        {/* Top Arch Cards - Downward curve (⌣) */}
        <div className="relative w-full min-h-[clamp(150px,20vh,200px)] mb-[clamp(3rem,8vh,6rem)]">
          {/* Card 1 - Top Left (higher) */}
          <div
            className="absolute"
            style={{
              left: "5%",
              top: "0%",
              transform: "rotate(15deg)",
            }}
          >
            <div className="w-[clamp(80px,9vw,110px)] h-[clamp(80px,9vw,110px)] rounded-[clamp(0.5rem,1vw,0.75rem)] overflow-hidden shadow-md hover:shadow-lg transition-shadow">
              <Image
                src={cards[0].image}
                alt="Card 1"
                width={110}
                height={110}
                className="object-cover w-full h-full"
              />
            </div>
          </div>

          {/* Card 2 - Top Center Left (lower) */}
          <div
            className="absolute"
            style={{
              left: "30%",
              top: "40%",
              transform: "rotate(8deg)",
            }}
          >
            <div className="w-[clamp(80px,9vw,110px)] h-[clamp(80px,9vw,110px)] rounded-[clamp(0.5rem,1vw,0.75rem)] overflow-hidden shadow-md hover:shadow-lg transition-shadow">
              <Image
                src={cards[1].image}
                alt="Card 2"
                width={110}
                height={110}
                className="object-cover w-full h-full"
              />
            </div>
          </div>

          {/* Card 3 - Top Center Right (lower) */}
          <div
            className="absolute"
            style={{
              right: "30%",
              top: "40%",
              transform: "rotate(-8deg)",
            }}
          >
            <div className="w-[clamp(80px,9vw,110px)] h-[clamp(80px,9vw,110px)] rounded-[clamp(0.5rem,1vw,0.75rem)] overflow-hidden shadow-md hover:shadow-lg transition-shadow">
              <Image
                src={cards[2].image}
                alt="Card 3"
                width={110}
                height={110}
                className="object-cover w-full h-full"
              />
            </div>
          </div>

          {/* Card 4 - Top Right (higher) */}
          <div
            className="absolute"
            style={{
              right: "5%",
              top: "0%",
              transform: "rotate(-15deg)",
            }}
          >
            <div className="w-[clamp(80px,9vw,110px)] h-[clamp(80px,9vw,110px)] rounded-[clamp(0.5rem,1vw,0.75rem)] overflow-hidden shadow-md hover:shadow-lg transition-shadow">
              <Image
                src={cards[3].image}
                alt="Card 4"
                width={110}
                height={110}
                className="object-cover w-full h-full"
              />
            </div>
          </div>
        </div>

        {/* Headline */}
        <div className="text-center z-10 py-[clamp(1rem,3vh,1.5rem)] px-4">
          <h1 className="text-[#192028] font-stackSans text-[clamp(32px,4.5vw,48px)] font-medium leading-tight tracking-tight">
            <span className="block">Transforms prompts</span>
            <span className="block">into websites</span>
          </h1>
        </div>

        {/* Bottom Arch Cards - Upward curve (⌢) */}
        <div className="relative w-full min-h-[clamp(150px,20vh,200px)] mt-[clamp(3rem,8vh,6rem)] mb-[clamp(1rem,3vh,2rem)]">
          {/* Card 5 - Bottom Left (lower) */}
          <div
            className="absolute"
            style={{
              left: "5%",
              bottom: "0%",
              transform: "rotate(-15deg)",
            }}
          >
            <div className="w-[clamp(80px,9vw,110px)] h-[clamp(80px,9vw,110px)] rounded-[clamp(0.5rem,1vw,0.75rem)] overflow-hidden shadow-md hover:shadow-lg transition-shadow">
              <Image
                src={cards[4].image}
                alt="Card 5"
                width={110}
                height={110}
                className="object-cover w-full h-full"
              />
            </div>
          </div>

          {/* Card 6 - Bottom Center Left (higher) */}
          <div
            className="absolute"
            style={{
              left: "30%",
              bottom: "40%",
              transform: "rotate(-8deg)",
            }}
          >
            <div className="w-[clamp(80px,9vw,110px)] h-[clamp(80px,9vw,110px)] rounded-[clamp(0.5rem,1vw,0.75rem)] overflow-hidden shadow-md hover:shadow-lg transition-shadow">
              <Image
                src={cards[5].image}
                alt="Card 6"
                width={110}
                height={110}
                className="object-cover w-full h-full"
              />
            </div>
          </div>

          {/* Card 7 - Bottom Center Right (higher) */}
          <div
            className="absolute"
            style={{
              right: "30%",
              bottom: "40%",
              transform: "rotate(8deg)",
            }}
          >
            <div className="w-[clamp(80px,9vw,110px)] h-[clamp(80px,9vw,110px)] rounded-[clamp(0.5rem,1vw,0.75rem)] overflow-hidden shadow-md hover:shadow-lg transition-shadow">
              <Image
                src={cards[6].image}
                alt="Card 7"
                width={110}
                height={110}
                className="object-cover w-full h-full"
              />
            </div>
          </div>

          {/* Card 8 - Bottom Right (lower) */}
          <div
            className="absolute"
            style={{
              right: "5%",
              bottom: "0%",
              transform: "rotate(15deg)",
            }}
          >
            <div className="w-[clamp(80px,9vw,110px)] h-[clamp(80px,9vw,110px)] rounded-[clamp(0.5rem,1vw,0.75rem)] overflow-hidden shadow-md hover:shadow-lg transition-shadow">
              <Image
                src={cards[7].image}
                alt="Card 8"
                width={110}
                height={110}
                className="object-cover w-full h-full"
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
