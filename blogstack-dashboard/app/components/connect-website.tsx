import * as React from "react";
import { Button } from "@blogstack/ui";
import { apiBase } from "../lib/api";
import { Panel } from "./feedback";

const INSTALLER = "https://registry.blogstax.dev/downloads/blogstax-0.2.0.tgz";

export function installCommand(slug: string, blogUrl: string) {
  let site = "https://example.com",
    path = "blog";
  try {
    const url = new URL(blogUrl);
    site = url.origin;
    path = url.pathname.replace(/^\/+|\/+$/g, "") || path;
  } catch {
    /* shown with an example address until the website is set */
  }
  return [
    "npx --yes " + INSTALLER + " add",
    "--project " + slug,
    "--site " + site,
    ...(path === "blog" ? [] : ["--path " + path]),
    ...(apiBase === "https://app.blogstax.dev" ? [] : ["--api " + apiBase]),
  ].join(" ");
}
export function ConnectWebsite({
  slug,
  blogUrl,
}: {
  slug: string;
  blogUrl: string;
}) {
  const [copied, setCopied] = React.useState(false);
  const command = installCommand(slug, blogUrl);
  return (
    <Panel title="Add this blog to your website">
      {blogUrl ? null : (
        <p className="text-sm text-amber-800">
          Set the website blog URL in Settings first, so this command has the
          right address.
        </p>
      )}
      <p className="text-sm text-muted-foreground">
        Run this in your website’s folder. It works with Next.js, Astro,
        SvelteKit, Nuxt, React Router, and PHP, keeps your site’s own fonts and
        colors, and never replaces your files.
      </p>
      <div className="flex flex-wrap items-start gap-2">
        <code className="min-w-0 flex-1 break-all rounded border bg-muted/40 p-3 text-xs">
          {command}
        </code>
        <Button
          variant="outline"
          disabled={!blogUrl}
          onClick={() =>
            void navigator.clipboard
              .writeText(command)
              .then(() => setCopied(true))
              .catch(() => setCopied(false))
          }
        >
          {copied ? "Copied" : "Copy"}
        </Button>
      </div>
      <p className="text-xs text-muted-foreground">
        Using something else?{" "}
        <a
          className="underline"
          href="https://docs.blogstax.dev/docs/sdk"
          target="_blank"
          rel="noreferrer"
        >
          Build the pages with the JSON API
        </a>
        .
      </p>
    </Panel>
  );
}
