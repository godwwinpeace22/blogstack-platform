import { load } from "../blog.server";

export async function loader() {
  const response = await load("/sitemap.xml");
  return new Response(await response.text(), {
    headers: { "Content-Type": "application/xml" },
  });
}
