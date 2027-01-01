import { error } from "@sveltejs/kit";
import { getPost } from "../posts.server.js";

export const prerender = false;

export async function load({ params, setHeaders }) {
  const post = await getPost(params.slug);
  if (!post) error(404, "Article not found");
  setHeaders({ "cache-control": "public, max-age=0, s-maxage=60" });
  return { post };
}
