import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "WInTheChat - Intelligent Trading Analyst",
  description: "AI-powered trading analysis, behavioral coaching, and social media content generation",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="dark">
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}
