import { describe, it, expect, vi, beforeEach } from "vitest";
vi.mock("../../src/lib/server/network", () => ({
  boundedMediaRequest: vi.fn(),
}));
import { boundedMediaRequest } from "../../src/lib/server/network";
import { validateSource } from "../../src/lib/server/validation";
import { BUNNY_SOURCES } from "../../src/lib/samples";
const request = vi.mocked(boundedMediaRequest),
  signal = new AbortController().signal;
beforeEach(() => request.mockReset());
describe("media validation", () => {
  it("rejects HTML landing pages masquerading as media", async () => {
    request.mockResolvedValue({
      status: 200,
      type: "text/html",
      body: "<html>Sign in</html>",
    });
    expect((await validateSource(BUNNY_SOURCES[0], signal)).validation).toBe(
      "failed",
    );
  });
  it("reads quality only from playlist resolution declarations", async () => {
    request.mockResolvedValue({
      status: 200,
      type: "application/vnd.apple.mpegurl",
      body: "#EXTM3U\n#EXT-X-STREAM-INF:BANDWIDTH=123,RESOLUTION=1920x1080\na.m3u8\n#EXT-X-STREAM-INF:BANDWIDTH=100,RESOLUTION=1280x720\nb.m3u8",
    });
    const s = await validateSource(BUNNY_SOURCES[0], signal);
    expect(s.validation).toBe("reachable");
    expect(s.resolution).toBe(1080);
  });
  it("leaves quality unknown on a media playlist", async () => {
    request.mockResolvedValue({
      status: 200,
      type: "audio/mpegurl",
      body: "#EXTM3U\n#EXTINF:10\na.ts",
    });
    expect(
      (await validateSource({ ...BUNNY_SOURCES[0], resolution: 2160 }, signal))
        .resolution,
    ).toBeUndefined();
  });
  it("distinguishes endpoint reachability from playback success", async () => {
    request.mockResolvedValue({ status: 200, type: "video/mp4", body: "" });
    const s = await validateSource(
      { ...BUNNY_SOURCES[0], format: "mp4" },
      signal,
    );
    expect(s.validation).toBe("reachable");
    expect(s.validationMessage).toContain("receiver compatibility");
  });
});
