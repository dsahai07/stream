"use client";
import { useState } from "react";
import Link from "next/link";
import { Bookmark } from "lucide-react";
import { Poster } from "@/components/cards";
import { useLibrary } from "@/lib/store";
export default function Watchlist() {
  const titles = useLibrary((s) => s.watchlist);
  const [type, setType] = useState("all");
  const filtered = titles.filter(
    (t) => type === "all" || t.media_type === type,
  );
  return (
    <div className="page-wrap">
      <p className="eyebrow">A LITTLE SOMETHING FOR LATER</p>
      <h1>
        My watchlist<span className="count">{titles.length}</span>
      </h1>
      <p className="page-intro">
        All the stories you don’t want to forget. Saved on this device.
      </p>
      <div className="filter-chips">
        {[
          ["all", "Everything"],
          ["movie", "Movies"],
          ["tv", "TV shows"],
        ].map(([id, label]) => (
          <button
            className={type === id ? "active" : ""}
            key={id}
            onClick={() => setType(id)}
          >
            {label}
          </button>
        ))}
      </div>
      {filtered.length ? (
        <div className="poster-grid">
          {filtered.map((t) => (
            <Poster key={`${t.media_type}:${t.id}`} title={t} />
          ))}
        </div>
      ) : (
        <div className="empty-state">
          <Bookmark size={34} />
          <h2>Your next movie night starts here.</h2>
          <p>Tap the bookmark on a title to save it for later.</p>
          <Link href="/search" className="button primary">
            Discover something good
          </Link>
        </div>
      )}
    </div>
  );
}
