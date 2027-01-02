/**
 * SQL that publishes the articles in scripts/demo-posts on the demo blog.
 * posts.json is built from the Markdown files beside it:
 *   UPDATE_DEMO_POSTS=1 bun test blogstack-api/test/demo-posts.test.ts
 *
 * The last statement leaves a marker in the blog's settings. Once it is there,
 * a release never adds these articles again, so you can edit or delete them.
 */
import { readFileSync } from "node:fs";

const quote = (value) => "'" + String(value).replaceAll("'", "''") + "'";
const BLOG = "p.slug='blogstack'";
export const DEMO_POSTS_ADDED =
  "SELECT json_extract(p.settings,'$.demoPosts') AS added FROM projects p WHERE " +
  BLOG;

export function demoPostStatements(
  posts = JSON.parse(
    readFileSync(new URL("./demo-posts/posts.json", import.meta.url), "utf8"),
  ),
) {
  const statements = [];
  posts.forEach((post, index) => {
    const id = quote("demo-" + post.slug);
    const mine = "EXISTS(SELECT 1 FROM posts WHERE id=" + id + ")";
    const tagSlug = quote(post.tag.toLowerCase());
    const tag =
      "(SELECT t.id FROM tags t JOIN projects p ON p.id=t.project_id WHERE " +
      BLOG +
      " AND t.slug=" +
      tagSlug +
      ")";
    statements.push(
      "INSERT OR IGNORE INTO tags(id,project_id,name,slug) SELECT " +
        [quote("demo-tag-" + post.tag.toLowerCase()), "p.id"].join(",") +
        `,${quote(post.tag)},${tagSlug} FROM projects p WHERE ${BLOG}`,
      // A minute apart keeps the intended order. The newest one is the last.
      "INSERT INTO posts(id,project_id,title,slug,content,rendered_html,excerpt,cover_image,seo_title,seo_description,status,ever_published,published_revision,author_id,published_at,created_at,updated_at) SELECT " +
        [
          id,
          "p.id",
          ...[post.title, post.slug, post.content, post.html].map(quote),
          ...[post.excerpt, post.cover].map(quote),
          ...[post.searchTitle, post.searchDescription].map(quote),
          "'published',1,1,a.owner_id",
          "unixepoch()-" + (posts.length - index) * 60,
          "unixepoch(),unixepoch()",
        ].join(",") +
        ` FROM projects p JOIN accounts a ON a.id=p.account_id WHERE ${BLOG} AND NOT EXISTS(SELECT 1 FROM posts x JOIN post_drafts d ON d.post_id=x.id WHERE x.project_id=p.id AND (x.slug=${quote(post.slug)} OR d.slug=${quote(post.slug)}))`,
      "UPDATE post_drafts SET excerpt=" +
        quote(post.excerpt) +
        ",cover_image=" +
        quote(post.cover) +
        ",seo_title=" +
        quote(post.searchTitle) +
        ",seo_description=" +
        quote(post.searchDescription) +
        ",tag_ids=json_array(" +
        tag +
        ") WHERE post_id=" +
        id +
        " AND revision=1",
      `INSERT OR IGNORE INTO post_tags(post_id,tag_id) SELECT ${id},${tag} WHERE ${mine}`,
      `INSERT OR IGNORE INTO background_jobs(id,kind,payload) SELECT ${quote("index:demo-" + post.slug + ":1")},'index_post',${quote(JSON.stringify({ postId: "demo-" + post.slug }))} WHERE ${mine}`,
    );
  });
  statements.push(
    "UPDATE projects SET settings=json_set(settings,'$.demoPosts',1) WHERE slug='blogstack'",
  );
  return statements;
}
