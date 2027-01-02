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

You need a BlogStax account. It’s free, and you don’t need a card.

1. [Sign up](https://app.blogstax.dev/register) and create a blog. Note its **slug**.
2. In the blog’s settings, set the website blog URL to `https://example.com/blog`, using your own domain.
3. Publish one post, so you have something to look at.

Published posts are public, so the code below doesn’t need an API key.

## The quick way

Run this in your website’s folder. Your dashboard has the same command with your details filled in.

```sh
npx --yes https://registry.blogstax.dev/downloads/blogstax-0.2.0.tgz add --project your-blog --site https://example.com
```

It adds the files below, never replaces one of yours, and tells you what’s left to do. You add the routes from step 2 yourself.

Would you rather do it by hand, or see what it adds? Here’s every file.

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

Add these lines to `app/routes.ts`, beside your existing routes:

```ts
import { type RouteConfig, index, route } from "@react-router/dev/routes";

export default [
  index("routes/home.tsx"),
  route("blog", "routes/blog.tsx"),
  route("blog/sitemap.xml", "routes/blog-sitemap.ts"),
  route("blog/feed.xml", "routes/blog-feed.ts"),
  route("blog/:slug", "routes/blog-post.tsx"),
] satisfies RouteConfig;
```

## 3. Add the index

Create `app/routes/blog.tsx`:

```tsx
import { Link } from "react-router";
import type { Route } from "./+types/blog";
import { listPosts } from "../blog.server";
import "../blog.css";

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
    <div className="blog">
      <h1>Blog</h1>
      {loaderData.map((post) => (
        <article key={post.slug}>
          <h2>
            <Link to={"/blog/" + post.slug}>{post.title}</Link>
          </h2>
          <p className="date">{date(post.publishedAt)}</p>
          <p>{post.excerpt}</p>
        </article>
      ))}
    </div>
  );
}
```

## 4. Add the article page

Create `app/routes/blog-post.tsx`:

```tsx
import type { Route } from "./+types/blog-post";
import { getPost } from "../blog.server";
import "../blog.css";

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
    <div className="blog">
      <h1>{post.title}</h1>
      <p className="date">{post.author.name}</p>
      <div dangerouslySetInnerHTML={{ __html: post.renderedHtml }} />
    </div>
  );
}
```

BlogStax cleans the article HTML before it’s published, so it’s safe to insert here.

Create `app/blog.css`:

```css
.blog {
  max-width: 44rem;
  margin: 0 auto;
  padding: 3rem 1.25rem;
  line-height: 1.7;
}
.blog h1,
.blog h2,
.blog h3 {
  line-height: 1.25;
  text-wrap: balance;
}
.blog h1 {
  margin: 0 0 1rem;
  font-size: 2.25em;
  font-weight: 700;
}
.blog h2,
.blog h3 {
  margin: 2.5rem 0 0.75rem;
  font-size: 1.5em;
  font-weight: 700;
}
.blog h3 {
  font-size: 1.2em;
}
.blog p,
.blog ul,
.blog ol,
.blog pre,
.blog figure,
.blog blockquote {
  margin: 0 0 1.25rem;
}
.blog ul,
.blog ol {
  padding-inline-start: 1.5rem;
  list-style: disc;
}
.blog ol {
  list-style: decimal;
}
.blog p a,
.blog li a {
  text-decoration: underline;
}
.blog .date {
  font-size: 0.9em;
  opacity: 0.7;
}
.blog img {
  max-width: 100%;
  height: auto;
}
.blog pre {
  overflow-x: auto;
  padding: 1rem;
  border-radius: 0.5rem;
}
.blog blockquote {
  padding-inline-start: 1rem;
  border-inline-start: 3px solid;
}
```

Change it as you like. Your site’s own fonts and colors still apply.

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

Create `app/routes/blog-feed.ts` for RSS:

```ts
import { load } from "../blog.server";

export async function loader() {
  const response = await load("/feed.xml");
  return new Response(await response.text(), {
    headers: { "Content-Type": "application/xml" },
  });
}
```

Add the sitemap’s address to your robots file.

## How fresh are the posts?

The `s-maxage=60` header lets a CDN in front of your app reuse a page for a minute. Without a CDN, every visit loads the latest version.

## Hand it over

Invite your client from **Members** in the dashboard. They can write, preview, schedule, and publish, and they only see their own blog.

If something in this guide doesn’t work on your site, email [hello@boldlaunchstudio.com](mailto:hello@boldlaunchstudio.com).
