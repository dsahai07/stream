const limits = new Map<string, { count: number; reset: number }>();
export function rateLimited(req: Request, bucket: string, max = 40) {
  // Vercel supplies x-forwarded-for. This is per warm instance, not a distributed quota.
  const key = `${bucket}:${req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local"}`;
  const now = Date.now();
  for (const [k, v] of limits) if (v.reset < now) limits.delete(k);
  if (limits.size > 10000) return true;
  const entry = limits.get(key) || { count: 0, reset: now + 60000 };
  entry.count++;
  limits.set(key, entry);
  return entry.count > max;
}
export async function smallJson(req: Request) {
  if (Number(req.headers.get("content-length") || 0) > 32768)
    throw new Error("Request too large.");
  if (!req.body) throw new Error("Missing body.");
  const reader = req.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > 32768) {
      await reader.cancel();
      throw new Error("Request too large.");
    }
    chunks.push(value);
  }
  return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}
export const jsonError = (message: string, status = 400) =>
  Response.json(
    { error: message },
    { status, headers: { "Cache-Control": "no-store" } },
  );
