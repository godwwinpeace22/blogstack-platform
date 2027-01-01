import * as React from "react";
import { Button } from "@blogstack/ui";
import { apiBase } from "../lib/api";
import { Panel, fieldClass } from "./feedback";

const url = (apiBase || window.location.origin) + "/mcp";
const TOOLS = {
  "Claude Code": {
    where: "Run this in your terminal:",
    text: (key: string) =>
      `claude mcp add --transport http blogstax ${url} --header "Authorization: Bearer ${key}"`,
  },
  Codex: {
    where:
      "Run this in your terminal. Codex reads the key from BLOGSTAX_KEY, so add the first line to your shell profile too:",
    text: (key: string) =>
      `export BLOGSTAX_KEY=${key}\ncodex mcp add blogstax --url ${url} --bearer-token-env-var BLOGSTAX_KEY`,
  },
  Cursor: {
    where: "Add this to ~/.cursor/mcp.json:",
    text: (key: string) =>
      JSON.stringify(
        {
          mcpServers: {
            blogstax: { url, headers: { Authorization: "Bearer " + key } },
          },
        },
        null,
        2,
      ),
  },
  "Another tool": {
    where:
      "Add a remote (Streamable HTTP) MCP server with this address and header:",
    text: (key: string) => `${url}\nAuthorization: Bearer ${key}`,
  },
};

export function ConnectAssistant({ plaintext }: { plaintext?: string }) {
  const [name, setName] = React.useState<keyof typeof TOOLS>("Claude Code"),
    [copied, setCopied] = React.useState(false);
  const tool = TOOLS[name],
    text = tool.text(plaintext ?? "YOUR_KEY");
  React.useEffect(() => setCopied(false), [text]);
  return (
    <Panel title="Write from your AI tool">
      <p className="text-sm text-muted-foreground">
        Ask your AI tool to draft, edit, and check articles in this blog. It
        connects through MCP, and can do only what the key allows.
      </p>
      <label className="block max-w-xs text-sm">
        Your tool
        <select
          className={fieldClass + " mt-1"}
          value={name}
          onChange={(e) => setName(e.target.value as keyof typeof TOOLS)}
        >
          {Object.keys(TOOLS).map((tool) => (
            <option key={tool}>{tool}</option>
          ))}
        </select>
      </label>
      <p className="text-sm">{tool.where}</p>
      <div className="flex flex-wrap items-start gap-2">
        <pre className="min-w-0 flex-1 whitespace-pre-wrap break-all rounded border bg-muted/40 p-3 text-xs">
          {text}
        </pre>
        <Button
          variant="outline"
          disabled={!plaintext}
          onClick={() =>
            void navigator.clipboard
              .writeText(text)
              .then(() => setCopied(true))
              .catch(() => setCopied(false))
          }
        >
          {copied ? "Copied" : "Copy"}
        </Button>
      </div>
      <p className="text-xs text-muted-foreground">
        {plaintext
          ? "This includes your new key. Treat it like a password."
          : "Create a key above, and it will be filled in here. "}
        {plaintext ? null : (
          <a
            className="underline"
            href="https://docs.blogstax.dev/docs/mcp"
            target="_blank"
            rel="noreferrer"
          >
            Read the guide
          </a>
        )}
      </p>
    </Panel>
  );
}
