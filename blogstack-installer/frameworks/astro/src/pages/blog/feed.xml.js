import { load } from "../../lib/blog.js";
export const prerender = false;

export async function GET() {
  const response = await load("/feed.xml");
  return new Response(response ? await response.text() : null, {
    status: response ? 200 : 404,
    headers: { "Content-Type": "application/xml" },
  });
}
