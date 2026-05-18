import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Unsweet Creators — Get paid per view",
  description:
    "Get paid $5 for every 10,000 TikTok views, uncapped, plus 30% recurring revenue share. Apply to the Unsweet creator program.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}
