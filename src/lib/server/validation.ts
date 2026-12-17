import type { Source } from "../types";
import { boundedMediaRequest } from "./network";
export async function validateSource(
  source: Source,
  signal: AbortSignal,
): Promise<Source> {
  const started = Date.now();
  try {
    if (source.expiresAt && Date.parse(source.expiresAt) <= Date.now())
      throw new Error("Source expired.");
    const result = await boundedMediaRequest(
      source.url,
      signal,
      source.format === "hls" ? "GET" : "HEAD",
    );
    let resolution: number | undefined;
    if (source.format === "hls") {
      if (!result.body.trimStart().startsWith("#EXTM3U"))
        throw new Error("Response is not an HLS playlist.");
      if (!/mpegurl|vnd\.apple|text\/plain|octet-stream/i.test(result.type))
        throw new Error("Unexpected playlist content type.");
      const heights = [...result.body.matchAll(/RESOLUTION=\d+x(\d+)/g)].map(
        (m) => Number(m[1]),
      );
      resolution = heights.length ? Math.max(...heights) : undefined;
    } else if (!/^video\/mp4/i.test(result.type))
      throw new Error("Response is not MP4 media.");
    return {
      ...source,
      resolution,
      validation: "reachable",
      validationMessage:
        "Endpoint verified; playback and receiver compatibility still depend on your device.",
      latencyMs: Date.now() - started,
    };
  } catch (e) {
    return {
      ...source,
      resolution: undefined,
      validation: "failed",
      validationMessage: e instanceof Error ? e.message : "Validation failed",
      latencyMs: Date.now() - started,
    };
  }
}
