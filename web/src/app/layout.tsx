import type { Metadata } from "next";
import { Inter, Space_Grotesk } from "next/font/google";
import "./globals.css";
import Nav from "@/components/Nav";
import AskEcoWard from "@/components/AskEcoWard";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });
const grotesk = Space_Grotesk({ subsets: ["latin"], variable: "--font-grotesk" });

export const metadata: Metadata = {
  title: "EcoWard — More care. Less waste.",
  description: "AI-powered healthcare capacity and waste planning for SDG 12: forecast pressure, explain it, and plan waste prevention and recycling.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${inter.variable} ${grotesk.variable}`}>
      <body className="min-h-screen font-sans">
        <Nav />
        {children}
        <AskEcoWard />
      </body>
    </html>
  );
}
