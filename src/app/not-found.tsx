import Link from "next/link";
export default function NotFound() {
  return (
    <div className="empty-state">
      <h1>A scene is missing.</h1>
      <p>That page doesn’t exist.</p>
      <Link className="button primary" href="/">
        Back to discover
      </Link>
    </div>
  );
}
