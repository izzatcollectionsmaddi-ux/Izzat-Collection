import type { Metadata, Viewport } from "next";
import { ThemeProvider } from "@/components/ui/ThemeContext";
import { LanguageProvider } from "@/i18n/context";
import { fontVariablesClassName } from "./fonts";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "ShopCard — Digital Loyalty Cards for Shops",
    template: "%s | ShopCard",
  },
  description:
    "Editorial digital stamp cards for local shops. Create customer cards, scan at billing, and celebrate every free gift.",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "ShopCard",
  },
  icons: {
    icon: [
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [{ url: "/icons/apple-touch-icon.png", sizes: "180x180" }],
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
