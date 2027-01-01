import type { Viewport } from "next";
import { Chonburi, Schibsted_Grotesk } from "next/font/google";
import { Pith } from "@/components/pith";
import "./globals.css";

const word = Chonburi({ subsets: ["latin"], weight: "400", variable: "--f-word" });
const ui = Schibsted_Grotesk({ subsets: ["latin"], variable: "--f-ui" });

export const viewport: Viewport = { themeColor: "#060606" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return <html lang="en" className={`${word.variable} ${ui.variable}`}><body>{children}<Pith /></body></html>;
}
