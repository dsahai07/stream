import { lookup } from "node:dns/promises";
import { request } from "node:https";
import { isIP } from "node:net";
import { publicMediaUrl } from "../urls";
export function isPublicAddress(address: string): boolean {
  if (isIP(address) === 4) {
    const [a, b] = address.split(".").map(Number);
    return !(
      a === 0 ||
      a === 10 ||
      a === 127 ||
      a >= 224 ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && (b === 168 || b === 0)) ||
      (a === 100 && b >= 64 && b <= 127) ||
      (a === 198 && (b === 18 || b === 19 || b === 51)) ||
      (a === 203 && b === 0)
    );
  }
  // Only global-unicast IPv6; reject documentation and mapped IPv4 ranges.
  return (
    isIP(address) === 6 &&
    /^[23]/i.test(address) &&
    !address.toLowerCase().startsWith("2001:db8") &&
    !address.toLowerCase().startsWith("2002:") &&
    !address.toLowerCase().startsWith("2001:0:")
  );
}
export const allowedHosts = () =>
  new Set([
    "test-streams.mux.dev",
    "media.w3.org",
    "devstreaming-cdn.apple.com",
    ...(process.env.MEDIA_ALLOWED_HOSTS || "")
      .split(",")
      .map((h) => h.trim().toLowerCase())
      .filter(Boolean),
  ]);
export async function boundedMediaRequest(
  raw: string,
  signal: AbortSignal,
  method: "GET" | "HEAD" = "GET",
) {
  const u = new URL(publicMediaUrl(raw));
  if (!allowedHosts().has(u.hostname))
    throw new Error("Host is not approved for server validation.");
  const addresses = await Promise.race([
    lookup(u.hostname, { all: true }),
    new Promise<never>((_resolve, reject) => {
      if (signal.aborted) reject(signal.reason);
      else
        signal.addEventListener("abort", () => reject(signal.reason), {
          once: true,
        });
    }),
  ]);
  if (!addresses.length || addresses.some((a) => !isPublicAddress(a.address)))
    throw new Error("Host resolved to a non-public address.");
  signal.throwIfAborted();
  const pinned = addresses[0];
  return new Promise<{ status: number; type: string; body: string }>(
    (resolve, reject) => {
      const req = request(
        u,
        {
          method,
          signal,
          timeout: 7000,
          agent: false,
          lookup: (_host, options, cb) => {
            if (options.all) cb(null, [pinned]);
            else cb(null, pinned.address, pinned.family);
          },
          headers: {
            Accept: "*/*",
            "User-Agent": "Streamline/1.0",
            ...(method === "GET" ? { Range: "bytes=0-65535" } : {}),
          },
        },
        (res) => {
          const status = res.statusCode || 0;
          if (status < 200 || status >= 300) {
            res.destroy();
            reject(
              new Error(
                `Media server returned ${status}; redirects are not followed.`,
              ),
            );
            return;
          }
          const chunks: Buffer[] = [];
          let size = 0;
          let done = false;
          const finish = () => {
            if (done) return;
            done = true;
            resolve({
              status,
              type: String(res.headers["content-type"] || ""),
              body: Buffer.concat(chunks).toString("utf8"),
            });
          };
          res.on("data", (chunk: Buffer) => {
            const remaining = 65536 - size;
            chunks.push(chunk.subarray(0, Math.max(0, remaining)));
            size += chunk.length;
            if (size >= 65536) {
              finish();
              res.destroy();
            }
          });
          res.on("end", finish);
          res.on("error", reject);
        },
      );
      req.on("timeout", () =>
        req.destroy(new Error("Media request timed out.")),
      );
      req.on("error", reject);
      req.end();
    },
  );
}
