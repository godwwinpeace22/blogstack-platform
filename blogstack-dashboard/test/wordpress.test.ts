import { describe, expect, test } from "bun:test";
import { JSDOM } from "jsdom";
import { documentText, parseDocument } from "@blogstack/core";
import { renderBlockNote } from "../../blogstack-api/src/lib/render.js";
import {
  addressKey,
  cleanSlug,
  convertHtml,
  readExport,
  redirects,
  replaceImages,
} from "../app/lib/wordpress.js";
(globalThis as any).DOMParser = new JSDOM("").window.DOMParser;

const item = (fields: string) => `<item>${fields}</item>`;
const post = (
  id: number,
  name: string,
  content: string,
  extra = "",
  status = "publish",
) =>
  item(`<title><![CDATA[Post ${id}]]></title><link>https://old.example/2024/05/${name}/</link>
<content:encoded><![CDATA[${content}]]></content:encoded><excerpt:encoded><![CDATA[]]></excerpt:encoded>
<wp:post_id>${id}</wp:post_id><wp:post_date_gmt>2024-05-06 07:08:09</wp:post_date_gmt>
<wp:post_name><![CDATA[${name}]]></wp:post_name><wp:status>${status}</wp:status><wp:post_type>post</wp:post_type>${extra}`);
const wxr = (items: string) =>
  `<?xml version="1.0" encoding="UTF-8"?><rss version="2.0" xmlns:excerpt="http://wordpress.org/export/1.2/excerpt/" xmlns:content="http://purl.org/rss/1.0/modules/content/" xmlns:wp="http://wordpress.org/export/1.2/"><channel><title>Old</title><link>https://old.example</link><wp:wxr_version>1.2</wp:wxr_version><wp:base_blog_url>https://old.example</wp:base_blog_url>${items}</channel></rss>`;
const meta = (key: string, value: string) =>
  `<wp:postmeta><wp:meta_key><![CDATA[${key}]]></wp:meta_key><wp:meta_value><![CDATA[${value}]]></wp:meta_value></wp:postmeta>`;
const site = { siteUrl: "https://old.example" };
/** Every conversion must be a document the API accepts and can render. */
async function html(
  source: string,
  options: Parameters<typeof convertHtml>[1] = site,
) {
  const converted = convertHtml(source, options);
  const json = JSON.stringify(converted.blocks);
  parseDocument(json);
  return {
    ...converted,
    html: await renderBlockNote(json),
    text: documentText(json),
  };
}

describe("reading an export", () => {
  test("keeps addresses, dates, tags, covers and search text; leaves out pages and trash", () => {
    const data = readExport(
      wxr(
        item(
          `<title>cover</title><wp:post_id>9</wp:post_id><wp:post_type>attachment</wp:post_type><wp:status>inherit</wp:status><wp:attachment_url>https://old.example/wp-content/uploads/c.jpg</wp:attachment_url>`,
        ) +
          post(
            1,
            "hello-world",
            "Hi\u0008",
            `<category domain="category" nicename="news"><![CDATA[News & more]]></category><category domain="category" nicename="uncategorized">Uncategorized</category><category domain="post_tag" nicename="tips">Tips</category><category domain="post_format" nicename="aside">Aside</category>` +
              meta("_thumbnail_id", "9") +
              meta("_yoast_wpseo_metadesc", "For search") +
              meta("_yoast_wpseo_title", "%%title%% | %%sitename%%"),
          ) +
          post(2, "gone", "x", "", "trash") +
          post(3, "secret", "x", "<wp:post_password>pw</wp:post_password>") +
          post(4, "idea", "x", "", "draft") +
          item(
            `<title>About</title><wp:post_type>page</wp:post_type><wp:status>publish</wp:status>`,
          ),
      ),
    );
    expect(data).toMatchObject({
      siteUrl: "https://old.example",
      pages: 1,
      trashed: 1,
    });
    expect(data.posts.map((p) => [p.slug, p.wasLive])).toEqual([
      ["hello-world", true],
      ["secret", false],
      ["idea", false],
    ]);
    expect(data.posts[0]).toMatchObject({
      cover: "https://old.example/wp-content/uploads/c.jpg",
      date: Date.UTC(2024, 4, 6, 7, 8, 9) / 1000,
      seoTitle: null,
      seoDescription: "For search",
      tags: [
        { name: "News & more", slug: "news" },
        { name: "Tips", slug: "tips" },
      ],
    });
  });
  test("gives non-Latin and repeated addresses a usable unique one", () => {
    const data = readExport(
      wxr(
        post(7, "%e6%97%a5%e6%9c%ac", "x") +
          post(8, "caf%c3%a9", "x") +
          post(9, "cafe", "x"),
      ),
    );
    expect(data.posts.map((p) => [p.slug, p.slugChanged])).toEqual([
      ["post-7", true],
      ["cafe", true],
      ["cafe-2", true],
    ]);
    expect(cleanSlug("a".repeat(400))).toHaveLength(150);
  });
  test("explains files that are not WordPress exports", () => {
    for (const bad of ["<rss></rss>", "not xml", "<html><p>x</html>"])
      expect(() => readExport(bad)).toThrow("Tools → Export");
  });
});

describe("converting articles", () => {
  test("block editor posts keep structure, formatting and nesting", async () => {
    const r = await html(`<!-- wp:paragraph -->
<p>Plain <strong>bold <em>both</em></strong> and <a href="https://x.example/a?b=1&amp;c=2">a <b>link</b></a>.</p>
<!-- /wp:paragraph -->
<!-- wp:heading --><h2 class="wp-block-heading">Section</h2><!-- /wp:heading -->
<!-- wp:list --><ul><li>One<ul><li>Inner</li></ul></li><li>Two</li></ul><!-- /wp:list -->
<!-- wp:list {"ordered":true} --><ol><li>First</li></ol><!-- /wp:list -->
<!-- wp:quote --><blockquote><p>Said</p><cite>Someone</cite></blockquote><!-- /wp:quote -->
<!-- wp:code --><pre class="wp-block-code"><code class="language-js">if (a &lt; b) {
  go();
}</code></pre><!-- /wp:code --><!-- wp:separator --><hr/><!-- /wp:separator -->`);
    expect(r.html).toContain(
      "<strong>bold </strong><em><strong>both</strong></em>",
    );
    expect(r.html).toContain(
      '<a href="https://x.example/a?b=1&amp;c=2">a <strong>link</strong></a>.',
    );
    expect(r.html).toContain("<h2>Section</h2>");
    expect(r.html).toContain(
      "<ul><li>One<ul><li>Inner</li></ul></li><li>Two</li></ul>",
    );
    expect(r.html).toMatch(/<ol><li[^>]*>First<\/li><\/ol>/);
    expect(r.html).toContain("<blockquote>Said</blockquote>");
    expect(r.text).toContain("if (a < b) {\n  go();\n}");
    expect(r.html).toContain("<hr");
    expect(r.notes).toEqual([]);
  });
  test("classic posts become paragraphs without losing single line breaks", async () => {
    const r = await html(
      `First line\nsecond line\r\n\r\nNext <strong>paragraph</strong>\n\n<h1>Old heading</h1>\nAfter`,
    );
    expect(r.html).toContain(
      "<p>First line<br />second line</p>".replace("<br />", "<br />"),
    );
    expect(r.html).toContain("<p>Next <strong>paragraph</strong></p>");
    expect(r.html).toContain("<h2>Old heading</h2>");
    expect(r.html).toContain("<p>After</p>");
  });
  test("images, captions, relative addresses and images inside links", async () => {
    const r = await html(
      `[caption id="a" width="3"]<a href="/big.jpg"><img src="/wp-content/a.jpg" alt="Alt text" /></a> A caption[/caption]\n\nText <img src="https://cdn.example/b.png"> more`,
    );
    expect(r.images).toEqual([
      "https://old.example/wp-content/a.jpg",
      "https://cdn.example/b.png",
    ]);
    expect(r.html).toContain('alt="Alt text"');
    expect(r.text).toContain("A caption");
    expect(r.blocks.map((b) => b.type)).toEqual([
      "image",
      "paragraph",
      "paragraph",
      "image",
      "paragraph",
    ]);
    const moved = replaceImages(
      r.blocks,
      new Map([[r.images[0]!, "https://cdn.blogstax.dev/new.jpg"]]),
    );
    expect(JSON.stringify(moved)).toContain("new.jpg");
    expect(JSON.stringify(moved)).toContain("cdn.example/b.png");
  });
  test("links between imported posts follow them to the new blog", async () => {
    const links = new Map([
      [
        addressKey("https://old.example/2024/05/hello-world/"),
        "https://client.example/blog/hello-world",
      ],
    ]);
    const r = await html(
      `<p><a href="http://www.old.example/2024/05/hello-world">one</a> <a href="/2024/05/hello-world/#part">two</a> <a href="/contact/">three</a> <a href="mailto:a@b.co">mail</a></p>`,
      { ...site, links },
    );
    expect(r.html.match(/client\.example\/blog\/hello-world/g)).toHaveLength(2);
    expect(r.html).toContain('href="https://old.example/contact/"');
    expect(r.html).toContain("mailto:a@b.co");
  });
  test("reports what cannot carry over and never keeps scripts", async () => {
    const r = await html(
      `<p>See [1] and [sic]</p>[gallery ids="1,2"][su_button url="https://x.example"]Go[/su_button]<script>alert(1)</script><p onclick="x()"><a href="javascript:alert(2)">bad</a></p><table><tr><th>A</th><th>B</th></tr><tr><td>1</td><td>2</td></tr></table><iframe src="https://www.youtube.com/embed/abc"></iframe>`,
    );
    expect(r.text).toContain("See [1] and [sic]");
    expect(r.text).toContain("A | B");
    expect(r.text).toContain("youtube.com/embed/abc");
    expect(r.html).not.toMatch(
      /alert|javascript|onclick|gallery|su_button url/,
    );
    expect(r.notes.join()).toMatch(/shortcode: gallery.*table.*player/s);
  });
});

test("redirects cover moved addresses and skip ones Next.js cannot match", () => {
  const data = readExport(
    wxr(post(1, "hello-world", "x") + post(2, "b(c)", "x")),
  );
  data.posts.push({ ...data.posts[0]!, oldUrl: "https://old.example/?p=5" });
  expect(redirects(data.posts, "https://client.example/blog")).toEqual([
    {
      source: "/2024/05/hello-world",
      destination: "/blog/hello-world",
      permanent: true,
    },
    {
      source: "/2024/05/b\\(c\\)",
      destination: "/blog/b-c",
      permanent: true,
    },
  ]);
});
