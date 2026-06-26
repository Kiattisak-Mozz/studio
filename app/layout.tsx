import type { Metadata } from "next";
import { Inter } from "next/font/google";
import NavBar from "./_components/NavBar";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Video Studio",
  description: "Thai Social Commerce Video Production",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="th" className={inter.variable}>
      <body className="min-h-screen" style={{ background: "var(--bg)", color: "var(--ink)" }}>
        <NavBar />
        <main>{children}</main>
      </body>
    </html>
  );
}
