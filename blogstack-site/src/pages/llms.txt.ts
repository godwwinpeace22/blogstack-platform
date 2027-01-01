import type { APIRoute } from "astro";
import { DOCS_URL, SOURCE_URL } from "../lib/site";
export const GET: APIRoute = () =>
  new Response(
    [
      "# BlogStax",
      "> For agencies and freelancers: add a blog to a client's existing website and give the client a hosted editor. Free until paid plans open.",
      "",
      "## Integration",
      "- Quickstart: " + DOCS_URL + "/docs/quickstart",
      "- AI setup guide: " + DOCS_URL + "/docs/ai-setup",
      "- Full platform self-hosting: " + DOCS_URL + "/docs/self-hosting",
      "- Complete MIT source: " + SOURCE_URL,
      "- Public SDK: " + DOCS_URL + "/docs/sdk",
      "- Editable components: " + DOCS_URL + "/docs/components",
      "- One command installs on Next.js, Astro, SvelteKit, Nuxt, React Router and PHP: " +
        DOCS_URL +
        "/docs/quickstart",
      "- MCP server for writing from an AI tool: " + DOCS_URL + "/docs/mcp",
      "- Guides for Next.js, Astro, SvelteKit, Nuxt, React Router and PHP: https://blogstax.dev/blog",
      "- Comparisons with other blog tools: https://blogstax.dev/compare",
      "",
      "## Publishing",
      "- SEO: " + DOCS_URL + "/docs/seo",
      "- Analytics and link health: " + DOCS_URL + "/docs/analytics",
      "- Publishing AI assistants: " + DOCS_URL + "/docs/agents",
      "",
      "## Important boundaries",
      "Other frameworks can use the public JSON API or the JavaScript SDK.",
      "Public reads need a project slug, not a private management key.",
      "The complete MIT platform can run in the operator's own Cloudflare account. It needs the operator's own provider resources and email configuration, without a BlogStax Cloud subscription or Polar setup.",
      "The blog frontend also runs on Node.js. A Docker/VPS backend runtime is not included.",
      "Preserve existing routes, configuration and SEO. Obtain the website owner's approval before deploying or changing external services.",
    ].join("\n"),
    { headers: { "Content-Type": "text/plain; charset=utf-8" } },
  );
