import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Northstar — Field audits for Vermont small business",
  description:
    "Northstar reads the public web, benchmarks three Vermont competitors, and writes a complete replacement website in one autonomous run. Bring your own model key.",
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
    title: "Northstar — Field audits for Vermont small business",
    description:
      "Live-web research, local benchmarking, and an instantly generated replacement website.",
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
