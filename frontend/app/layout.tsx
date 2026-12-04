import type { Metadata, Viewport } from "next";

import "./globals.css";
import Providers from "./providers";
import Navbar from "../components/Navbar";
import MobileTabBar from "../components/MobileTabBar";

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#03A6FD",
};

export const metadata: Metadata = {
  title: "FitnessFramework",
  description: "Log weight, circumference, and workouts",
  applicationName: "FitnessFramework",
  appleWebApp: {
    capable: true,
    title: "FitnessFramework",
    statusBarStyle: "default",
  },
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "48x48" },
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    shortcut: [{ url: "/favicon.ico" }],
    apple: [{ url: "/icons/apple-touch-icon.png", sizes: "180x180" }],
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <meta name="apple-mobile-web-app-capable" content="yes" />
      </head>
      <body className="min-h-dvh bg-brand text-white">
        <img
          src="/brand/fitnessframework-logo.jpg"
          alt=""
          aria-hidden="true"
          className="pointer-events-none fixed left-1/2 top-1/2 z-0 w-[min(92vw,680px)] -translate-x-1/2 -translate-y-1/2 select-none opacity-20"
        />
        <div className="relative z-10">
          <Providers>
            <Navbar />
            <main className="mx-auto w-full max-w-5xl px-4 py-6 pb-[calc(4.5rem+env(safe-area-inset-bottom))] md:pb-6">
              {children}
            </main>
            <MobileTabBar />
          </Providers>
        </div>
      </body>
    </html>
  );
}

