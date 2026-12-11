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
import { Safe } from "@/components/Safe";
import { LOCALE_SCRIPT } from "@/lib/i18n";
import { THEME_SCRIPT } from "@/lib/theme";
import "@fontsource-variable/plus-jakarta-sans";
import "@fontsource-variable/readex-pro";
import "@fontsource-variable/archivo/wdth.css";
import "@fontsource-variable/reem-kufi";
import { LogFlash } from "@/components/cinema/LogFlash";
import "./globals.css";
import "./cinema.css";

const FIRST_PAINT_CSS = 'html{background:#040309;color:#f3efe4}html[data-theme="light"]{background:#f4f1ea;color:#17132b}';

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
  // The page canvas starts dark, before any CSS arrives (no white flash on open).
  colorScheme: "dark",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f4f1ea" },
    { media: "(prefers-color-scheme: dark)", color: "#040309" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" data-theme="dark" suppressHydrationWarning className="h-full antialiased">
      <head>
        {/* First paint is the night colour, even before the stylesheet loads. */}
        <style dangerouslySetInnerHTML={{ __html: FIRST_PAINT_CSS }} />
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
        <script dangerouslySetInnerHTML={{ __html: LOCALE_SCRIPT }} />
      </head>
      <body className="min-h-full">
        {/* Each piece of the frame is caught on its own: one breaking can't take the whole app down. */}
        <Safe name="Boot">
          <Boot />
        </Safe>
        <Safe name="QuickLaunch">
          <QuickLaunch />
        </Safe>
        <Safe name="Reminders">
          <Reminders />
        </Safe>
        <Safe name="PullToRefresh">
          <PullToRefresh />
        </Safe>
        <main className="pt-safe pb-dock mx-auto w-full max-w-md px-4">
          <Safe name="PageEnter" fallback={children}>
            <PageEnter>{children}</PageEnter>
          </Safe>
        </main>
        <Safe name="BottomNav">
          <BottomNav />
        </Safe>
        <Safe name="Toaster">
          <Toaster />
        </Safe>
        <Safe name="UndoBar">
          <UndoBar />
        </Safe>
        <Safe name="LogFlash">
          <LogFlash />
        </Safe>
        <Safe name="NightTint">
          <NightTint />
        </Safe>
      </body>
    </html>
  );
}
