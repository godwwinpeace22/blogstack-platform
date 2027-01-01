---
title: "How to add a blog to an Astro site your client can edit"
description: "Add an index, article pages, and a sitemap to an existing Astro site, with posts that go live without a rebuild."
pubDate: 2027-01-01
author: "BlogStax"
tags: ["guide"]
---

Astro’s content collections are excellent when you write the posts yourself. They’re less good when a client does, because each post is a file in your repository and a new build.

This guide adds a `/blog` that reads posts from BlogStax instead. Your client writes in an editor, and posts appear without a rebuild. It takes four small files.

## Before you start

You need a BlogStax account, which is free during the founding beta and doesn’t need a card.

1. [Sign up](https://app.blogstax.dev/register) and create a blog. Note its **slug**.
2. In the blog’s settings, set the website blog URL to `https://example.com/blog`, using your own domain.
3. Publish one post, so you have something to look at.

Published posts are public, so the code below doesn’t need an API key.

Tested with Astro 7.5.

## 1. Let Astro render pages on request

Blog pages load posts when someone visits, so Astro needs an adapter for your host. If you don’t have one yet, run one of these:

```sh
npx astro add vercel
npx astro add netlify
npx astro add cloudflare
npx astro add node
```

The rest of your site stays static. Only files with `prerender = false` run on request.

## 2. Fetch the posts

Create `src/lib/blog.js`, and put your blog’s slug and address at the top:

```js
const API = "https://app.blogstax.dev/public/your-blog";
export const BLOG_URL = "https://example.com/blog";

export async function load(path) {
  const response = await fetch(API + path);
  if (response.status === 404) return null;
  if (!response.ok) throw new Error("BlogStax returned " + response.status);
  return response;
}

export async function listPosts() {
  const response = await load("/posts?limit=100");
  return response ? (await response.json()).data : [];
}

export async function getPost(slug) {
  const response = await load("/posts/" + encodeURIComponent(slug));
  return response && response.json();
}

// Dates arrive as Unix seconds.
export const formatDate = (seconds) =>
  new Date(seconds * 1000).toLocaleDateString("en", {
    dateStyle: "long",
    timeZone: "UTC",
  });
```

## 3. Add the index

Create `src/pages/blog/index.astro`:

```astro
---
import { BLOG_URL, formatDate, listPosts } from "../../lib/blog.js";
export const prerender = false;

const posts = await listPosts();
Astro.response.headers.set("Cache-Control", "public, max-age=0, s-maxage=60");
---

<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width" />
    <title>Blog</title>
    <link rel="canonical" href={BLOG_URL} />
  </head>
  <body>
    <main>
      <h1>Blog</h1>
      {posts.map((post) => (
        <article>
          <h2><a href={"/blog/" + post.slug}>{post.title}</a></h2>
          <p>{formatDate(post.publishedAt)}</p>
          <p>{post.excerpt}</p>
        </article>
      ))}
    </main>
  </body>
</html>
```

Swap the outer HTML for your own layout component. Keep the title and canonical link.

## 4. Add the article page

Create `src/pages/blog/[slug].astro`:

```astro
---
import { formatDate, getPost } from "../../lib/blog.js";
export const prerender = false;

const post = await getPost(Astro.params.slug);
if (!post) return new Response("Article not found", { status: 404 });
Astro.response.headers.set("Cache-Control", "public, max-age=0, s-maxage=60");

const description = post.seoDescription || post.excerpt;
---

<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width" />
    <title>{post.seoTitle || post.title}</title>
    <meta name="description" content={description} />
    <link rel="canonical" href={post.canonicalUrl} />
    {post.noIndex && <meta name="robots" content="noindex" />}
    <meta property="og:title" content={post.title} />
    <meta property="og:description" content={description} />
    {post.coverImage && <meta property="og:image" content={post.coverImage} />}
  </head>
  <body>
    <main>
      <h1>{post.title}</h1>
      <p>{post.author.name}, {formatDate(post.publishedAt)}</p>
      <div set:html={post.renderedHtml} />
    </main>
  </body>
</html>
```

BlogStax cleans the article HTML before it’s published, so `set:html` is safe here.

## 5. Add the sitemap

Create `src/pages/blog/sitemap.xml.js`:

```js
import { load } from "../../lib/blog.js";
export const prerender = false;

export async function GET() {
  const response = await load("/sitemap.xml");
  return new Response(response ? await response.text() : null, {
    status: response ? 200 : 404,
    headers: { "Content-Type": "application/xml" },
  });
}
```

Add its address to your robots file. For RSS, copy the same file as `feed.xml.js` and load `/feed.xml`.

## How fresh are the posts?

The `s-maxage=60` header lets your host’s CDN reuse a page for a minute, if it supports that. A new post or an edit shows up after that minute.

## Hand it over

Invite your client from **Members** in the dashboard. They can write, preview, schedule, and publish, and they only see their own blog.

If something in this guide doesn’t work on your site, email [hello@boldlaunchstudio.com](mailto:hello@boldlaunchstudio.com).
