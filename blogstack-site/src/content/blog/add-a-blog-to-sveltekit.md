---
title: "How to add a blog to a SvelteKit site"
description: "Server-rendered articles, metadata, and a sitemap in an existing SvelteKit site, with an editor for your client."
pubDate: 2027-01-01
author: "BlogStax"
tags: ["guide"]
---

SvelteKit gives you everything a blog needs except a place for your client to write. This guide adds a `/blog` whose posts come from BlogStax, rendered on the server inside your own layout.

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

It adds the files below, never replaces one of yours, and tells you what’s left to do. There’s nothing to install.

Would you rather do it by hand, or see what it adds? Here’s every file.

Tested with SvelteKit 3.7 and Svelte 5.

## 1. Fetch the posts

Create `src/routes/blog/posts.server.js`, and put your blog’s slug at the top:

```js
const API = "https://app.blogstax.dev/public/your-blog";

export async function load(path) {
  const response = await fetch(API + path);
  if (response.status === 404) return null;
  if (!response.ok) throw new Error("BlogStax returned " + response.status);
  return response;
}

export async function listPosts() {
  const response = await load("/posts?limit=100");
  const posts = response ? (await response.json()).data : [];
  // Send the browser only what the list shows.
  return posts.map(({ slug, title, excerpt, publishedAt }) => ({
    slug,
    title,
    excerpt,
    publishedAt,
  }));
}

export async function getPost(slug) {
  const response = await load("/posts/" + encodeURIComponent(slug));
  return response && response.json();
}
```

The `.server` in the file name keeps it out of the browser.

## 2. Add the index

Create `src/routes/blog/+page.server.js`:

```js
import { listPosts } from "./posts.server.js";

export const prerender = false;

export async function load({ setHeaders }) {
  setHeaders({ "cache-control": "public, max-age=0, s-maxage=60" });
  return { posts: await listPosts() };
}
```

Create `src/routes/blog/+page.svelte`:

```svelte
<script>
  import "./blog.css";

  let { data } = $props();
  // Dates arrive as Unix seconds.
  const date = (seconds) =>
    new Date(seconds * 1000).toLocaleDateString("en", {
      dateStyle: "long",
      timeZone: "UTC",
    });
</script>

<svelte:head>
  <title>Blog</title>
  <link rel="canonical" href="https://example.com/blog" />
</svelte:head>

<div class="blog">
  <h1>Blog</h1>
  {#each data.posts as post (post.slug)}
    <article>
      <h2><a href="/blog/{post.slug}">{post.title}</a></h2>
      <p class="date">{date(post.publishedAt)}</p>
      <p>{post.excerpt}</p>
    </article>
  {/each}
</div>
```

## 3. Add the article page

Create `src/routes/blog/[slug]/+page.server.js`:

```js
import { error } from "@sveltejs/kit";
import { getPost } from "../posts.server.js";

export const prerender = false;

export async function load({ params, setHeaders }) {
  const post = await getPost(params.slug);
  if (!post) error(404, "Article not found");
  setHeaders({ "cache-control": "public, max-age=0, s-maxage=60" });
  return { post };
}
```

Create `src/routes/blog/[slug]/+page.svelte`:

```svelte
<script>
  import "../blog.css";

  let { data } = $props();
  const post = $derived(data.post);
  const description = $derived(post.seoDescription || post.excerpt);
</script>

<svelte:head>
  <title>{post.seoTitle || post.title}</title>
  <meta name="description" content={description} />
  <link rel="canonical" href={post.canonicalUrl} />
  {#if post.noIndex}<meta name="robots" content="noindex" />{/if}
  <meta property="og:title" content={post.title} />
  <meta property="og:description" content={description} />
  {#if post.coverImage}<meta property="og:image" content={post.coverImage} />{/if}
</svelte:head>

<div class="blog">
  <h1>{post.title}</h1>
  <p class="date">{post.author.name}</p>
  {@html post.renderedHtml}
</div>
```

BlogStax cleans the article HTML before it’s published, so `{@html}` is safe here. 

Create `src/routes/blog/blog.css`:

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

## 4. Add the sitemap

Create `src/routes/blog/sitemap.xml/+server.js`:

```js
import { load } from "../posts.server.js";

export const prerender = false;

export async function GET() {
  const response = await load("/sitemap.xml");
  return new Response(response ? await response.text() : null, {
    status: response ? 200 : 404,
    headers: { "content-type": "application/xml" },
  });
}
```

Add its address to your robots file. For RSS, do the same in `blog/feed.xml` with `/feed.xml`.

## If you use the static adapter

These pages load posts on request, so they need the adapter for your host instead. The rest of your site can stay prerendered.

## Hand it over

Invite your client from **Members** in the dashboard. They can write, preview, schedule, and publish, and they only see their own blog.

If something in this guide doesn’t work on your site, email [hello@boldlaunchstudio.com](mailto:hello@boldlaunchstudio.com).
