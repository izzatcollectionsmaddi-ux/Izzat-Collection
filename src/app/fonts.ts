import { Instrument_Serif, Inter, Noto_Sans_Telugu } from "next/font/google";

/**
 * Single configuration point for all typography in ShopCard.
 * Swap `Instrument_Serif` (for e.g. `Syne` or `Fraunces`) right here to
 * update every headline across the entire app cleanly.
 */
export const displayFont = Instrument_Serif({
  subsets: ["latin"],
  weight: ["400"],
  style: ["normal", "italic"],
  display: "swap",
  variable: "--font-sc-display",
});

export const bodyFont = Inter({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
  variable: "--font-sc-body",
});

export const teluguFont = Noto_Sans_Telugu({
  subsets: ["telugu", "latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
  variable: "--font-sc-telugu",
});

export const fontVariablesClassName = `${displayFont.variable} ${bodyFont.variable} ${teluguFont.variable}`;
