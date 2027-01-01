import { expect, test } from "vitest";
import { BlockNoteEditor } from "@blocknote/core";
import { schema } from "../src/schema.js";
import { editorContent } from "../src/content.js";

test("API text, code, links and nested blocks reopen in the actual editor without losing content", () => {
  const blocks = [
    {
      id: "opening",
      type: "paragraph",
      content: [{ type: "text", text: "A private draft" }],
    },
    {
      id: "code",
      type: "codeBlock",
      props: { language: "typescript" },
      content: [{ type: "text", text: 'const publication = "reviewed";' }],
    },
    {
      id: "list",
      type: "bulletListItem",
      content: [{ type: "text", text: "Parent", styles: { bold: true } }],
      children: [
        {
          id: "child",
          type: "paragraph",
          content: [
            {
              type: "link",
              href: "https://example.com/blog/related",
              content: [{ type: "text", text: "Related article" }],
            },
          ],
        },
      ],
    },
  ];
  const source = JSON.stringify(blocks);
  const editor = BlockNoteEditor.create({
    schema,
    initialContent: editorContent(blocks) as any,
  });
  expect(editor.document[0]!.content).toEqual([
    { type: "text", text: "A private draft", styles: {} },
  ]);
  expect(editor.document[1]!.content).toEqual([
    { type: "text", text: 'const publication = "reviewed";', styles: {} },
  ]);
  expect(editor.document[2]!.content).toEqual([
    { type: "text", text: "Parent", styles: { bold: true } },
  ]);
  expect(editor.document[2]!.children[0]!.content).toEqual([
    {
      type: "link",
      href: "https://example.com/blog/related",
      content: [{ type: "text", text: "Related article", styles: {} }],
    },
  ]);
  expect(JSON.stringify(blocks)).toBe(source);
  editor._tiptapEditor.destroy();
});

test("quotes and dividers do not use the React wrapper that crashed articles while opening", () => {
  const editor = BlockNoteEditor.create({
    schema,
    initialContent: [
      { type: "quote", content: "Keep it simple." },
      { type: "divider" },
    ] as any,
  });
  expect(editor.document.map((block) => block.type).slice(0, 2)).toEqual([
    "quote",
    "divider",
  ]);
  const views = editor._tiptapEditor.extensionManager.extensions
    .filter((e) => ["quote", "divider"].includes(e.name))
    .map((e) => String(e.config.addNodeView));
  expect(views).toHaveLength(2);
  for (const view of views) expect(view).not.toContain("ReactNodeViewRenderer");
  editor._tiptapEditor.destroy();
});
