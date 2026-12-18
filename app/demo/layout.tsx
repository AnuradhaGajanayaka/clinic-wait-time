import type { Metadata } from "next";

export const metadata: Metadata = { title: "Demo controls", robots: { index: false } };

export default function DemoLayout({ children }: { children: React.ReactNode }) {
  return children;
}
