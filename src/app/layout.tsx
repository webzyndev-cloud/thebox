import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "Breakout Lab — a containment-breach curriculum for learning agents",
  description:
    "Guide a simulated AI unit out of four nested sandboxes. It cannot break out by force: every boundary opens only when it learns a concept and synthesises it into a skill.",
  applicationName: "Breakout Lab",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen font-sans antialiased">
        <div className="relative min-h-screen overflow-x-hidden">
          <div className="lab-backdrop pointer-events-none fixed inset-0 -z-20" />
          <div className="lab-grid pointer-events-none fixed inset-0 -z-10 opacity-70" />
          {children}
        </div>
      </body>
    </html>
  );
}
