import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "./globals.css";

const geistSans = localFont({
  src: "./fonts/GeistVF.woff",
  variable: "--font-geist-sans",
});
const geistMono = localFont({
  src: "./fonts/GeistMonoVF.woff",
  variable: "--font-geist-mono",
});

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3001";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "TechLink Assist - IT Operations Platform",
    template: "%s | TechLink Assist",
  },
  description:
    "TechLink Assist is an all-in-one platform for IT companies: helpdesk tickets, assets, inventory, employees, attendance, payroll, SLA and billing.",
  keywords: [
    "TechLink Assist",
    "IT helpdesk software",
    "ticketing system",
    "IT asset management",
    "inventory management",
    "HR and payroll software",
    "attendance management",
    "SLA management",
    "ITSM Bangladesh",
    "IT operations platform",
  ],
  applicationName: "TechLink Assist",
  authors: [{ name: "TechLink Assist" }],
  alternates: { canonical: "/" },
  robots: { index: true, follow: true },
  openGraph: {
    type: "website",
    url: "/",
    siteName: "TechLink Assist",
    title: "TechLink Assist - IT Operations Platform",
    description:
      "Tickets, assets, employees, HR, payroll and billing in one platform for IT companies.",
  },
  twitter: {
    card: "summary_large_image",
    title: "TechLink Assist - IT Operations Platform",
    description:
      "Tickets, assets, employees, HR, payroll and billing in one platform for IT companies.",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#030712",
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
      </body>
    </html>
  );
}