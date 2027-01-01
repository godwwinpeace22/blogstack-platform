---
title: "How to add a blog to a React Router (Remix) app"
description: "Add server-rendered blog routes to a React Router app, with metadata, a sitemap, and an editor for your client."
pubDate: 2027-01-01
author: "BlogStax"
tags: ["guide"]
---

React Router’s framework mode, which grew out of Remix, has loaders that run on the server. That makes it a good home for a blog: articles arrive as finished HTML, and your client never touches the code.

This guide adds a `/blog` whose posts come from BlogStax.

## Before you start

You need a BlogStax account, which is free during the founding beta and doesn’t need a card.

1. [Sign up](https://app.blogstax.dev/register) and create a blog. Note its **slug**.
2. In the blog’s settings, set the website blog URL to `https://example.com/blog`, using your own domain.
3. Publish one post, so you have something to look at.

Published posts are public, so the code below doesn’t need an API key.

Tested with React Router 8 in framework mode, with server rendering on.

## 1. Fetch the posts

Create `app/blog.server.ts`, and put your blog’s slug at the top:

```ts
const API = "https://app.blogstax.dev/public/your-blog";

export type Post = {
  slug: string;
  title: string;
  excerpt: string;
  publishedAt: number;
  renderedHtml: string;
  coverImage: string | null;
  seoTitle: string | null;
  seoDescription: string | null;
  canonicalUrl: string | null;
  noIndex: boolean;
  author: { name: string | null };
};

export async function load(path: string) {
  const response = await fetch(API + path);
  if (response.status === 404)
    throw new Response("Article not found", { status: 404 });
  if (!response.ok) throw new Error("BlogStax returned " + response.status);
  return response;
}

export async function listPosts(): Promise<Post[]> {
  return (await (await load("/posts?limit=100")).json()).data;
}

export async function getPost(slug: string): Promise<Post> {
  return (await load("/posts/" + encodeURIComponent(slug))).json();
}
```

The `.server` in the file name keeps it out of the browser.

## 2. Add the routes

Add three lines to `app/routes.ts`, beside your existing routes:

```ts
import { type RouteConfig, index, route } from "@react-router/dev/routes";

export default [
  index("routes/home.tsx"),
  route("blog", "routes/blog.tsx"),
  route("blog/sitemap.xml", "routes/blog-sitemap.ts"),
  route("blog/:slug", "routes/blog-post.tsx"),
] satisfies RouteConfig;
```

## 3. Add the index

Create `app/routes/blog.tsx`:

```tsx
import { Link } from "react-router";
import type { Route } from "./+types/blog";
import { listPosts } from "../blog.server";

export async function loader() {
  const posts = await listPosts();
  // Send the browser only what the list shows.
  return posts.map(({ slug, title, excerpt, publishedAt }) => ({
    slug,
    title,
    excerpt,
    publishedAt,
  }));
}

export const headers = () => ({
  "Cache-Control": "public, max-age=0, s-maxage=60",
});

export const meta = () => [
  { title: "Blog" },
  { tagName: "link", rel: "canonical", href: "https://example.com/blog" },
];

// Dates arrive as Unix seconds.
const date = (seconds: number) =>
  new Date(seconds * 1000).toLocaleDateString("en", {
    dateStyle: "long",
    timeZone: "UTC",
  });

export default function Blog({ loaderData }: Route.ComponentProps) {
  return (
    <main>
      <h1>Blog</h1>
      {loaderData.map((post) => (
        <article key={post.slug}>
          <h2>
            <Link to={"/blog/" + post.slug}>{post.title}</Link>
          </h2>
          <p>{date(post.publishedAt)}</p>
          <p>{post.excerpt}</p>
        </article>
      ))}
    </main>
  );
}
```

## 4. Add the article page

Create `app/routes/blog-post.tsx`:

```tsx
import type { Route } from "./+types/blog-post";
import { getPost } from "../blog.server";

export const loader = ({ params }: Route.LoaderArgs) => getPost(params.slug);

export const headers = () => ({
  "Cache-Control": "public, max-age=0, s-maxage=60",
});

export function meta({ loaderData: post }: Route.MetaArgs) {
  if (!post) return [{ title: "Article not found" }];
  const description = post.seoDescription || post.excerpt;
  return [
    { title: post.seoTitle || post.title },
    { name: "description", content: description },
    { property: "og:title", content: post.title },
    { property: "og:description", content: description },
    ...(post.coverImage
      ? [{ property: "og:image", content: post.coverImage }]
      : []),
    ...(post.canonicalUrl
      ? [{ tagName: "link", rel: "canonical", href: post.canonicalUrl }]
      : []),
    ...(post.noIndex ? [{ name: "robots", content: "noindex" }] : []),
  ];
}

export default function BlogPost({ loaderData: post }: Route.ComponentProps) {
  return (
    <main>
      <h1>{post.title}</h1>
      <p>{post.author.name}</p>
      <div dangerouslySetInnerHTML={{ __html: post.renderedHtml }} />
    </main>
  );
}
```

BlogStax cleans the article HTML before it’s published, so it’s safe to insert here.

## 5. Add the sitemap

Create `app/routes/blog-sitemap.ts`:

```ts
import { load } from "../blog.server";

export async function loader() {
  const response = await load("/sitemap.xml");
  return new Response(await response.text(), {
    headers: { "Content-Type": "application/xml" },
  });
}
```

Add its address to your robots file. For RSS, add one more route that loads `/feed.xml`.

## How fresh are the posts?

The `s-maxage=60` header lets a CDN in front of your app reuse a page for a minute. Without a CDN, every visit loads the latest version.

## Hand it over

Invite your client from **Members** in the dashboard. They can write, preview, schedule, and publish, and they only see their own blog.

If something in this guide doesn’t work on your site, email [hello@boldlaunchstudio.com](mailto:hello@boldlaunchstudio.com).
