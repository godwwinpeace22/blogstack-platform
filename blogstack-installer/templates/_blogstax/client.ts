import { BlogStackClient } from "@blogstack/sdk";
import { apiUrl } from "./config";

/** New and edited posts appear within this many seconds, without a deploy. */
const REFRESH_SECONDS = 60;

export const blog = new BlogStackClient({
  baseUrl: apiUrl,
  fetch: (input: RequestInfo | URL, init?: RequestInit) =>
    fetch(input, {
      ...init,
      cache: "force-cache",
      next: { revalidate: REFRESH_SECONDS },
    } as RequestInit),
});
