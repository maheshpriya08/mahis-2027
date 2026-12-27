import type { Metadata, Viewport } from "next";
import { Cormorant_Garamond, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import { ThemeProvider } from "@/components/providers/theme-provider";
import { ToastProvider } from "@/components/providers/toast-provider";
import { PwaProvider } from "@/components/providers/pwa-provider";

// The theme always named these fonts but never loaded them, so the app fell
// back to system fonts. next/font self-hosts them at build time (no runtime
// request to Google) and exposes them as the CSS variables the theme uses.
const sans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-sans",
  display: "swap",
});

const serif = Cormorant_Garamond({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-serif",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "Mahi's 2027",
    template: "%s | Mahi's 2027",
  },
  description:
    "Mahi's personal all-in-one life planner for January 1, 2027 – December 31, 2027.",
  applicationName: "Mahi's 2027",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Mahi's 2027",
  },
  icons: {
    icon: "/icons/icon-192.png",
    apple: "/icons/apple-touch-icon.png",
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#faf7f0" },
    { media: "(prefers-color-scheme: dark)", color: "#0e1322" },
  ],
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning className={`${sans.variable} ${serif.variable}`}>
      <body className="min-h-screen bg-bg font-sans text-text antialiased">
        <ThemeProvider>
          <ToastProvider>
            <PwaProvider>{children}</PwaProvider>
          </ToastProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
