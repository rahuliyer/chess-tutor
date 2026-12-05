import { ClerkProvider } from "@clerk/nextjs";
import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { isClerkConfigured } from "@/lib/auth";
import "@fontsource-variable/source-serif-4/opsz.css";
import "@fontsource-variable/source-serif-4/opsz-italic.css";
import "./globals.css";

export const metadata: Metadata = {
  title: "Chess Tutor — Level-by-Level Chess Mastery",
  description:
    "Mobile & iPad-first interactive chess tutor from Castling and En Passant (~600 Elo) to Club Strategy (~1650+ Elo) powered by Stockfish and grounded AI coaching.",
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Chess Tutor",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f6f1e7" },
    { media: "(prefers-color-scheme: dark)", color: "#16130f" },
  ],
};

export default function RootLayout({ children }: { children: ReactNode }) {
  const clerkEnabled = isClerkConfigured();

  const document = (
    <html lang="en">
      <body className="antialiased">
        <AppShell clerkEnabled={clerkEnabled}>{children}</AppShell>
      </body>
    </html>
  );

  return clerkEnabled ? <ClerkProvider>{document}</ClerkProvider> : document;
}
