import { test, expect } from "bun:test";
import { dashboardResponse } from "../src/lib/dashboard.js";
test("same-origin dashboard hosting distinguishes browser navigation from API, callbacks and retained media", async () => {
  const seen: string[] = [];
  const assets = {
    fetch: async (request: Request) => {
      seen.push(new URL(request.url).pathname);
      return new Response("<html>Dashboard</html>", {
        headers: { "Content-Type": "text/html" },
      });
    },
  } as unknown as Fetcher;
  for (const path of [
    "/",
    "/login",
    "/register",
    "/invite/token",
    "/settings",
    "/settings/team",
    "/projects",
    "/projects/blog",
    "/projects/blog/posts/post",
    "/projects/blog/analytics",
  ]) {
    const response = await dashboardResponse(
      new Request("https://pilot.example" + path, {
        headers: { Accept: "text/html" },
      }),
      assets,
    );
    expect(response?.status).toBe(200);
    expect(response?.headers.get("X-Robots-Tag")).toBe("noindex, nofollow");
  }
  for (const path of [
    "/api/auth/verify-email",
    "/api/auth/get-session",
    "/public/blog/posts",
    "/billing/webhooks/polar",
    "/projects/blog/export",
    "/projects/blog/media/image/download",
    "/projects/blog/posts/post/preview",
  ]) {
    expect(
      await dashboardResponse(
        new Request("https://pilot.example" + path, {
          headers: { Accept: "text/html" },
        }),
        assets,
      ),
    ).toBeNull();
  }
  expect(
    await dashboardResponse(
      new Request("https://pilot.example/projects/blog", {
        headers: { Accept: "application/json" },
      }),
      assets,
    ),
  ).toBeNull();
  expect(
    await dashboardResponse(
      new Request("https://pilot.example/projects", {
        method: "POST",
        headers: { Accept: "text/html" },
      }),
      assets,
    ),
  ).toBeNull();
  expect(
    await dashboardResponse(
      new Request("https://pilot.example/assets/app.js"),
      assets,
    ),
  ).toBeInstanceOf(Response);
  expect(seen).toHaveLength(11);
});

test("dashboard branding and web icons are served as public assets with their cache and MIME headers", async () => {
  const seen: string[] = [];
  const assets = {
    fetch: async (request: Request) => {
      seen.push(request.url);
      const path = new URL(request.url).pathname;
      return new Response(request.method === "HEAD" ? null : "asset", {
        headers: {
          "Content-Type": path.endsWith(".svg")
            ? "image/svg+xml"
            : path.endsWith(".webmanifest")
              ? "application/manifest+json"
              : "image/png",
          "Cache-Control": "public, max-age=3600",
        },
      });
    },
  } as unknown as Fetcher;
  const paths = [
    "/brand/blogstax-horizontal-color.svg",
    "/brand/blogstax-horizontal-on-dark.svg",
    "/brand/blogstack-horizontal-color.svg",
    "/brand/blogstack-horizontal-on-dark.svg",
    "/favicon.svg?v=open-folio-1",
    "/favicon.ico?v=open-folio-1",
    "/favicon.svg?v=blogstax-1",
    "/favicon.ico?v=blogstax-1",
    "/favicon-16x16.png",
    "/favicon-32x32.png",
    "/favicon-48x48.png",
    "/favicon-64x64.png",
    "/favicon-dark.svg",
    "/favicon-dark-32x32.png",
    "/apple-touch-icon.png",
    "/android-chrome-192x192.png",
    "/android-chrome-512x512.png",
    "/maskable-icon-512x512.png",
    "/app-icon.svg",
    "/site.webmanifest",
  ];
  for (const path of paths) {
    for (const method of ["GET", "HEAD"]) {
      const request = new Request("https://pilot.example" + path, { method });
      const response = await dashboardResponse(request, assets);
      expect(response?.status).toBe(200);
      expect(response?.headers.get("Cache-Control")).toBe(
        "public, max-age=3600",
      );
      expect(response?.headers.get("X-Content-Type-Options")).toBe("nosniff");
      expect(response?.headers.get("X-Robots-Tag")).toBe("noindex, nofollow");
      expect(seen.at(-1)).toBe(request.url);
      if (path.endsWith(".webmanifest"))
        expect(response?.headers.get("Content-Type")).toBe(
          "application/manifest+json",
        );
    }
  }
  expect(seen).toHaveLength(paths.length * 2);
  expect(
    await dashboardResponse(
      new Request(
        "https://pilot.example/brand/blogstack-horizontal-color.svg",
        {
          method: "POST",
        },
      ),
      assets,
    ),
  ).toBeNull();
  expect(
    await dashboardResponse(
      new Request("https://pilot.example/api/brand.svg"),
      assets,
    ),
  ).toBeNull();
});
