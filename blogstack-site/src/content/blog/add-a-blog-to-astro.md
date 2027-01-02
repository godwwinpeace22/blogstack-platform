---
title: "How to add a blog to an Astro site your client can edit"
description: "Add an index, article pages, and a sitemap to an existing Astro site, with posts that go live without a rebuild."
pubDate: 2027-01-01
author: "BlogStax"
tags: ["guide"]
---

Astro’s content collections are excellent when you write the posts yourself. They’re less good when a client does, because each post is a file in your repository and a new build.

This guide adds a `/blog` that reads posts from BlogStax instead. Your client writes in an editor, and posts appear without a rebuild. You can add it with one command or copy the files yourself.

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

It adds the files below, never replaces one of yours, and tells you what’s left to do. You’ll still need the adapter from step 1.

Would you rather do it by hand, or see what it adds? Here’s every file.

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

## 3. Add a layout

Create `src/layouts/BlogLayout.astro`. Put your site’s header and footer where the comments are:

```astro
---
import "../styles/blog.css";

const { title, description, canonical, image, noIndex } = Astro.props;
---

<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width" />
    <title>{title}</title>
    {description && <meta name="description" content={description} />}
    {canonical && <link rel="canonical" href={canonical} />}
    {noIndex && <meta name="robots" content="noindex" />}
    <meta property="og:title" content={title} />
    {description && <meta property="og:description" content={description} />}
    {image && <meta property="og:image" content={image} />}
  </head>
  <body>
    <!-- Your site's header goes here -->
    <main class="blog">
      <slot />
    </main>
    <!-- Your site's footer goes here -->
  </body>
</html>
```

Create `src/styles/blog.css`:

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

## 4. Add the index

Create `src/pages/blog/index.astro`:

```astro
---
import BlogLayout from "../../layouts/BlogLayout.astro";
import { BLOG_URL, formatDate, listPosts } from "../../lib/blog.js";
export const prerender = false;

const posts = await listPosts();
Astro.response.headers.set("Cache-Control", "public, max-age=0, s-maxage=60");
---

<BlogLayout title="Blog" canonical={BLOG_URL}>
  <h1>Blog</h1>
  {posts.map((post) => (
    <article>
      <h2><a href={"/blog/" + post.slug}>{post.title}</a></h2>
      <p class="date">{formatDate(post.publishedAt)}</p>
      <p>{post.excerpt}</p>
    </article>
  ))}
</BlogLayout>
```

## 5. Add the article page

Create `src/pages/blog/[slug].astro`:

```astro
---
import BlogLayout from "../../layouts/BlogLayout.astro";
import { formatDate, getPost } from "../../lib/blog.js";
export const prerender = false;

const post = await getPost(Astro.params.slug);
if (!post) return new Response("Article not found", { status: 404 });
Astro.response.headers.set("Cache-Control", "public, max-age=0, s-maxage=60");
---

<BlogLayout
  title={post.seoTitle || post.title}
  description={post.seoDescription || post.excerpt}
  canonical={post.canonicalUrl}
  image={post.coverImage}
  noIndex={post.noIndex}
>
  <h1>{post.title}</h1>
  <p class="date">{post.author.name}, {formatDate(post.publishedAt)}</p>
  <div set:html={post.renderedHtml} />
</BlogLayout>
```

BlogStax cleans the article HTML before it’s published, so `set:html` is safe here.

## 6. Add the sitemap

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
