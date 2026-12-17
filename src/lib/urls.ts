export function publicMediaUrl(input: string): string {
  const u = new URL(input);
  if (
    u.protocol !== "https:" ||
    u.username ||
    u.password ||
    (u.port && u.port !== "443")
  )
    throw new Error("Use an HTTPS URL without credentials or a custom port.");
  const h = u.hostname.toLowerCase();
  if (
    !h.includes(".") ||
    h.endsWith(".local") ||
    h.endsWith(".localhost") ||
    h.endsWith(".internal") ||
    h === "localhost" ||
    /^[\d.]+$/.test(h) ||
    h.includes(":") ||
    h.includes("[")
  )
    throw new Error("Use a public DNS hostname, not a local address.");
  return u.href;
}
