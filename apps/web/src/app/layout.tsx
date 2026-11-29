import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { ClientOnly } from "@/components/ClientOnly";
import { Nav } from "@/components/Nav";
import { PlayerProvider } from "@/components/Player";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Music Creator",
  description: "Write lyrics with an AI co-writer, generate songs, design covers and build albums.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable}`}>
      <body>
        <PlayerProvider>
          <div className="shell">
            <Nav />
            <ClientOnly>{children}</ClientOnly>
          </div>
        </PlayerProvider>
      </body>
    </html>
  );
}
