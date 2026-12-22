import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "./globals.css";
import PwaRegister from "@/components/pwa-register";

const geistSans = localFont({
  src: "./fonts/GeistVF.woff",
  variable: "--font-geist-sans",
  weight: "100 900",
});

const geistMono = localFont({
  src: "./fonts/GeistMonoVF.woff",
  variable: "--font-geist-mono",
  weight: "100 900",
});

export const metadata: Metadata = {
  title: "HabitFlow — Make Today Count",
  description: "A calm, intelligent space to build better habits and focus on what matters.",
  applicationName: "HabitFlow",
  manifest: "/manifest.webmanifest",
  icons: {
    icon: [
      { url: "/habitflow-mark.svg", type: "image/svg+xml" },
      { url: "/icons/habitflow-192.png", sizes: "192x192", type: "image/png" }
    ],
    apple: [{ url: "/icons/habitflow-192.png", sizes: "192x192", type: "image/png" }],
    shortcut: ["/habitflow-mark.svg"],
  },
  appleWebApp: {
    capable: true,
    title: "HabitFlow",
    statusBarStyle: "black-translucent",
  },
};

export const viewport: Viewport = {
  themeColor: "#0B1020",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className={`${geistSans.variable} ${geistMono.variable}`}>
        {children}
        <PwaRegister />
      </body>
    </html>
  );
}