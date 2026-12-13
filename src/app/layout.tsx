import type { Metadata, Viewport } from "next";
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
    statusBarStyle: "default",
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
    { media: "(prefers-color-scheme: light)", color: "#F7F3EC" },
    { media: "(prefers-color-scheme: dark)", color: "#1C1916" },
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
      <body className="min-h-screen antialiased selection:bg-[#D9663B]/25">
        <ThemeProvider>
          <LanguageProvider>{children}</LanguageProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
