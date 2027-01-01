import { describe, expect, test } from "bun:test";
import {
  Client,
  StreamableHTTPClientTransport,
} from "@modelcontextprotocol/client";
import { app } from "../src/index.js";
import { blocksToMarkdown, markdownToBlocks } from "../src/lib/markdown.js";
import { renderBlockNote } from "../src/lib/render.js";
import { fixture } from "./support.js";

type Fixture = ReturnType<typeof fixture>;
const DRAFTS = [
  "projects:read",
  "posts:read",
  "posts:write",
  "tags:read",
  "tags:write",
  "seo:read",
  "media:write",
];
async function connect(f: Fixture, token: string, mode?: "legacy" | "auto") {
  const client = new Client(
    { name: "test", version: "1" },
    mode ? { versionNegotiation: { mode } } : {},
  );
  await client.connect(
    new StreamableHTTPClientTransport(new URL("http://localhost:8787/mcp"), {
      requestInit: { headers: { Authorization: "Bearer " + token } },
      fetch: async (url, init) =>
        app.fetch(new Request(url, init as RequestInit), f.env, f.ctx),
    }),
  );
  const call = async (name: string, args: Record<string, unknown> = {}) => {
    const result: any = await client.callTool({ name, arguments: args });
    const text = result.content[0].text as string;
    return result.isError ? { error: text } : JSON.parse(text);
  };
  return { client, call };
}

describe("MCP server", () => {
  for (const mode of ["legacy", "auto"] as const)
    test(`writes, edits and publishes an article (${mode} clients)`, async () => {
      const f = fixture();
      const { client, call } = await connect(
        f,
        await f.key("p1", [...DRAFTS, "posts:publish"]),
        mode,
      );
      expect((await call("get_blog")).address).toBe("https://example.com/blog");
      await call("create_tag", { name: "Guides" });
      const draft = await call("create_draft", {
        title: "Choosing a domain",
        body: "Short names **win**.\n\n## Say it aloud\n\n- One\n- Two",
        excerpt: "How to pick one.",
        tags: ["guides"],
      });
      expect(draft).toMatchObject({
        status: "draft",
        slug: "choosing-a-domain",
      });
      const before = await app.request(
        "/public/p1/posts/choosing-a-domain",
        {},
        f.env,
        f.ctx,
      );
      expect(before.status).toBe(404);

      const read = await call("get_article", { id: draft.id });
      expect(read.tags).toEqual(["Guides"]);
      expect(read.body).toContain("## Say it aloud");
      const edited = await call("update_draft", {
        id: draft.id,
        revision: read.revision,
        searchTitle: "Pick a domain",
      });
      // Only the field that was sent changes.
      expect((await call("get_article", { id: draft.id })).body).toBe(
        read.body,
      );
      expect(
        (
          await call("update_draft", {
            id: draft.id,
            revision: read.revision,
            title: "Stale",
          })
        ).error,
      ).toContain("changed");
      const live = await call("publish_article", {
        id: draft.id,
        revision: edited.revision,
      });
      expect(live.status).toBe("published");
      const page: any = await (
        await app.request(
          "/public/p1/posts/choosing-a-domain",
          {},
          f.env,
          f.ctx,
        )
      ).json();
      expect(page.renderedHtml).toContain("<h2>Say it aloud</h2>");
      expect((await call("list_articles", { status: "published" })).total).toBe(
        1,
      );
      await client.close();
    });

  test("a key without the publish permission cannot put anything live by any route", async () => {
    const f = fixture(),
      token = await f.key("p1", DRAFTS),
      { client, call } = await connect(f, token);
    const names = (await client.listTools()).tools.map((tool) => tool.name);
    expect(names).toContain("create_draft");
    expect(names.filter((name) => /publish|schedule/.test(name))).toEqual([]);
    const draft = await call("create_draft", {
      title: "Private",
      body: "Text",
    });
    const rest = (method: string, path: string, body?: unknown) =>
      app.request(
        "/projects/p1/posts/" + draft.id + path,
        {
          method,
          headers: { "x-api-key": token, "content-type": "application/json" },
          ...(body ? { body: JSON.stringify(body) } : {}),
        },
        f.env,
        f.ctx,
      );
    for (const [method, path, body] of [
      ["POST", "/publish"],
      ["POST", "/unpublish"],
      ["POST", "/schedule", { scheduledAt: f.now + 9999 }],
      ["DELETE", ""],
    ] as const)
      expect((await rest(method, path, body)).status).toBe(403);
    // An approved, scheduled article cannot be swapped before it goes live.
    const full = await connect(
      f,
      await f.key("p1", [...DRAFTS, "posts:publish"]),
    );
    await full.call("schedule_article", {
      id: draft.id,
      revision: draft.revision,
      publishAt: new Date((f.now + 9999) * 1000).toISOString(),
    });
    expect(
      (
        await call("update_draft", {
          id: draft.id,
          revision: draft.revision,
          body: "Swapped",
        })
      ).error,
    ).toContain("scheduled");
  });

  test("keys stay inside their own blog and role, and stop working when revoked", async () => {
    const f = fixture(),
      token = await f.key("p1", DRAFTS),
      one = await connect(f, token),
      two = await connect(f, await f.key("p2", DRAFTS));
    const draft = await one.call("create_draft", { title: "One", body: "x" });
    expect((await two.call("list_articles")).total).toBe(0);
    expect((await two.call("get_article", { id: draft.id })).error).toBe(
      "Post not found",
    );
    expect(
      (await one.call("get_article", { id: "../../p2/posts" })).error,
    ).toBeTruthy();
    f.sql.run("UPDATE api_keys SET revoked_at=1 WHERE id=?", [token]);
    for (const headers of [
      {},
      { Authorization: "Bearer " + token },
      { Authorization: "Bearer wrong" },
    ])
      expect(
        (
          await app.request(
            "/mcp",
            { method: "POST", headers, body: "{}" },
            f.env,
            f.ctx,
          )
        ).status,
      ).toBe(401);
  });

  test("explains a missing tag instead of dropping it", async () => {
    const f = fixture(),
      { call } = await connect(f, await f.key("p1", DRAFTS));
    expect(
      (await call("create_draft", { title: "T", body: "x", tags: ["Nope"] }))
        .error,
    ).toContain("no tag called");
    expect((await call("list_articles")).total).toBe(0);
  });
});

describe("Markdown", () => {
  const source = `Plain with **bold**, *italic*, ~~gone~~, \`a*b\` and [a **link**](https://example.com/a_b).

## Heading

-  One
   -  Nested
      with detail
-  Two

1. First
2. Second

> Keep it simple.

\`\`\`js
const a = "*not emphasis*";
\`\`\`

![A card](https://example.com/a.png)

---

5 * 3 \\_ not\\_emphasis\\_ <b>`;
  test("survives a round trip through the editor's blocks", () => {
    const blocks = markdownToBlocks(source),
      again = blocksToMarkdown(blocks);
    expect(markdownToBlocks(again)).toEqual(blocks);
    expect(blocks.map((block) => block.type)).toEqual([
      "paragraph",
      "heading",
      "bulletListItem",
      "bulletListItem",
      "numberedListItem",
      "numberedListItem",
      "quote",
      "codeBlock",
      "image",
      "divider",
      "paragraph",
    ]);
  });
  test("text that only looks like Markdown stays text", () => {
    for (const text of [
      "# not a heading",
      "1. not a list",
      "- not a list",
      "Line\n- two\n2) three\n===",
      "a_b_c *d* [e](f) <i>g</i> `h` \\ |",
      "Tom & Jerry &amp; 5 < 6",
    ]) {
      const blocks = [
        { type: "paragraph", content: [{ type: "text", text, styles: {} }] },
      ];
      expect(markdownToBlocks(blocksToMarkdown(blocks))).toEqual(blocks);
    }
  });
  test("scripts and unsafe links never reach the page", async () => {
    const html = await renderBlockNote(
      JSON.stringify(
        markdownToBlocks(
          'Hi <img src=x onerror=alert(1)> [x](javascript:alert(1))\n\n<script>alert(1)</script>\n\n<div onclick="a()">Text</div>',
        ),
      ),
    );
    expect(html).not.toMatch(/<script|onerror|onclick|javascript:/i);
    expect(html).toContain("Text");
  });
});

test("existing keys that could write keep the ability to publish", async () => {
  const f = fixture();
  await f.key("p1", ["posts:read", "posts:write"]);
  await f.key("p2", ["posts:read"]);
  f.sql.run(
    await Bun.file(
      new URL("../migrations/0021_publish_scope.sql", import.meta.url),
    ).text(),
  );
  const scopes = f.sql
    .query("SELECT scopes FROM api_keys ORDER BY project_id")
    .all()
    .map((row: any) => JSON.parse(row.scopes));
  expect(scopes).toEqual([
    ["posts:read", "posts:write", "posts:publish"],
    ["posts:read"],
  ]);
});
