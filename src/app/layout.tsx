import type { Metadata } from "next";
import { cookies } from "next/headers";
import {
  Geist,
  Stack_Sans_Notch,
  Stack_Sans_Headline,
} from "next/font/google";
import "./globals.scss";
import StyledComponentsRegistry from "@/lib/registry";
import { NotificationProvider } from "@/components/Notification/NotificationProvider";
import { ConsoleConfig } from "@/components/common/ConsoleConfig";
import { PreviewFlagBootstrap } from "@/components/common/PreviewFlagBootstrap";
import { ProjectHistoryGuard } from "@/components/common/ProjectHistoryGuard";
import CookieProvider from "@/components/cookies/CookieProvider";
import {
  CONSENT_COOKIE_NAME,
  parseConsentCookieValue,
} from "@/lib/cookies/consentCookie";

const rawBasePath = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
const basePath = rawBasePath.trim().replace(/\/+$/, "");
const withBasePath = (path: string) => `${basePath}${path}`;

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

// src/app/layout.tsx
const StackSansNotch = Stack_Sans_Notch({
  variable: "--font-stack-sans",
  subsets: ["latin"],
  fallback: ["system-ui", "Helvetica Neue", "Arial", "sans-serif"], // ⬅️ Add this
});

const StackSansHeadline = Stack_Sans_Headline({
  variable: "--font-stack-headline",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
  fallback: ["system-ui", "Helvetica Neue", "Arial", "sans-serif"],
});

export const metadata: Metadata = {
  title: {
    default: "N0.dev | AI Vibe Coding & Full-Stack App Builder",
    template: "%s | N0.dev",
  },
  description:
    "Turn natural language prompts into production-ready web apps with N0.dev. The first deterministic AI app builder powered by Yotta Shakti Cloud. Prompt, preview, and deploy full-stack React & Next.js apps in minutes.",
  applicationName: "N0.dev",
  creator: "Yotta Data Services",
  publisher: "Yotta Data Services",
  keywords: [
    "AI Vibe Coding",
    "Text to Web App",
    "AI App Builder",
    "Prompt to Website",
    "Deterministic AI",
    "Next.js Generator",
    "Yotta Shakti Cloud",
    "No-code Platform",
    "Full-stack AI",
    "React Code Generator",
  ],
  category: "development",

  // base used for absolute URLs
  metadataBase: new URL("https://n0.dev"),

  // Open Graph — include each provided card with its real dimensions
  openGraph: {
    type: "website",
    url: "https://n0.dev",
    siteName: "N0.dev – Deterministic AI App Builder",
    title: "Build Full-Stack Apps with AI Vibe Coding | N0.dev",
    description:
      "Stop coding line-by-line. Use N0.dev to turn text prompts into deployed web apps instantly. Powered by Yotta's Sovereign AI Cloud.",
    locale: "en-US",
    images: [
      {
        url: "/social/cards/twitter-card.png", // relative — Next will resolve using metadataBase
        width: 1200,
        height: 675,
        alt: "N0.dev — Twitter preview card",
      },
      {
        url: "/social/cards/discord-card.png",
        width: 1200,
        height: 630,
        alt: "N0.dev — Discord preview card",
      },
      {
        url: "/social/cards/linkedin-card.png",
        width: 1200,
        height: 627,
        alt: "N0.dev — LinkedIn preview card",
      },
      {
        url: "/social/cards/instagram-card.png",
        width: 1080,
        height: 1080,
        alt: "N0.dev — Instagram preview card",
      },
    ],
  },

  // Twitter card config — use the Twitter card PNG as the primary image
  twitter: {
    card: "summary_large_image",
    site: "@n0dev",
    creator: "@yottadata",
    title: "N0.dev | AI Vibe Coding Platform",
    description:
      "Generate production-ready Next.js apps from a single prompt. Experience deterministic AI coding on Yotta Shakti Cloud.",
    images: ["https://n0.dev/social/cards/twitter-card.png"],
  },

  alternates: {
    canonical: "https://n0.dev",
  },

  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-snippet": -1,
      "max-image-preview": "large",
      "max-video-preview": -1,
    },
  },

  // Favicons — served from public/
  icons: {
    icon: [
      { url: withBasePath("/favicon.svg"), type: "image/svg+xml" },
      {
        url: withBasePath("/favicon-32.png"),
        sizes: "32x32",
        type: "image/png",
      },
    ],
    apple: [
      {
        url: withBasePath("/favicon-32.png"),
        sizes: "32x32",
        type: "image/png",
      },
    ],
    shortcut: [withBasePath("/favicon.svg")],
  },

  manifest: withBasePath("/site.webmanifest"),
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const cookieStore = await cookies();
  const initialConsent = parseConsentCookieValue(
    cookieStore.get(CONSENT_COOKIE_NAME)?.value
  );

  return (
    <html lang="en">
      <body
        className={`${StackSansNotch.variable} ${StackSansHeadline.variable} ${geistSans.variable}  antialiased  `}
      >
        <ConsoleConfig />
        <PreviewFlagBootstrap />
        <ProjectHistoryGuard />
        <StyledComponentsRegistry>
          <NotificationProvider />
          <CookieProvider initialConsent={initialConsent}>
            {children}
          </CookieProvider>
        </StyledComponentsRegistry>
      </body>
    </html>
  );
}
