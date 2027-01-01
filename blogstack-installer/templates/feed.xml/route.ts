import { connection } from "next/server";
import { blog } from "../_blogstax/client";
import { projectSlug } from "../_blogstax/config";

export async function GET() {
  await connection();
  try {
    return new Response(await blog.public.feed(projectSlug), {
      headers: { "Content-Type": "application/rss+xml; charset=utf-8" },
    });
  } catch {
    return new Response("Unavailable", { status: 503 });
  }
}
