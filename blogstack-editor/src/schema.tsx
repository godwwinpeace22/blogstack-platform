import {
  BlockNoteSchema,
  createBlockSpec,
  defaultBlockSpecs,
} from "@blocknote/core";

// Plain DOM blocks on purpose. BlockNote's React wrapper can redraw a block
// after the editor has removed it, which crashed articles while they opened.
const quote = createBlockSpec(
  { type: "quote", propSchema: {}, content: "inline" },
  {
    render: () => {
      const dom = document.createElement("blockquote");
      dom.style.borderLeft = "3px solid #bbb";
      dom.style.paddingLeft = "16px";
      const contentDOM = document.createElement("div");
      dom.append(contentDOM);
      return { dom, contentDOM };
    },
  },
);
const divider = createBlockSpec(
  { type: "divider", propSchema: {}, content: "none" },
  {
    render: () => {
      const dom = document.createElement("hr");
      dom.style.width = "100%";
      return { dom };
    },
  },
);
export const schema = BlockNoteSchema.create({
  blockSpecs: {
    paragraph: defaultBlockSpecs.paragraph,
    heading: defaultBlockSpecs.heading,
    bulletListItem: defaultBlockSpecs.bulletListItem,
    numberedListItem: defaultBlockSpecs.numberedListItem,
    codeBlock: defaultBlockSpecs.codeBlock,
    image: defaultBlockSpecs.image,
    quote,
    divider,
  },
});
