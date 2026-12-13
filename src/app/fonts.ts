import { Instrument_Sans, Inter, Noto_Sans_Telugu } from "next/font/google";

/**
 * Single configuration point for all typography in ShopCard.
 * To swap the display font (e.g., to Fraunces or another Google font),
 * replace `Instrument_Sans` below and keep the `--font-display` CSS variable.
 */
export const displayFont = Instrument_Sans({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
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
