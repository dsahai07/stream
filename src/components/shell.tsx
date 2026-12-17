"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import {
  Home,
  Search,
  Bookmark,
  Settings,
  Airplay,
  Play,
  ArrowUpRight,
} from "lucide-react";
import { useLibrary } from "@/lib/store";
const nav = [
  { href: "/", label: "Home", icon: Home },
  { href: "/search", label: "Search", icon: Search },
  { href: "/watchlist", label: "Watchlist", icon: Bookmark },
  { href: "/settings", label: "Settings", icon: Settings },
];
export function Shell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const [offline, setOffline] = useState(false);
  const [storageError, setStorageError] = useState(false);
  useEffect(() => {
    setOffline(!navigator.onLine);
    const online = () => setOffline(!navigator.onLine),
      storage = () => setStorageError(true);
    window.addEventListener("online", online);
    window.addEventListener("offline", online);
    window.addEventListener("streamline-storage-error", storage);
    if ("serviceWorker" in navigator && process.env.NODE_ENV === "production")
      void navigator.serviceWorker.register("/sw.js").catch(() => {});
    if (!useLibrary.getState().hydrated) void useLibrary.persist.rehydrate();
    return () => {
      window.removeEventListener("online", online);
      window.removeEventListener("offline", online);
      window.removeEventListener("streamline-storage-error", storage);
    };
  }, []);
  return (
    <>
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <header className="topbar">
        <Link className="brand" href="/" aria-label="Streamline home">
          <span className="brand-symbol">
            <Play size={19} fill="currentColor" />
          </span>
          streamline<span className="brand-dot">.</span>
        </Link>
        <nav className="desktop-nav" aria-label="Main navigation">
          {nav.slice(0, 3).map((n) => (
            <Link
              key={n.href}
              href={n.href}
              className={path === n.href ? "active" : ""}
            >
              {n.label === "Home" ? "Discover" : n.label}
            </Link>
          ))}
        </nav>
        <div className="header-actions">
          <Link className="airplay-link" href="/airplay-test">
            <Airplay size={17} />
            <span>Made for your big screen</span>
          </Link>
          <Link
            className={`icon-button ${path.startsWith("/settings") ? "active" : ""}`}
            href="/settings"
            aria-label="Settings"
          >
            <Settings size={19} />
          </Link>
        </div>
      </header>
      {offline && (
        <div className="global-notice">
          You’re offline. Your library is saved on this device; discovery and
          playback need a connection.
        </div>
      )}
      {storageError && (
        <div role="alert" className="global-notice">
          Local storage is unavailable. Changes may not survive closing this
          tab.
        </div>
      )}
      <main id="main">{children}</main>
      <footer>
        <Link href="/" className="footer-brand">
          streamline.
        </Link>
        <span>Your next great watch, a little closer.</span>
        <Link href="/about">
          About & credits <ArrowUpRight size={13} />
        </Link>
      </footer>
      <nav className="bottom-nav" aria-label="Mobile navigation">
        {nav.map((n) => (
          <Link
            key={n.href}
            href={n.href}
            className={
              (n.href === "/" ? path === "/" : path.startsWith(n.href))
                ? "active"
                : ""
            }
          >
            <n.icon size={21} />
            <span>{n.label}</span>
          </Link>
        ))}
      </nav>
    </>
  );
}
