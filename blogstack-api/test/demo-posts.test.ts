import { expect, test } from "bun:test";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { app } from "../src/index.js";
import { markdownToBlocks } from "../src/lib/markdown.js";
import { renderBlockNote } from "../src/lib/render.js";
import {
  DEMO_POSTS_ADDED,
  demoPostStatements,
} from "../../scripts/demo-posts.mjs";
import { fixture } from "./support.js";

const folder = new URL("../../scripts/demo-posts/", import.meta.url);
// Oldest first. The last one is the featured article.
const ORDER = [
  "describe-your-pictures",
  "fix-an-old-post-first",
  "write-a-clear-title",
  "plan-a-month-of-posts",
  "what-to-write-about",
];
async function build(slug: string) {
  const text = readFileSync(new URL(slug + ".md", folder), "utf8");
  const [, head, body] = text.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/)!;
  const meta = Object.fromEntries(
    head!.split("\n").map((line) => {
      const at = line.indexOf(":");
      return [line.slice(0, at), line.slice(at + 1).trim()];
    }),
  );
  const content = JSON.stringify(
    markdownToBlocks(body!).map((block, index) => ({
      ...block,
      id: slug + "-" + index,
    })),
  );
  return {
    slug,
    title: meta.title,
    tag: meta.tag,
    excerpt: meta.excerpt,
    searchTitle: meta.searchTitle,
    searchDescription: meta.searchDescription,
    cover: `https://blogstax.dev/images/demo/${slug}.webp`,
    content,
    html: await renderBlockNote(content),
  };
}

test("the stored demo articles match their Markdown and have covers", async () => {
  const posts = await Promise.all(ORDER.map(build));
  const file = new URL("posts.json", folder);
  if (process.env.UPDATE_DEMO_POSTS)
    writeFileSync(file, JSON.stringify(posts, null, 1) + "\n");
  expect(JSON.parse(readFileSync(file, "utf8"))).toEqual(posts);
  for (const post of posts) {
    expect(post.searchDescription!.length).toBeLessThan(160);
    expect(
      existsSync(
        new URL(
          `../../blogstack-site/public/images/demo/${post.slug}.webp`,
          import.meta.url,
        ),
      ),
    ).toBe(true);
  }
});

test("a release publishes the demo articles once and leaves the rest alone", async () => {
  const f = fixture();
  f.sql.run(
    "UPDATE projects SET slug='blogstack',name='BlogStax' WHERE id='p1'",
  );
  const before = f.sql.query("SELECT COUNT(*) AS n FROM posts").get() as any;
  const added = () => (f.sql.query(DEMO_POSTS_ADDED).get() as any).added;
  expect(added()).toBeNull();
  // A release can stop halfway and run again.
  const statements = demoPostStatements();
  for (const sql of statements.slice(0, 7)) f.sql.run(sql);
  expect(added()).toBeNull();
  for (const sql of statements) f.sql.run(sql);
  expect(added()).toBe(1);
  const after = f.sql.query("SELECT COUNT(*) AS n FROM posts").get() as any;
  expect(after.n - before.n).toBe(ORDER.length);

  const get = async (path: string) =>
    (await (
      await app.request("/public/blogstack" + path, {}, f.env, f.ctx)
    ).json()) as any;
  const list = await get("/posts");
  const slugs = list.data
    .map((post: any) => post.slug)
    .filter((slug: string) => ORDER.includes(slug));
  expect(slugs).toEqual([...ORDER].reverse());
  const post = await get("/posts/write-a-clear-title");
  expect(post.tags.map((tag: any) => tag.name)).toEqual(["Writing"]);
  expect(post.renderedHtml).toContain("<h2>A quick test</h2>");

  // They stay editable: the draft matches what was published.
  const row = f.sql
    .query(
      "SELECT p.published_revision AS live,d.revision AS draft,d.content=p.content AS same,d.tag_ids FROM posts p JOIN post_drafts d ON d.post_id=p.id WHERE p.slug='write-a-clear-title'",
    )
    .get() as any;
  expect(row.live).toBe(row.draft);
  expect(row.same).toBe(1);
  expect(JSON.parse(row.tag_ids)).toHaveLength(1);
});
