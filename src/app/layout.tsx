import type { Metadata, Viewport } from "next";
import { AppLock } from "@/components/AppLock";
import { Boot } from "@/components/Boot";
import { Reminders } from "@/components/Reminders";
import { VoiceBar } from "@/components/us/VoiceBar";
import { Dock } from "@/components/us/Dock";
import { Hello } from "@/components/us/Hello";
import { LogHost } from "@/components/us/log/Log";
import { Overlays } from "@/components/us/Overlays";
import { Alive } from "@/components/us/pea/Alive";
import { AutoTicks } from "@/components/us/health/AutoTicks";
import { DuoSync } from "@/components/us/DuoSync";
import { Nav } from "@/components/Nav";
import { News } from "@/components/us/News";
import { MotionCalm } from "@/components/MotionCalm";
import { PullToRefresh } from "@/components/PullToRefresh";
import { QuickLaunch } from "@/components/QuickLaunch";
import { RoleSync } from "@/components/RoleSync";
import { Toaster } from "@/components/Toaster";
import { UndoBar } from "@/components/UndoBar";
import { Safe } from "@/components/Safe";
import { LOCALE_SCRIPT } from "@/lib/i18n";
import { HELLO_SCRIPT, LAB_SCRIPT, TEXT_SCALE_SCRIPT, THEME_SCRIPT } from "@/lib/theme";
import "@fontsource-variable/plus-jakarta-sans";
import "@fontsource-variable/readex-pro";
import "./globals.css";
import "./clean.css";
import "@fontsource-variable/baloo-bhaijaan-2";
import "./us.css";
import "./log.css";
import "./album.css";
import "./screens.css";
import "./rooms.css";
import "./moments.css";
import "./together.css";
import "./inner.css";
import "./motion.css";
import "./chat.css";
import "./games.css";
import "./onward.css";
import "./health.css";
import "./rhythm.css";
import "./look.css";
import "./fresh.css";
import "./learn.css";
import "./daily.css";
import "./stamps.css";
import "./upgrades.css";
import "./studio.css";
import "./feel.css";

const FIRST_PAINT_CSS = 'html{background:#ffffff;color:#1b2445}html[data-theme="dark"]{background:#141b36;color:#f2f5ff}';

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
  colorScheme: "light dark",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#d8ecfb" },
    { media: "(prefers-color-scheme: dark)", color: "#25316a" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" data-theme="light" suppressHydrationWarning className="h-full antialiased">
      <head>
        {/* First paint is the night colour, even before the stylesheet loads. */}
        <style dangerouslySetInnerHTML={{ __html: FIRST_PAINT_CSS }} />
        <script dangerouslySetInnerHTML={{ __html: LAB_SCRIPT }} />
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
        <script dangerouslySetInnerHTML={{ __html: TEXT_SCALE_SCRIPT }} />
        <script dangerouslySetInnerHTML={{ __html: LOCALE_SCRIPT }} />
        <script dangerouslySetInnerHTML={{ __html: HELLO_SCRIPT }} />
      </head>
      <body className="min-h-full">
        <Safe name="AppLock">
          <AppLock />
        </Safe>
        <Safe name="Hello">
          <Hello />
        </Safe>
        {/* Each piece of the frame is caught on its own: one breaking can't take the whole app down. */}
        <Safe name="Boot">
          <Boot />
        </Safe>
        <Safe name="RoleSync">
          <RoleSync />
        </Safe>
        <Safe name="Nav">
          <Nav />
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
          {children}
        </main>
        <Safe name="Overlays">
          <Overlays />
        </Safe>
        <Safe name="Log">
          <LogHost />
        </Safe>
        <Safe name="Dock">
          <Dock />
        </Safe>
        <Safe name="VoiceBar">
          <VoiceBar />
        </Safe>
        <Safe name="Alive">
          <Alive />
        </Safe>
        <Safe name="DuoSync">
          <DuoSync />
        </Safe>
        <Safe name="AutoTicks">
          <AutoTicks />
        </Safe>
        <Safe name="News">
          <News />
        </Safe>
        <Safe name="Toaster">
          <Toaster />
        </Safe>
        <MotionCalm />
        <Safe name="UndoBar">
          <UndoBar />
        </Safe>
      </body>
    </html>
  );
}
