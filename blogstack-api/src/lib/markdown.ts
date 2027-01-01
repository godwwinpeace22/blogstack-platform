import { marked, type Token, type Tokens } from "marked";
import { inlineText, type ContentBlock } from "@blogstack/core";

type Styles = Record<string, true>;
type Inline =
  | { type: "text"; text: string; styles: Styles }
  | { type: "link"; href: string; content: Inline[] };

const decode = (value: string) =>
  value
    .replace(/<[^>]+>/g, "")
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">")
    .replaceAll("&quot;", '"')
    .replaceAll("&#39;", "'")
    .replaceAll("&nbsp;", " ")
    .replaceAll("&amp;", "&");

/** Turns Markdown into the article blocks that the BlogStax editor uses. */
export function markdownToBlocks(markdown: string): ContentBlock[] {
  const out: ContentBlock[] = [];
  blocks(marked.lexer(markdown, { gfm: true }), out);
  return out;
}

function inline(
  tokens: Token[] | undefined,
  styles: Styles = {},
  images: ContentBlock[] = [],
): Inline[] {
  const nodes = (tokens ?? []).flatMap((token): Inline[] => {
    switch (token.type) {
      case "strong":
        return inline(token.tokens, { ...styles, bold: true }, images);
      case "em":
        return inline(token.tokens, { ...styles, italic: true }, images);
      case "del":
        return inline(token.tokens, { ...styles, strikethrough: true }, images);
      case "codespan":
        return [
          { type: "text", text: token.text, styles: { ...styles, code: true } },
        ];
      case "escape":
        return [{ type: "text", text: token.raw.slice(1), styles }];
      case "br":
        return [{ type: "text", text: "\n", styles }];
      case "link":
        return [
          {
            type: "link",
            href: token.href,
            content: inline(token.tokens, styles, images),
          },
        ];
      case "image":
        // Articles show images on their own line.
        images.push({
          type: "image",
          props: { url: token.href, caption: token.text || "" },
        });
        return [];
      case "html":
        return /^<br\s*\/?>$/i.test(token.raw.trim())
          ? [{ type: "text", text: "\n", styles }]
          : [];
      default: {
        if ("tokens" in token && token.tokens)
          return inline(token.tokens, styles, images);
        const text = decode(
          String("text" in token ? token.text : token.raw),
        ).replace(/\n/g, " ");
        return text ? [{ type: "text", text, styles }] : [];
      }
    }
  });
  // The parser splits text around every escaped character. Join it again.
  return nodes.reduce<Inline[]>((joined, node) => {
    const last = joined.at(-1);
    if (
      last?.type === "text" &&
      node.type === "text" &&
      JSON.stringify(last.styles) === JSON.stringify(node.styles)
    )
      joined[joined.length - 1] = { ...last, text: last.text + node.text };
    else joined.push(node);
    return joined;
  }, []);
}

function blocks(tokens: Token[], out: ContentBlock[]) {
  const push = (
    type: string,
    source: Token[] | undefined,
    props?: Record<string, unknown>,
  ) => {
    const images: ContentBlock[] = [],
      content = inline(source, {}, images);
    if (inlineText(content).trim())
      out.push({ type, ...(props ? { props } : {}), content });
    out.push(...images);
  };
  for (const token of tokens as Tokens.Generic[]) {
    if (token.type === "heading")
      // The article title is the page's only level-one heading.
      push("heading", token.tokens, {
        level: Math.min(3, Math.max(2, token.depth)),
      });
    else if (token.type === "paragraph" || token.type === "text")
      push(
        "paragraph",
        token.tokens ?? [{ type: "text", raw: token.raw, text: token.text }],
      );
    else if (token.type === "hr") out.push({ type: "divider" });
    else if (token.type === "code")
      out.push({
        type: "codeBlock",
        props: { language: (token.lang || "text").split(/\s/)[0] },
        content: [{ type: "text", text: token.text, styles: {} }],
      });
    else if (token.type === "blockquote") {
      const inner: ContentBlock[] = [];
      blocks(token.tokens ?? [], inner);
      out.push(
        ...inner.map((block) =>
          block.type === "paragraph" ? { ...block, type: "quote" } : block,
        ),
      );
    } else if (token.type === "list")
      for (const item of (token as Tokens.List).items) {
        const inner: ContentBlock[] = [];
        blocks(item.tokens, inner);
        const first =
          inner[0]?.type === "paragraph" ? inner.shift() : undefined;
        out.push({
          type: token.ordered ? "numberedListItem" : "bulletListItem",
          content: first?.content ?? [],
          ...(inner.length ? { children: inner } : {}),
        });
      }
    else if (token.type === "table") {
      // The editor has no tables, so each row becomes a line.
      const row = (cells: Tokens.TableCell[], styles: Styles) =>
        out.push({
          type: "paragraph",
          content: cells.flatMap((cell, index) => [
            ...(index ? [{ type: "text", text: " | ", styles: {} }] : []),
            ...inline(cell.tokens, styles),
          ]),
        });
      row((token as Tokens.Table).header, { bold: true });
      (token as Tokens.Table).rows.forEach((cells) => row(cells, {}));
    } else if (token.type === "html") {
      const text = decode(token.text).trim();
      if (text && !/^<(script|style)/i.test(token.text.trim()))
        out.push({
          type: "paragraph",
          content: [{ type: "text", text, styles: {} }],
        });
    }
  }
}

const escape = (text: string) => text.replace(/([\\`*_[\]<>~|&])/g, "\\$1");
function inlineMarkdown(value: unknown): string {
  if (typeof value === "string") return escape(value);
  if (!Array.isArray(value)) return "";
  return (value as Inline[])
    .map((node) => {
      if (node.type === "link")
        return `[${inlineMarkdown(node.content)}](${node.href})`;
      const styles = node.styles ?? {};
      if (styles.code) {
        const fence = node.text.includes("`") ? "``" : "`",
          pad = fence.length > 1 ? " " : "";
        return fence + pad + node.text + pad + fence;
      }
      // Emphasis marks must touch the words they wrap.
      const [, before, core, after] = /^(\s*)([\s\S]*?)(\s*)$/.exec(node.text)!;
      if (!core) return node.text.replace(/\n/g, "  \n");
      let text = escape(core).replace(/\n/g, "  \n");
      if (styles.strikethrough) text = `~~${text}~~`;
      if (styles.italic) text = `*${text}*`;
      if (styles.bold) text = `**${text}**`;
      return before + text + after;
    })
    .join("");
}

/** Stops a sentence such as "1. First" from becoming a list. */
const lineStart = (match: string) =>
  /^\d/.test(match) ? match + "\\" : "\\" + match;
/** Article blocks as Markdown, for reading and editing outside the editor. */
export function blocksToMarkdown(items: ContentBlock[], depth = 0): string {
  const pad = "   ".repeat(depth);
  let number = 0;
  const lines = items.map((block, index) => {
    const text = inlineMarkdown(block.content);
    number = block.type === "numberedListItem" ? number + 1 : 0;
    const list = /ListItem$/.test(block.type);
    const body = {
      heading:
        "#".repeat(Math.min(6, Math.max(1, Number(block.props?.level) || 2))) +
        " " +
        text,
      bulletListItem: "-  " + text,
      numberedListItem: number + ". " + text,
      quote: "> " + text.replace(/\n/g, "\n> "),
      divider: "---",
      image: `![${escape(String(block.props?.caption ?? ""))}](${String(block.props?.url ?? "")})`,
      codeBlock:
        "```" +
        String(block.props?.language ?? "") +
        "\n" +
        inlineText(block.content) +
        "\n```",
    }[block.type];
    const own = (
      body ?? text.replace(/^(#{1,6}\s|[-+=]|\d+(?=[.)]\s))/gm, lineStart)
    )
      .split("\n")
      .map((line) => (line ? pad + line : line))
      .join("\n");
    const children = block.children?.length
      ? (list ? "\n" : "\n\n") +
        blocksToMarkdown(block.children, list ? depth + 1 : depth)
      : "";
    const next = items[index + 1];
    return (
      own +
      children +
      (next ? (list && next.type === block.type ? "\n" : "\n\n") : "")
    );
  });
  return lines.join("");
}
