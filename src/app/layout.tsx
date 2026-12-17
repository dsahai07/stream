import type { Metadata, Viewport } from "next";
import { Shell } from "@/components/shell";
import "./globals.css";
export const metadata: Metadata = {
  title: {
    default: "Streamline — Your own little cinema",
    template: "%s · Streamline",
  },
  description:
    "Discover movies, keep your watchlist, and take authorized streams to the big screen with AirPlay.",
  applicationName: "Streamline",
  appleWebApp: {
    capable: true,
    title: "Streamline",
    statusBarStyle: "black-translucent",
  },
  icons: { icon: "/icon-192.png", apple: "/apple-touch-icon.png" },
  manifest: "/manifest.webmanifest",
};
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#08090B",
};
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>
        <Shell>{children}</Shell>
      </body>
    </html>
  );
}
