export const API_KEY_SCOPES = [
  "posts:read",
  "posts:write",
  "posts:publish",
  "media:read",
  "media:write",
  "tags:read",
  "tags:write",
  "projects:read",
  "seo:read",
  "links:read",
  "links:write",
  "analytics:read",
  "agent-runs:read",
  "agent-runs:write",
] as const;
export type ApiKeyScope = (typeof API_KEY_SCOPES)[number];
/** Anything that changes what readers can see needs its own permission. */
const PUBLISHING = new Set(["publish", "unpublish", "schedule"]);
export function permitsApiKey(
  key: { projectId: string; scopes: string[] },
  projectId: string | undefined,
  resource: string,
  method: string,
  operation?: string,
): boolean {
  if (!projectId || key.projectId !== projectId) return false;
  const action =
    method === "GET" || method === "HEAD"
      ? "read"
      : resource === "posts" &&
          (method === "DELETE" || PUBLISHING.has(operation ?? ""))
        ? "publish"
        : "write";
  return (
    key.scopes.includes(`${resource}:${action}`) &&
    (API_KEY_SCOPES as readonly string[]).includes(`${resource}:${action}`)
  );
}
