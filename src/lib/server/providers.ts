import { z } from "zod";
import { BUNNY_SOURCES } from "../samples";
import { matches } from "../ranking";
import type { Provider, ProviderInfo, Source } from "../types";
import { catalogEntrySchema } from "../schemas";
import { validateSource } from "./validation";
function catalog(): Source[] {
  const entries = z
    .array(catalogEntrySchema)
    .max(500)
    .parse(JSON.parse(process.env.AUTHORIZED_CATALOG_JSON || "[]"));
  return entries.map((s) => ({
    ...s,
    id: `catalog-${s.id}`,
    providerId: "catalog",
    providerName: "Authorized catalog",
    airplay: "candidate",
    validation: "pending",
    reliability: 0.5,
  }));
}
const mux: Provider = {
  id: "mux",
  name: "Open film samples",
  baseUrl: "https://test-streams.mux.dev",
  mediaTypes: ["movie"],
  searchCapabilities: ["Title + year", "TMDB", "IMDb"],
  status: "available",
  description:
    "Big Buck Bunny, from Mux’s public HLS test catalog. Ad-free, direct playback.",
  async search(q) {
    return BUNNY_SOURCES.filter((s) => matches(s, q));
  },
  resolve: validateSource,
  compatibility(s) {
    return s.airplay;
  },
  async healthCheck(signal) {
    const s = await validateSource(BUNNY_SOURCES[0], signal);
    return {
      ok: s.validation === "reachable",
      message: s.validationMessage || "",
    };
  },
};
const custom: Provider = {
  id: "catalog",
  name: "Authorized catalog",
  baseUrl: "",
  mediaTypes: ["movie", "tv"],
  searchCapabilities: ["Title + year", "TMDB", "IMDb", "Season + episode"],
  status:
    process.env.AUTHORIZED_CATALOG_JSON &&
    process.env.AUTHORIZED_CATALOG_JSON !== "[]"
      ? "available"
      : "unconfigured",
  description:
    "Your deployment’s permitted media catalog. Configure approved HTTPS hosts and exact title mappings.",
  async search(q) {
    return catalog().filter((s) => matches(s, q));
  },
  resolve: validateSource,
  compatibility(s) {
    return s.airplay;
  },
  async healthCheck(signal) {
    const first = catalog()[0];
    if (!first) return { ok: false, message: "No catalog configured." };
    const s = await validateSource(first, signal);
    return {
      ok: s.validation === "reachable",
      message: s.validationMessage || "",
    };
  },
};
export const providers: Provider[] = [mux, custom];
export const providerDirectory = (): ProviderInfo[] =>
  providers.map(
    ({
      id,
      name,
      baseUrl,
      mediaTypes,
      searchCapabilities,
      status,
      description,
    }) => ({
      id,
      name,
      baseUrl,
      mediaTypes,
      searchCapabilities,
      status,
      description,
    }),
  );
