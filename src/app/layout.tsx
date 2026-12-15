import type { Metadata, Viewport } from "next";
import { MotionProvider } from "@/components/ui/MotionContext";
import { ThemeProvider } from "@/components/ui/ThemeContext";
import { LanguageProvider } from "@/i18n/context";
import { BRAND_EMBLEM_PATH } from "@/lib/brand";
import { fontVariablesClassName } from "./fonts";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "Izzat Collections — Loyalty Card",
    template: "%s | Izzat Collections",
  },
  description:
    "Digital stamp loyalty cards and rewards for Izzat Collections.",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "Izzat Collections",
  },
  icons: {
    icon: [
      { url: BRAND_EMBLEM_PATH, sizes: "1254x1254", type: "image/png" },
    ],
    shortcut: [{ url: BRAND_EMBLEM_PATH }],
    apple: [{ url: BRAND_EMBLEM_PATH, sizes: "1254x1254", type: "image/png" }],
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#FAF7F2" },
    { media: "(prefers-color-scheme: dark)", color: "#0B0A0F" },
  ],
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={fontVariablesClassName} suppressHydrationWarning>
      <body className="min-h-screen antialiased selection:bg-[#FFB255]/25">
        <ThemeProvider>
          <MotionProvider>
            <LanguageProvider>{children}</LanguageProvider>
          </MotionProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
