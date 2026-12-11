import type { Metadata, Viewport } from "next";
import { Boot } from "@/components/Boot";
import { Reminders } from "@/components/Reminders";
import { BottomNav } from "@/components/BottomNav";
import { PageEnter } from "@/components/PageEnter";
import { PullToRefresh } from "@/components/PullToRefresh";
import { NightTint } from "@/components/NightTint";
import { QuickLaunch } from "@/components/QuickLaunch";
import { Toaster } from "@/components/Toaster";
import { UndoBar } from "@/components/UndoBar";
import { LOCALE_SCRIPT } from "@/lib/i18n";
import { THEME_SCRIPT } from "@/lib/theme";
import "@fontsource-variable/plus-jakarta-sans";
import "@fontsource-variable/readex-pro";
import "./globals.css";

export const metadata: Metadata = {
  title: "Life",
  description: "Get ready for the wedding, one day at a time.",
  applicationName: "Life",
  appleWebApp: { capable: true, title: "Life", statusBarStyle: "default" },
  formatDetection: { telephone: false },
  icons: {
    icon: [
      { url: "/icons/favicon-32.png", sizes: "32x32", type: "image/png" },
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
    ],
    apple: [{ url: "/icons/apple-touch-icon.png", sizes: "180x180" }],
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f4f1ea" },
    { media: "(prefers-color-scheme: dark)", color: "#07060f" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" data-theme="dark" suppressHydrationWarning className="h-full antialiased">
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
        <script dangerouslySetInnerHTML={{ __html: LOCALE_SCRIPT }} />
      </head>
      <body className="min-h-full">
        <Boot />
        <QuickLaunch />
        <Reminders />
        <PullToRefresh />
        <main className="pt-safe pb-dock mx-auto w-full max-w-md px-4">
          <PageEnter>{children}</PageEnter>
        </main>
        <BottomNav />
        <Toaster />
        <UndoBar />
        <NightTint />
      </body>
    </html>
  );
}
