import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Northstar — Digital presence audits for Vermont small business",
  description:
    "Northstar measures your public presence, benchmarks local competitors, and builds a complete multi-page replacement site. Saved audits, real evidence, bring your own key.",
  applicationName: "Northstar",
  authors: [{ name: "Northstar" }],
  keywords: [
    "Vermont",
    "small business",
    "digital audit",
    "competitor analysis",
    "AI agent",
    "BYOK",
  ],
  openGraph: {
    title: "Northstar — Digital presence audits for Vermont small business",
    description:
      "Measured evidence, local benchmarking, and a multi-page replacement site — saved so you can come back to it.",
    type: "website",
  },
};

export const viewport: Viewport = {
  themeColor: "#09090B",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className="dark">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          href="https://fonts.googleapis.com/css2?family=Geist:wght@300..700&family=Geist+Mono:wght@400..600&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="min-h-screen bg-canvas font-sans text-bone antialiased">
        {children}
      </body>
    </html>
  );
}
