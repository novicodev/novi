import { AdvertisingConsent, PrivacyFooter } from "@/lib/analytics/AdvertisingConsent";
import { CommercialAnalytics } from "@/lib/analytics/CommercialAnalytics";
import type { Metadata } from "next";
import {
  Geist_Mono,
  Instrument_Sans,
  Instrument_Serif,
  Playfair_Display,
} from "next/font/google";
import "./globals.css";

// Base document font. Naming it --font-sans repairs the self-referencing
// cycle that used to live in globals.css (--font-sans: var(--font-sans)).
const instrumentSans = Instrument_Sans({
  variable: "--font-sans",
  weight: ["400", "500", "600", "700"],
  subsets: ["latin"],
  display: "swap",
});

// Punctual serif italics for the public landing. Deliberately NOT --font-serif:
// that name belongs exclusively to Playfair Display (published editorial
// invitations depend on it). Consumed via the --font-display theme alias.
const instrumentSerif = Instrument_Serif({
  variable: "--font-instrument-serif",
  weight: "400",
  style: ["italic"],
  subsets: ["latin"],
  display: "swap",
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const playfair = Playfair_Display({
  variable: "--font-serif",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "Novi — Invitaciones Digitales",
  description: "Crea, edita y publica invitaciones digitales. Gestiona eventos en /admin y compártelos en /{slug}.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="es"
      className={`${instrumentSans.variable} ${instrumentSerif.variable} ${geistMono.variable} ${playfair.variable} antialiased`}
    >
      <body className="flex min-h-screen flex-col antialiased"><CommercialAnalytics /><AdvertisingConsent />{children}<PrivacyFooter /></body>
    </html>
  );
}
