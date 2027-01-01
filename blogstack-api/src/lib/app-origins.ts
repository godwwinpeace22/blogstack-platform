import type { Bindings } from "../types.js";

// The legacy origin is explicit so self-hosted installations never trust the
// managed dashboard by default. Cookies remain scoped to the requesting host.
export function appOrigins(
  env: Pick<Bindings, "FRONTEND_URL" | "API_URL" | "LEGACY_APP_URL">,
): string[] {
  return [
    ...new Set(
      [env.FRONTEND_URL, env.API_URL, env.LEGACY_APP_URL]
        .filter((value): value is string => Boolean(value))
        .map((value) => new URL(value).origin),
    ),
  ];
}
