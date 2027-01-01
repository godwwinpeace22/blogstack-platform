---
title: "How to add a blog to a SvelteKit site"
description: "Server-rendered articles, metadata, and a sitemap in an existing SvelteKit site, with an editor for your client."
pubDate: 2027-01-01
author: "BlogStax"
tags: ["guide"]
---

SvelteKit gives you everything a blog needs except a place for your client to write. This guide adds a `/blog` whose posts come from BlogStax, rendered on the server in your own components.

## Before you start

You need a BlogStax account, which is free during the founding beta and doesn’t need a card.

1. [Sign up](https://app.blogstax.dev/register) and create a blog. Note its **slug**.
2. In the blog’s settings, set the website blog URL to `https://example.com/blog`, using your own domain.
3. Publish one post, so you have something to look at.

Published posts are public, so the code below doesn’t need an API key.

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

export async function load({ setHeaders }) {
  setHeaders({ "cache-control": "public, max-age=0, s-maxage=60" });
  return { posts: await listPosts() };
}
```

Create `src/routes/blog/+page.svelte`:

```svelte
<script>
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

<h1>Blog</h1>
{#each data.posts as post (post.slug)}
  <article>
    <h2><a href="/blog/{post.slug}">{post.title}</a></h2>
    <p>{date(post.publishedAt)}</p>
    <p>{post.excerpt}</p>
  </article>
{/each}
```

## 3. Add the article page

Create `src/routes/blog/[slug]/+page.server.js`:

```js
import { error } from "@sveltejs/kit";
import { getPost } from "../posts.server.js";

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

<h1>{post.title}</h1>
<p>{post.author.name}</p>
{@html post.renderedHtml}
```

BlogStax cleans the article HTML before it’s published, so `{@html}` is safe here. Svelte’s scoped styles don’t reach that HTML, so style it with `:global()` or your main stylesheet.

## 4. Add the sitemap

Create `src/routes/blog/sitemap.xml/+server.js`:

```js
import { load } from "../posts.server.js";

export async function GET() {
  const response = await load("/sitemap.xml");
  return new Response(response ? await response.text() : null, {
    status: response ? 200 : 404,
    headers: { "content-type": "application/xml" },
  });
}
```

Add its address to your robots file. For RSS, do the same in `blog/feed.xml` with `/feed.xml`.

## If your site is fully prerendered

These pages load posts on request. If your root layout sets `prerender = true`, add `export const prerender = false;` to the two `+page.server.js` files and `+server.js`, and use the adapter for your host instead of the static one.

## Hand it over

Invite your client from **Members** in the dashboard. They can write, preview, schedule, and publish, and they only see their own blog.

If something in this guide doesn’t work on your site, email [hello@boldlaunchstudio.com](mailto:hello@boldlaunchstudio.com).
