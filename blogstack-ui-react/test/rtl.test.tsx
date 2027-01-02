import * as React from "react";
import { readFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";
import { afterEach, expect, test, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { BlogIndex } from "../src/components/blog-index.js";
import { BlogPost } from "../src/components/blog-post.js";
import { DirectionProvider } from "../src/components/direction.js";
import { Tabs, TabsList, TabsTrigger } from "../src/components/tabs.js";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "../src/components/dropdown-menu.js";
import {
  defaultLabels,
  directionOf,
  labelsFor,
} from "../src/lib/blog-locale.js";
import { formatPostDate } from "../src/lib/blog-types.js";

afterEach(() => vi.unstubAllGlobals());
const post = {
  id: "one",
  slug: "marhaba",
  title: "مرحبًا بالعالم",
  publishedAt: 1790467200,
  readingMinutes: 4,
  renderedHtml: "<p>نص المقال</p><pre><code>npm run build</code></pre>",
  author: { name: "ليلى" },
};

test("direction follows the language, and a script wins over it", () => {
  for (const locale of [
    "ar",
    "ar-EG",
    "he_IL",
    "fa",
    "ur",
    "ku-Arab",
    "uz-Arab-AF",
  ])
    expect(directionOf(locale), locale).toBe("rtl");
  for (const locale of ["en", "fr-FR", "ku", "ar-Latn", "zh-Hans"])
    expect(directionOf(locale), locale).toBe("ltr");
});

test("an Arabic listing sets direction, language, text and dates", () => {
  const { container } = render(
    <BlogIndex
      projectSlug="j"
      title="المدونة"
      locale="ar"
      initialPosts={[post]}
      initialTags={[]}
      initialNextCursor="n"
      showAttribution={false}
    />,
  );
  const section = container.querySelector("section")!;
  expect(section.getAttribute("dir")).toBe("rtl");
  expect(section.getAttribute("lang")).toBe("ar");
  expect(
    screen.getByRole("button", { name: "المزيد من المقالات" }),
  ).toBeTruthy();
  expect(
    screen.getByRole("searchbox", { name: "البحث في المقالات" }),
  ).toBeTruthy();
  expect(screen.getByText("مدة القراءة: 4 د")).toBeTruthy();
  expect(container.textContent).not.toMatch(/[A-Za-z]/);
});

test("a Hebrew article is translated, and its code stays left-to-right", () => {
  const { container } = render(
    <BlogPost
      projectSlug="j"
      slug="marhaba"
      locale="he"
      initialPost={post}
      showAttribution={false}
    />,
  );
  expect(container.querySelector("section")!.getAttribute("dir")).toBe("rtl");
  expect(screen.getByRole("link", { name: "כל הפוסטים" })).toBeTruthy();
  expect(
    container.querySelector("[data-blogstack-article]")!.className,
  ).toContain("[&_pre]:[direction:ltr]");
});

test("existing blogs are unchanged, and dir or labels can be set alone", () => {
  const { container, rerender } = render(
    <BlogIndex
      projectSlug="j"
      initialPosts={[post]}
      initialTags={[]}
      showAttribution={false}
    />,
  );
  const section = container.querySelector("section")!;
  expect(section.hasAttribute("dir")).toBe(false);
  expect(section.hasAttribute("lang")).toBe(false);
  expect(screen.getByText("Latest stories")).toBeTruthy();
  rerender(
    <BlogIndex
      projectSlug="j"
      dir="rtl"
      labels={{ latest: "تازه‌ترین" }}
      initialPosts={[post]}
      initialTags={[]}
      showAttribution={false}
    />,
  );
  expect(section.getAttribute("dir")).toBe("rtl");
  expect(screen.getByText("تازه‌ترین")).toBeTruthy();
});

test("every translation is complete and keeps its placeholders", () => {
  for (const locale of ["ar", "he"]) {
    const labels = labelsFor(locale);
    for (const key of Object.keys(
      defaultLabels,
    ) as (keyof typeof defaultLabels)[])
      expect(labels[key], `${locale} ${key}`).toBeTruthy();
    expect(labels.resultsFor).toContain("{query}");
    expect(labels.minutesToRead).toContain("{count}");
  }
});

test("dates are localized, and an invalid locale falls back to English", () => {
  expect(formatPostDate(0)).toBe("Jan 1, 1970");
  expect(formatPostDate(0, "ar")).toBe("1 يناير 1970");
  expect(formatPostDate(0, "not a locale")).toBe("Jan 1, 1970");
});

test("arrow keys follow the reading direction", async () => {
  const user = userEvent.setup();
  render(
    <DirectionProvider dir="rtl">
      <Tabs defaultValue="one">
        <TabsList>
          <TabsTrigger value="one">أ</TabsTrigger>
          <TabsTrigger value="two">ب</TabsTrigger>
        </TabsList>
      </Tabs>
    </DirectionProvider>,
  );
  await user.tab();
  await user.keyboard("{ArrowLeft}");
  expect(
    screen.getByRole("tab", { name: "ب" }).getAttribute("aria-selected"),
  ).toBe("true");
});

test("menus open in the page's direction", async () => {
  const user = userEvent.setup();
  render(
    <DirectionProvider dir="rtl">
      <DropdownMenu>
        <DropdownMenuTrigger>القائمة</DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuItem>مشاركة</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </DirectionProvider>,
  );
  await user.click(screen.getByRole("button", { name: "القائمة" }));
  expect((await screen.findByRole("menu")).getAttribute("dir")).toBe("rtl");
});

test("components use start and end, not left and right", () => {
  const folder = resolve(__dirname, "../src/components");
  for (const file of readdirSync(folder)) {
    const source = readFileSync(resolve(folder, file), "utf8");
    const fixed = source.match(
      /(?<![\w-])(?:[\w-]+:)*-?(?:ml|mr|pl|pr)-[\w.[\]]+|(?<![\w\]&_-])(?:sm:|md:|lg:)?text-(?:left|right)\b/g,
    );
    expect(fixed ?? [], file).toEqual([]);
  }
});
