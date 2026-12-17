import { test, expect } from "@playwright/test";
test("home has real sample, responsive layout, persistent watchlist, and safe PWA cache", async ({
  page,
}, testInfo) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Big Buck Bunny",
  );
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  await page.screenshot({
    path: `artifacts/home-${testInfo.project.name}.png`,
    fullPage: true,
  });
  await page.getByRole("button", { name: "My watchlist", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "In watchlist", exact: true }),
  ).toBeVisible();
  await page.waitForTimeout(400);
  await page.reload();
  await expect(
    page.getByRole("button", { name: "In watchlist", exact: true }),
  ).toBeVisible();
  await page.goto("/watchlist");
  await expect(
    page.getByRole("heading", { name: "Big Buck Bunny" }),
  ).toBeVisible();
  const manifest = await page.request.get("/manifest.webmanifest");
  expect(manifest.ok()).toBe(true);
  expect((await manifest.json()).display).toBe("standalone");
  expect((await page.request.get("/icon-192.png")).ok()).toBe(true);
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  const cached = await page.evaluate(async () => {
    const names = await caches.keys();
    return (
      await Promise.all(
        names.map(async (n) =>
          (await (await caches.open(n)).keys()).map((r) => r.url),
        ),
      )
    ).flat();
  });
  expect(cached.some((u) => u.endsWith("/offline.html"))).toBe(true);
  expect(cached.every((u) => !u.includes("/api/") && !u.includes("m3u8"))).toBe(
    true,
  );
});
test("search debounce, filters, empty results and title selection", async ({
  page,
}) => {
  await page.goto("/search");
  await page
    .getByRole("textbox", { name: "Search movies and TV shows" })
    .fill("Big Buck");
  await expect(
    page.getByRole("heading", { name: "Big Buck Bunny", exact: true }),
  ).toBeVisible();
  await page
    .getByRole("textbox", { name: "Search movies and TV shows" })
    .fill("This film does not exist 123");
  await expect(
    page.getByRole("heading", { name: "No titles found" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Clear search" }).click();
  await page.getByRole("link", { name: "View Big Buck Bunny" }).click();
  await expect(
    page.getByRole("heading", { name: "Big Buck Bunny", exact: true }),
  ).toBeVisible();
});
test("source discovery uses a reachable full-film HLS source and starts actual playback", async ({
  page,
}) => {
  await page.goto("/title/movie/10378");
  await page.getByRole("button", { name: "Watch now", exact: true }).click();
  await expect(page.locator("video")).toBeVisible({ timeout: 45000 });
  await page.locator("video").evaluate(async (v: HTMLVideoElement) => {
    await v.play();
  });
  await expect
    .poll(
      () =>
        page.locator("video").evaluate((v: HTMLVideoElement) => v.currentTime),
      { timeout: 40000 },
    )
    .toBeGreaterThan(1);
  await page.getByRole("button", { name: "Sources", exact: true }).click();
  await expect(
    page.getByText("Endpoint reachable", { exact: false }).first(),
  ).toBeVisible();
  await page.getByRole("button", { name: "AirPlay", exact: true }).click();
  await expect(
    page.getByText("AirPlay controls are unavailable in this browser.", {
      exact: false,
    }),
  ).toBeVisible();
  await page.locator("video").evaluate((v: HTMLVideoElement) => {
    v.currentTime = 25;
    v.pause();
  });
  await page.locator(".source-option").nth(1).click();
  await expect
    .poll(
      () =>
        page.locator("video").evaluate((v: HTMLVideoElement) => v.currentTime),
      { timeout: 30000 },
    )
    .toBeGreaterThan(20);
  await page.locator("video").evaluate((v: HTMLVideoElement) => v.pause());
  await page.waitForTimeout(300);
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Continue watching" }),
  ).toBeVisible();
  await page.locator(".continue-card a").first().click();
  await expect(page.locator("video")).toBeVisible({ timeout: 45000 });
  await expect
    .poll(
      () =>
        page.locator("video").evaluate((v: HTMLVideoElement) => v.currentTime),
      { timeout: 30000 },
    )
    .toBeGreaterThan(20);
});
test("no enabled providers produces an honest no-source result", async ({
  page,
}) => {
  await page.goto("/settings/providers");
  await page
    .getByRole("switch", { name: "Enable Open film samples" })
    .uncheck();
  await page.waitForTimeout(300);
  await page.goto("/title/movie/10378");
  await page.getByRole("button", { name: "Watch now", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "No compatible source found" }),
  ).toBeVisible();
  await expect(page.locator("video")).toHaveCount(0);
});
test("MP4 test plays and invalid custom URLs are rejected", async ({
  page,
}) => {
  await page.goto("/airplay-test");
  await page.getByRole("button", { name: /W3C.*MP4 trailer/ }).click();
  await expect(page.locator("video")).toBeVisible();
  await page.locator("video").evaluate(async (v: HTMLVideoElement) => {
    await v.play();
  });
  await expect
    .poll(
      () =>
        page.locator("video").evaluate((v: HTMLVideoElement) => v.currentTime),
      { timeout: 30000 },
    )
    .toBeGreaterThan(1);
  await page.getByText("Test your own direct URL", { exact: true }).click();
  await page
    .getByRole("textbox", { name: "HTTPS media URL" })
    .fill("https://127.0.0.1/video.mp4");
  await page
    .getByRole("checkbox", {
      name: "I am authorized to access this direct media source.",
    })
    .check();
  await page.getByRole("button", { name: "Load source" }).click();
  await expect(
    page.getByRole("alert").filter({ hasText: "public DNS" }),
  ).toContainText("public DNS");
});
test("personal source persistence and provider controls", async ({ page }) => {
  await page.goto("/settings/providers");
  await page.getByRole("button", { name: "Add personal source" }).click();
  await page
    .getByRole("textbox", { name: "Title", exact: true })
    .fill("My film");
  await page.getByRole("spinbutton", { name: "Release year" }).fill("2026");
  await page
    .getByRole("textbox", { name: "HTTPS media URL" })
    .fill("https://media.w3.org/2010/05/bunny/trailer.mp4");
  await page
    .getByRole("combobox", { name: "Format", exact: true })
    .selectOption("mp4");
  await page
    .getByRole("checkbox", {
      name: "I am authorized to access this source directly.",
    })
    .check();
  await page.getByRole("button", { name: "Save source" }).click();
  await expect(page.getByText("My film", { exact: true })).toBeVisible();
  await page.waitForTimeout(300);
  await page.reload();
  await expect(page.getByText("My film", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Remove source for My film" }).click();
  await expect(page.getByText("My film", { exact: true })).toHaveCount(0);
});
test("player falls back after an actual media error (discovery fixture)", async ({
  page,
}) => {
  const common = {
    title: "Big Buck Bunny",
    tmdbId: 10378,
    mediaType: "movie",
    year: 2008,
    providerId: "fixture",
    providerName: "Playback test fixture",
    format: "mp4",
    language: "und",
    subtitles: false,
    adFree: true,
    airplay: "candidate",
    validation: "reachable",
    reliability: 1,
    version: "fixture-trailer",
  };
  await page.route("**/api/sources", (route) =>
    route.fulfill({
      contentType: "application/x-ndjson",
      body:
        JSON.stringify({
          stage: "done",
          sources: [
            {
              ...common,
              id: "broken",
              url: "https://media.w3.org/streamline-unavailable.mp4",
            },
            {
              ...common,
              id: "working",
              url: "https://media.w3.org/2010/05/bunny/trailer.mp4",
            },
          ],
          failures: [],
        }) + "\n",
    }),
  );
  await page.route("**/streamline-unavailable.mp4", (route) =>
    route.abort("failed"),
  );
  await page.goto("/title/movie/10378");
  await page.getByRole("button", { name: "Watch now", exact: true }).click();
  await expect
    .poll(() =>
      page.locator("video").evaluate((v: HTMLVideoElement) => v.currentSrc),
    )
    .toContain("/bunny/trailer.mp4");
  await page.locator("video").evaluate(async (v: HTMLVideoElement) => {
    await v.play();
  });
  await expect
    .poll(() =>
      page.locator("video").evaluate((v: HTMLVideoElement) => v.currentTime),
    )
    .toBeGreaterThan(1);
});
test("TV episode selection passes the exact identity to discovery (metadata fixture)", async ({
  page,
}) => {
  await page.route("**/api/metadata?**", (route) => {
    const u = new URL(route.request().url());
    if (u.searchParams.get("action") === "details")
      return route.fulfill({
        json: {
          title: {
            id: 999,
            media_type: "tv",
            title: "TV integration fixture",
            year: 2026,
            overview: "Fixture used only for automated testing.",
            poster: null,
            backdrop: null,
          },
          seasons: [{ season_number: 1, name: "Season 1", episode_count: 2 }],
          cast: [],
          similar: [],
          trailers: [],
          availability: {},
        },
      });
    if (u.searchParams.get("action") === "season")
      return route.fulfill({
        json: {
          episodes: [1, 2].map((n) => ({
            id: n,
            episode_number: n,
            season_number: 1,
            name: `Episode ${n}`,
            overview: "Test episode",
            still_path: null,
            runtime: 20,
          })),
        },
      });
    return route.continue();
  });
  let selected:
    { query: { season: number; episode: number; tmdbId: number } } | undefined;
  await page.route("**/api/sources", (route) => {
    selected = route.request().postDataJSON();
    return route.fulfill({
      contentType: "application/x-ndjson",
      body: '{"stage":"done","sources":[],"failures":[]}\n',
    });
  });
  await page.goto("/title/tv/999");
  await page.getByRole("button", { name: /Episode 2 Test episode/ }).click();
  await page.getByRole("button", { name: "Watch now", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "No compatible source found" }),
  ).toBeVisible();
  expect(selected?.query).toMatchObject({ season: 1, episode: 2, tmdbId: 999 });
});
