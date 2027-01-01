import type { ContentBlock } from "@blogstack/sdk";

/** Reads a WordPress export (WXR) in the browser. Nothing is uploaded here. */
export interface WpPost {
  id: string;
  title: string;
  slug: string;
  slugChanged: boolean;
  oldUrl: string;
  html: string;
  excerpt: string;
  seoTitle: string | null;
  seoDescription: string | null;
  cover: string | null;
  tags: { name: string; slug: string }[];
  date: number | null;
  /** Public on the old site, so it is safe to offer to publish it. */
  wasLive: boolean;
}
export interface WpExport {
  siteUrl: string;
  posts: WpPost[];
  pages: number;
  trashed: number;
}
type Inline =
  | { type: "text"; text: string; styles: Record<string, true> }
  | { type: "link"; href: string; content: Inline[] };
export interface Converted {
  blocks: ContentBlock[];
  images: string[];
  /** Plain descriptions of anything that did not carry over exactly. */
  notes: string[];
}

export function cleanSlug(value: string): string {
  let text = value;
  try {
    text = decodeURIComponent(value);
  } catch {
    /* already decoded */
  }
  return text
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 150)
    .replace(/-+$/, "");
}
const wpDate = (value: string): number | null => {
  const time = Date.parse(value.replace(" ", "T") + "Z");
  return !value || value.startsWith("0000") || !Number.isFinite(time)
    ? null
    : Math.floor(time / 1000);
};

export function readExport(xml: string): WpExport {
  // WordPress exports can contain control characters that XML forbids.
  const doc = new DOMParser().parseFromString(
    xml.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, ""),
    "text/xml",
  );
  const one = (parent: Element | Document, name: string) =>
    parent.getElementsByTagName(name)[0]?.textContent?.trim() ?? "";
  if (
    doc.getElementsByTagName("parsererror").length ||
    !doc.getElementsByTagName("wp:wxr_version").length
  )
    throw new Error(
      "This is not a WordPress export. In WordPress, use Tools → Export and choose the .xml file it downloads.",
    );
  const items = [...doc.getElementsByTagName("item")];
  const attachments = new Map(
    items
      .filter((item) => one(item, "wp:post_type") === "attachment")
      .map((item) => [
        one(item, "wp:post_id"),
        one(item, "wp:attachment_url") || one(item, "guid"),
      ]),
  );
  const used = new Set<string>();
  const posts: WpPost[] = [];
  let pages = 0,
    trashed = 0;
  for (const item of items) {
    const type = one(item, "wp:post_type"),
      status = one(item, "wp:status");
    if (type === "page") pages++;
    if (type !== "post") continue;
    if (["trash", "auto-draft", "inherit"].includes(status)) {
      trashed++;
      continue;
    }
    const meta = new Map(
      [...item.getElementsByTagName("wp:postmeta")].map((m) => [
        one(m, "wp:meta_key"),
        one(m, "wp:meta_value"),
      ]),
    );
    // Yoast templates such as %%title%% mean nothing outside WordPress.
    const seo = (key: string, max: number) => {
      const value = meta.get(key) ?? "";
      return value && !value.includes("%%") ? value.slice(0, max) : null;
    };
    const id = one(item, "wp:post_id"),
      title = one(item, "title") || "Untitled",
      original = one(item, "wp:post_name");
    const base = cleanSlug(original) || cleanSlug(title) || "post-" + id;
    let slug = base;
    for (let n = 2; used.has(slug); n++) slug = base + "-" + n;
    used.add(slug);
    const tags = new Map<string, string>();
    for (const category of item.getElementsByTagName("category")) {
      const name = category.textContent?.trim() ?? "",
        key = cleanSlug(category.getAttribute("nicename") || name);
      if (
        ["category", "post_tag"].includes(
          category.getAttribute("domain") ?? "",
        ) &&
        name &&
        key &&
        key !== "uncategorized"
      )
        tags.set(key, name.slice(0, 100));
    }
    posts.push({
      id,
      title: title.slice(0, 500),
      slug,
      slugChanged: !!original && slug !== original,
      oldUrl: one(item, "link"),
      html: one(item, "content:encoded"),
      excerpt: one(item, "excerpt:encoded")
        .replace(/<[^>]+>/g, "")
        .slice(0, 2000),
      seoTitle: seo("_yoast_wpseo_title", 200),
      seoDescription: seo("_yoast_wpseo_metadesc", 500),
      cover: attachments.get(meta.get("_thumbnail_id") ?? "") || null,
      tags: [...tags].slice(0, 50).map(([slug, name]) => ({ slug, name })),
      date:
        wpDate(one(item, "wp:post_date_gmt")) ??
        wpDate(one(item, "wp:post_date")),
      wasLive: status === "publish" && !one(item, "wp:post_password"),
    });
  }
  return {
    siteUrl: one(doc, "wp:base_blog_url") || one(doc, "link"),
    posts,
    pages,
    trashed,
  };
}

/** Old address without protocol, www or trailing slash. */
export function addressKey(value: string, base?: string): string {
  try {
    const url = new URL(value, base);
    return (
      url.hostname.replace(/^www\./, "") +
      url.pathname.replace(/\/+$/, "") +
      (url.searchParams.has("p") ? "?p=" + url.searchParams.get("p") : "")
    ).toLowerCase();
  } catch {
    return "";
  }
}

const BLOCK_TAGS = new Set(
  "address article aside audio blockquote dd details div dl dt fieldset figure footer form h1 h2 h3 h4 h5 h6 header hr iframe main nav ol p pre section table ul video".split(
    " ",
  ),
);
const STYLE_TAGS: Record<string, string> = {
  strong: "bold",
  b: "bold",
  em: "italic",
  i: "italic",
  u: "underline",
  s: "strikethrough",
  del: "strikethrough",
  strike: "strikethrough",
  code: "code",
};

export function convertHtml(
  html: string,
  options: { siteUrl?: string; links?: Map<string, string> } = {},
): Converted {
  const images = new Set<string>(),
    notes = new Set<string>();
  const absolute = (value: string | null) => {
    try {
      const url = new URL(value ?? "", options.siteUrl || undefined);
      return ["http:", "https:"].includes(url.protocol) ? url.href : "";
    } catch {
      return "";
    }
  };
  const gutenberg = html.includes("<!-- wp:");
  const source = html
    .replace(
      /\[caption[^\]]*\]\s*([\s\S]*?<img[^>]*>(?:\s*<\/a>)?)([\s\S]*?)\[\/caption\]/gi,
      "<figure>$1<figcaption>$2</figcaption></figure>",
    )
    .replace(/\[embed[^\]]*\]([\s\S]*?)\[\/embed\]/gi, "\n\n$1\n\n")
    .replace(
      /\[\/?(?:gallery|audio|video|playlist|contact-form-7|wpforms|gravityform)\b[^\]]*\]|\[\/?[a-z][\w-]*(?:\s+[\w-]+=(?:"[^"]*"|'[^']*'|[^\s\]]+))+\s*\/?\]/gi,
      (match) => {
        notes.add(
          "Removed a WordPress shortcode: " +
            (/[a-z][\w-]*/i.exec(match)?.[0] ?? "shortcode"),
        );
        return "";
      },
    );
  const body = new DOMParser().parseFromString(
    "<!doctype html><body>" + source + "</body>",
    "text/html",
  ).body;

  function convert(
    nodes: Iterable<Node>,
    classic: boolean,
    inherited: Record<string, true> = {},
  ): ContentBlock[] {
    const out: ContentBlock[] = [];
    let line: Inline[] = [];
    function push(text: string, styles: Record<string, true>, href: string) {
      if (!text) return;
      const node: Inline = { type: "text", text, styles };
      if (!href) {
        line.push(node);
        return;
      }
      const last = line.at(-1);
      if (last?.type === "link" && last.href === href) last.content.push(node);
      else line.push({ type: "link", href, content: [node] });
    }
    /** Trims the ends of a finished line and drops it when nothing is left. */
    function take(): Inline[] {
      const leaves = line.flatMap((n) => (n.type === "link" ? n.content : [n]));
      for (const leaf of leaves) {
        if (leaf.type !== "text") continue;
        leaf.text = leaf.text.replace(/^\s+/, "");
        if (leaf.text) break;
      }
      for (const leaf of leaves.reverse()) {
        if (leaf.type !== "text") continue;
        leaf.text = leaf.text.replace(/\s+$/, "");
        if (leaf.text) break;
      }
      const result = line
        .map((n) =>
          n.type === "link"
            ? {
                ...n,
                content: n.content.filter((c) => c.type !== "text" || c.text),
              }
            : n,
        )
        .filter((n) => (n.type === "link" ? n.content.length : n.text));
      line = [];
      return result;
    }
    function flush(type = "paragraph", props?: Record<string, unknown>) {
      let content = take();
      if (!content.length) return;
      const only = content[0]!;
      if (
        content.length === 1 &&
        only.type === "text" &&
        /^https?:\/\/\S+$/.test(only.text)
      )
        content = [{ type: "link", href: only.text, content: [only] }];
      out.push({ type, ...(props ? { props } : {}), content } as ContentBlock);
    }
    function image(element: Element, caption = "") {
      const url = absolute(
        element.getAttribute("src") || element.getAttribute("data-src"),
      );
      if (!url) return;
      images.add(url);
      const alt = element.getAttribute("alt")?.trim() ?? "";
      out.push({
        type: "image",
        props: { url, caption: alt || caption },
      } as ContentBlock);
      if (caption && alt && caption !== alt)
        out.push({
          type: "paragraph",
          content: [{ type: "text", text: caption, styles: { italic: true } }],
        } as ContentBlock);
    }
    function embed(element: Element) {
      const url = absolute(
        element.getAttribute("src") ||
          element.querySelector("source")?.getAttribute("src") ||
          null,
      );
      if (!url) return;
      notes.add("Replaced an embedded player with a link");
      out.push({
        type: "paragraph",
        content: [
          {
            type: "link",
            href: url,
            content: [{ type: "text", text: url, styles: {} }],
          },
        ],
      } as ContentBlock);
    }
    function visit(node: Node, styles: Record<string, true>, href: string) {
      if (node.nodeType === 3) {
        const raw = node.textContent ?? "";
        if (!classic) {
          push(raw.replace(/\s+/g, " "), styles, href);
          return;
        }
        // Classic posts store paragraphs as blank lines, without <p> tags.
        raw
          .replace(/\r\n?/g, "\n")
          .split(/\n[ \t]*\n\s*/)
          .forEach((part, index) => {
            if (index) flush();
            push(part.replace(/[ \t]+/g, " "), styles, href);
          });
        return;
      }
      if (node.nodeType !== 1) return;
      const element = node as Element,
        tag = element.tagName.toLowerCase();
      if (["script", "style", "noscript", "template"].includes(tag)) return;
      if (tag === "br") {
        push("\n", styles, href);
        return;
      }
      if (tag === "img") {
        flush();
        image(element);
        return;
      }
      if (!BLOCK_TAGS.has(tag)) {
        const style = STYLE_TAGS[tag];
        let target = href;
        if (tag === "a") {
          const raw = element.getAttribute("href")?.trim() ?? "";
          target = /^(#|mailto:|tel:)/i.test(raw)
            ? raw
            : (options.links?.get(addressKey(raw, options.siteUrl)) ??
              absolute(raw));
        }
        for (const child of element.childNodes)
          visit(child, style ? { ...styles, [style]: true } : styles, target);
        return;
      }
      flush();
      const nested = () => convert(element.childNodes, false, styles);
      if (/^h[1-6]$/.test(tag)) {
        for (const child of element.childNodes) visit(child, {}, "");
        // The article title is the only level-one heading on the page.
        flush("heading", { level: Math.min(3, Math.max(2, Number(tag[1]))) });
      } else if (tag === "hr") out.push({ type: "divider" } as ContentBlock);
      else if (tag === "pre") {
        const code = element.textContent?.replace(/^\n+|\s+$/g, "") ?? "";
        const classes =
          element.className +
          " " +
          (element.querySelector("code")?.className ?? "");
        if (code)
          out.push({
            type: "codeBlock",
            props: {
              language:
                /(?:language-|lang-|brush:\s*)([\w+#-]+)/.exec(classes)?.[1] ??
                "text",
            },
            content: [{ type: "text", text: code, styles: {} }],
          } as ContentBlock);
      } else if (tag === "blockquote") {
        for (const block of nested())
          out.push(
            block.type === "paragraph" ? { ...block, type: "quote" } : block,
          );
      } else if (tag === "ul" || tag === "ol") {
        const type = tag === "ul" ? "bulletListItem" : "numberedListItem";
        for (const item of element.children) {
          if (item.tagName.toLowerCase() !== "li") continue;
          const blocks = convert(item.childNodes, false, styles);
          const first =
            blocks[0]?.type === "paragraph" ? blocks.shift() : undefined;
          if (first || blocks.length)
            out.push({
              type,
              content: first?.content ?? [],
              ...(blocks.length ? { children: blocks } : {}),
            } as ContentBlock);
        }
      } else if (tag === "figure") {
        const caption =
          element.querySelector("figcaption")?.textContent?.trim() ?? "";
        const pictures = [...element.querySelectorAll("img")];
        if (pictures.length)
          pictures.forEach((picture, index) =>
            image(picture, index === pictures.length - 1 ? caption : ""),
          );
        else out.push(...nested());
      } else if (tag === "table") {
        notes.add("Turned a table into plain rows");
        for (const row of element.querySelectorAll("tr")) {
          const cells = [...row.children].map(
            (cell) => cell.textContent?.replace(/\s+/g, " ").trim() ?? "",
          );
          if (cells.some(Boolean))
            out.push({
              type: "paragraph",
              content: [
                {
                  type: "text",
                  text: cells.join(" | "),
                  styles: row.querySelector("td") ? {} : { bold: true },
                },
              ],
            } as ContentBlock);
        }
      } else if (["iframe", "video", "audio"].includes(tag)) embed(element);
      else if (tag === "form") notes.add("Removed a form");
      else if (tag === "p") {
        for (const child of element.childNodes) visit(child, styles, "");
        flush();
      } else
        out.push(
          ...convert(element.childNodes, classic && tag === "div", styles),
        );
    }
    for (const node of nodes) visit(node, inherited, "");
    flush();
    return out;
  }
  return {
    blocks: convert(body.childNodes, !gutenberg),
    images: [...images],
    notes: [...notes],
  };
}

/** Points copied images at their new address. */
export function replaceImages(
  blocks: ContentBlock[],
  copied: Map<string, string>,
): ContentBlock[] {
  return blocks.map((block) => {
    const url = block.props?.url;
    return {
      ...block,
      ...(block.type === "image" && typeof url === "string"
        ? { props: { ...block.props, url: copied.get(url) ?? url } }
        : {}),
      ...(block.children
        ? { children: replaceImages(block.children, copied) }
        : {}),
    };
  });
}

/** Permanent redirects for next.config, so old search results keep working. */
export function redirects(posts: WpPost[], blogUrl: string) {
  const target = new URL(blogUrl),
    path = target.pathname.replace(/\/+$/, "");
  return posts.flatMap((post) => {
    try {
      const old = new URL(post.oldUrl);
      const source = old.pathname.replace(/\/+$/, "");
      const destination = path + "/" + post.slug;
      // Plain ?p=123 addresses need a rule on the old server instead.
      if (!source || source === destination) return [];
      return [
        {
          source: source.replace(/[:()*?+{}\\]/g, "\\$&"),
          destination,
          permanent: true,
        },
      ];
    } catch {
      return [];
    }
  });
}
