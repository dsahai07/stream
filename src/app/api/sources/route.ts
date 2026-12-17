import { z } from "zod";
import { querySchema } from "@/lib/schemas";
import { providers } from "@/lib/server/providers";
import { discover } from "@/lib/server/engine";
import { jsonError, rateLimited, smallJson } from "@/lib/server/http";
export const runtime = "nodejs";
export const maxDuration = 60;
const schema = z.object({
  query: querySchema,
  enabled: z.array(z.string().max(100)).max(20),
  cleanOnly: z.boolean().default(true),
  language: z.string().max(20).default("en"),
  quality: z.number().min(180).max(4320).optional(),
});
export async function POST(req: Request) {
  if (rateLimited(req, "sources", 15))
    return jsonError("Too many searches. Try again in a minute.", 429);
  let input: z.infer<typeof schema>;
  try {
    input = schema.parse(await smallJson(req));
  } catch {
    return jsonError("Invalid title or episode selection.");
  }
  const abort = new AbortController();
  const signal = AbortSignal.any([
    abort.signal,
    req.signal,
    AbortSignal.timeout(50000),
  ]);
  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    start(controller) {
      const emit = (event: unknown) => {
        if (!signal.aborted)
          controller.enqueue(encoder.encode(JSON.stringify(event) + "\n"));
      };
      void discover(
        input.query,
        providers.filter(
          (p) => input.enabled.includes(p.id) && p.status === "available",
        ),
        input,
        signal,
        emit,
      )
        .catch(() => {
          emit({
            stage: "error",
            message: "Discovery interrupted. Please retry.",
          });
        })
        .finally(() => {
          try {
            controller.close();
          } catch {
            /* reader canceled */
          }
        });
    },
    cancel() {
      abort.abort();
    },
  });
  return new Response(stream, {
    headers: {
      "Content-Type": "application/x-ndjson",
      "Cache-Control": "no-store, no-transform",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
