import type { Metadata, Viewport } from "next";
import { clinic } from "@/lib/config";
import "./globals.css";

export const metadata: Metadata = {
  title: `Waiting time · ${clinic.name}`,
  description: `Check your waiting time at ${clinic.name}. No account needed.`,
  manifest: "/manifest.webmanifest",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#0b5cad",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
