import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { getEnvAppUrl } from "@/lib/app-url";
import { BRAND } from "@/lib/brand";
import { ToastProvider } from "@/components/toast-provider";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const title = "Roomkey — Wi-Fi capture and repeat bookings for short-term rentals";
const description =
  "Guests scan a QR code to get the Wi-Fi password. You keep the email and win the repeat stay.";

export const metadata: Metadata = {
  metadataBase: new URL(getEnvAppUrl()),
  title,
  description,
  openGraph: {
    title,
    description,
    url: "/",
    siteName: "Roomkey",
    type: "website",
    images: [
      {
        url: BRAND.social,
        width: 1200,
        height: 630,
        alt: "Roomkey",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title,
    description,
    images: [BRAND.social],
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full bg-slate-50 text-slate-900 font-sans selection:bg-blue-100 selection:text-blue-900">
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  );
}
