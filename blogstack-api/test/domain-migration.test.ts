import { expect, test } from "bun:test";
import { app } from "../src/index.js";
import { appOrigins } from "../src/lib/app-origins.js";
import { fixture } from "./support.js";

test("domain migration accepts configured dashboard origins and rejects lookalikes", async () => {
  const f = fixture();
  f.env.API_URL = f.env.FRONTEND_URL = "https://app.blogstax.dev";
  f.env.LEGACY_APP_URL =
    "https://blogstack-app.hidden-silence-2d18.workers.dev";
  const cookie = (await f.session()).replace(
    "better-auth.session_token",
    "__Secure-better-auth.session_token",
  );
  const request = (origin: string) =>
    app.request(
      "/accounts/me",
      {
        method: "PATCH",
        headers: { origin, cookie, "content-type": "application/json" },
        body: JSON.stringify({ name: "Domain migration" }),
      },
      f.env,
      f.ctx,
    );

  for (const origin of appOrigins(f.env)) {
    const response = await request(origin);
    expect(response.status).toBe(200);
    expect(response.headers.get("access-control-allow-origin")).toBe(origin);
    expect(response.headers.get("access-control-allow-credentials")).toBe(
      "true",
    );
  }
  for (const origin of [
    "https://app.blogstax.dev.evil.example",
    "https://evil.example",
    "null",
  ]) {
    const response = await request(origin);
    expect(response.status).toBe(403);
    expect((await response.json()).error).toBe("Invalid origin");
    expect(response.headers.get("access-control-allow-origin")).not.toBe(
      origin,
    );
  }

  delete f.env.LEGACY_APP_URL;
  expect(
    (await request("https://blogstack-app.hidden-silence-2d18.workers.dev"))
      .status,
  ).toBe(403);
  expect(appOrigins(f.env)).toEqual(["https://app.blogstax.dev"]);
});

test("verification callbacks preserve approved hosts and reject external redirects", async () => {
  const f = fixture();
  f.env.API_URL = f.env.FRONTEND_URL = "https://app.blogstax.dev";
  f.env.LEGACY_APP_URL =
    "https://blogstack-app.hidden-silence-2d18.workers.dev";
  for (const origin of [...appOrigins(f.env), "https://evil.example"]) {
    const response = await app.request(
      "/api/resend-verification",
      {
        method: "POST",
        headers: {
          origin: f.env.FRONTEND_URL,
          "content-type": "application/json",
        },
        body: JSON.stringify({
          email: "unknown@example.com",
          callbackURL: origin + "/projects",
        }),
      },
      f.env,
      f.ctx,
    );
    expect(response.status).toBe(origin === "https://evil.example" ? 400 : 200);
  }
});
