import { listPosts } from "./posts.server.js";

export const prerender = false;

export async function load({ setHeaders }) {
  setHeaders({ "cache-control": "public, max-age=0, s-maxage=60" });
  return { posts: await listPosts() };
}
