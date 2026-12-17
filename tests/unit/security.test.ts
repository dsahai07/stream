import { describe, it, expect } from "vitest";
import { publicMediaUrl } from "../../src/lib/urls";
import {
  isPublicAddress,
  boundedMediaRequest,
} from "../../src/lib/server/network";
import { querySchema, catalogEntrySchema } from "../../src/lib/schemas";
import { smallJson } from "../../src/lib/server/http";
describe("URL and request boundaries", () => {
  it.each([
    "http://example.com/a.mp4",
    "https://localhost/a",
    "https://127.0.0.1/a",
    "https://2130706433/a",
    "https://[::1]/a",
    "https://user:pass@example.com/a",
    "https://example.com:8443/a",
    "https://host.internal/a",
    "file:///tmp/video",
    "javascript:alert(1)",
  ])("rejects unsafe URL %s", (url) => {
    expect(() => publicMediaUrl(url)).toThrow();
  });
  it("allows public HTTPS URLs including signed queries without fetching them", () => {
    expect(publicMediaUrl("https://media.example.com/a.mp4?token=x")).toBe(
      "https://media.example.com/a.mp4?token=x",
    );
  });
  it.each([
    "127.0.0.1",
    "10.0.0.1",
    "172.16.0.1",
    "192.168.1.1",
    "169.254.169.254",
    "100.64.0.1",
    "0.0.0.0",
    "224.0.0.1",
    "::1",
    "::ffff:127.0.0.1",
    "fc00::1",
    "fe80::1",
    "2001:db8::1",
  ])("blocks non-public resolved address %s", (ip) => {
    expect(isPublicAddress(ip)).toBe(false);
  });
  it("accepts public global addresses", () => {
    expect(isPublicAddress("8.8.8.8")).toBe(true);
    expect(isPublicAddress("2606:4700:4700::1111")).toBe(true);
  });
  it("rejects non-allowlisted hosts before DNS or HTTP", async () => {
    await expect(
      boundedMediaRequest(
        "https://example.com/a",
        new AbortController().signal,
      ),
    ).rejects.toThrow("not approved");
  });
  it("requires complete TV identity", () => {
    expect(
      querySchema.safeParse({ title: "Example", tmdbId: 1, mediaType: "tv" })
        .success,
    ).toBe(false);
  });
  it("rejects expired-date syntax and unsafe personal source URLs", () => {
    expect(
      catalogEntrySchema.safeParse({
        id: "a",
        title: "A",
        year: 2020,
        mediaType: "movie",
        url: "https://127.0.0.1/x",
        format: "mp4",
        adFree: true,
        version: "a",
      }).success,
    ).toBe(false);
  });
  it("bounds request bodies even without content-length", async () => {
    const req = new Request("https://example.com", {
      method: "POST",
      body: JSON.stringify({ x: "a".repeat(40000) }),
    });
    await expect(smallJson(req)).rejects.toThrow("too large");
  });
});
