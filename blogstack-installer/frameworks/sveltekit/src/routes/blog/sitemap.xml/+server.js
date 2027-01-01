import { load } from "../posts.server.js";

export const prerender = false;

export async function GET() {
  const response = await load("/sitemap.xml");
  return new Response(response ? await response.text() : null, {
    status: response ? 200 : 404,
    headers: { "content-type": "application/xml" },
  });
}
