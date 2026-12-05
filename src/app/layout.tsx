import { ClerkProvider } from "@clerk/nextjs";
import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { isClerkConfigured } from "@/lib/auth";
import "./globals.css";

export const metadata: Metadata = {
  title: "Chess Tutor — Level-by-Level Chess Mastery",
  description:
    "Mobile & iPad-first interactive chess tutor from Castling and En Passant (~600 Elo) to Club Strategy (~1650+ Elo) powered by Stockfish and grounded AI coaching.",
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "Chess Tutor",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#0b1117",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  const clerkEnabled = isClerkConfigured();

  const document = (
    <html lang="en" className="dark">
      <body className="antialiased">
        <AppShell clerkEnabled={clerkEnabled}>{children}</AppShell>
      </body>
    </html>
  );

  return clerkEnabled ? <ClerkProvider>{document}</ClerkProvider> : document;
}
