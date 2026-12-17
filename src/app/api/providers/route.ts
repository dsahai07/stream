import { providerDirectory, providers } from "@/lib/server/providers";
import { jsonError, rateLimited } from "@/lib/server/http";
export const runtime = "nodejs";
export async function GET() {
  return Response.json(
    { providers: providerDirectory() },
    { headers: { "Cache-Control": "no-store" } },
  );
}
export async function POST(req: Request) {
  if (rateLimited(req, "health", 10))
    return jsonError("Please wait a minute before testing again.", 429);
  const id = new URL(req.url).searchParams.get("id");
  const p = providers.find((p) => p.id === id);
  if (!p) return jsonError("Unknown provider.");
  try {
    return Response.json(
      await p.healthCheck(
        AbortSignal.any([req.signal, AbortSignal.timeout(8000)]),
      ),
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch {
    return jsonError("Provider check failed.", 502);
  }
}
