import type { Metadata, Viewport } from "next";
import { Fraunces, Plus_Jakarta_Sans, Schibsted_Grotesk } from "next/font/google";
import "./globals.css";

const jakarta = Plus_Jakarta_Sans({
  variable: "--font-jakarta",
  subsets: ["latin"],
  display: "swap",
});

const fraunces = Fraunces({
  variable: "--font-fraunces",
  subsets: ["latin"],
  display: "swap",
});

const schibsted = Schibsted_Grotesk({
  variable: "--font-schibsted",
  subsets: ["latin"],
  weight: ["400", "500", "600", "800", "900"],
  display: "swap",
});

export const metadata: Metadata = {
  title: { default: "Dopa — Cafe House & Restaurant", template: "%s · Dopa" },
  description: "Dopa, coffee corner & snacks at the University of Jordan: specialty coffee, a cold bar, an all-day kitchen and stone-baked pizza. Order from your table or pre-order for pickup.",
  openGraph: { images: [{ url: "/images/showcase/hero-lineup.jpg", width: 2400, height: 1500, alt: "Three Dopa iced drinks on cream paper" }] },
};

export const viewport: Viewport = { themeColor: "#FFFFFF", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" dir="ltr" className={`${jakarta.variable} ${fraunces.variable} ${schibsted.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
