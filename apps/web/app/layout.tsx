import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "./globals.css";
import { envSiteUrl } from "../lib/siteUrl";

const geistSans = localFont({
  src: "./fonts/GeistVF.woff",
  variable: "--font-geist-sans",
});
const geistMono = localFont({
  src: "./fonts/GeistMonoVF.woff",
  variable: "--font-geist-mono",
});

const SITE_URL = envSiteUrl();
const HAS_REAL_URL = !/localhost|127\.0\.0\.1|0\.0\.0\.0/i.test(SITE_URL);
const SITE_NAME = "TechLink Assist";
const TITLE = "TechLink Assist - IT Operations Platform";
const DESCRIPTION =
  "TechLink Assist is an all-in-one platform for IT companies: helpdesk tickets, assets, inventory, employees, attendance, payroll, SLA and billing.";
const SHORT_DESCRIPTION =
  "Tickets, assets, employees, HR, payroll and billing in one platform for IT companies.";

export const metadata: Metadata = {
  verification: {
    google: "dMYigPoYekD-3x7rKvzxvm6DhEK2z8eB82FYtRz2OPc",
  },
  ...(HAS_REAL_URL ? { metadataBase: new URL(SITE_URL) } : {}),
  title: {
    default: TITLE,
    template: "%s | TechLink Assist",
  },
  description: DESCRIPTION,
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
  applicationName: SITE_NAME,
  authors: [{ name: SITE_NAME }],
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
      "max-video-preview": -1,
    },
  },
  openGraph: {
    type: "website",
    siteName: SITE_NAME,
    locale: "en_US",
    title: TITLE,
    description: SHORT_DESCRIPTION,
  },
  twitter: {
    card: "summary_large_image",
    title: TITLE,
    description: SHORT_DESCRIPTION,
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#030712",
};

const jsonLd = [
  {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: SITE_NAME,
    description: DESCRIPTION,
    applicationCategory: "BusinessApplication",
    operatingSystem: "Web",
    ...(HAS_REAL_URL ? { url: SITE_URL } : {}),
    publisher: {
      "@type": "Organization",
      name: SITE_NAME,
      email: "techlinkassist.info67@gmail.com",
      address: { "@type": "PostalAddress", addressLocality: "Dhaka", addressCountry: "BD" },
      ...(HAS_REAL_URL ? { url: SITE_URL } : {}),
    },
  },
  {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: SITE_NAME,
    ...(HAS_REAL_URL ? { url: SITE_URL } : {}),
  },
];

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className={`${geistSans.variable} ${geistMono.variable}`}>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }}
        />
        {children}
      </body>
    </html>
  );
}
