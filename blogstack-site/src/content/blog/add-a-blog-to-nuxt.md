---
title: "How to add a blog to a Nuxt site"
description: "Add server-rendered blog pages to an existing Nuxt site and give your client a separate place to write."
pubDate: 2027-01-01
author: "BlogStax"
tags: ["guide"]
---

Nuxt Content works well for docs and blogs written in Markdown. If the person writing is a client who has never opened a repository, they need an editor instead.

This guide adds a `/blog` to an existing Nuxt site. Posts come from BlogStax and render on the server, in your own Vue components.

## Before you start

You need a BlogStax account, which is free during the founding beta and doesn’t need a card.

1. [Sign up](https://app.blogstax.dev/register) and create a blog. Note its **slug**.
2. In the blog’s settings, set the website blog URL to `https://example.com/blog`, using your own domain.
3. Publish one post, so you have something to look at.

Published posts are public, so the code below doesn’t need an API key.

Tested with Nuxt 4.7. In a Nuxt 3 project, leave out the leading `app/` from the paths.

## 1. Set the address

Create `app/utils/blog.ts`. Nuxt imports it for you:

```ts
export const BLOG_API = "https://app.blogstax.dev/public/your-blog";
export const BLOG_URL = "https://example.com/blog";

// Dates arrive as Unix seconds.
export const formatBlogDate = (seconds: number) =>
  new Date(seconds * 1000).toLocaleDateString("en", {
    dateStyle: "long",
    timeZone: "UTC",
  });
```

## 2. Add the index

Create `app/pages/blog/index.vue`:

```vue
<script setup lang="ts">
const { data: posts, error } = await useFetch(BLOG_API + "/posts?limit=100", {
  key: "blog-posts",
  // Keep only what the list shows.
  transform: (page: any) =>
    page.data.map(({ slug, title, excerpt, publishedAt }: any) => ({
      slug,
      title,
      excerpt,
      publishedAt,
    })),
});
if (error.value)
  throw createError({ statusCode: 503, statusMessage: "Blog unavailable" });

useHead({
  title: "Blog",
  link: [{ rel: "canonical", href: BLOG_URL }],
});
</script>

<template>
  <main>
    <h1>Blog</h1>
    <article v-for="post in posts" :key="post.slug">
      <h2>
        <NuxtLink :to="'/blog/' + post.slug">{{ post.title }}</NuxtLink>
      </h2>
      <p>{{ formatBlogDate(post.publishedAt) }}</p>
      <p>{{ post.excerpt }}</p>
    </article>
  </main>
</template>
```

## 3. Add the article page

Create `app/pages/blog/[slug].vue`:

```vue
<script setup lang="ts">
const slug = String(useRoute().params.slug);
const { data: post, error } = await useFetch<any>(
  BLOG_API + "/posts/" + encodeURIComponent(slug),
  { key: "blog-" + slug },
);
if (error.value || !post.value)
  throw createError({
    statusCode: error.value?.statusCode === 404 ? 404 : 503,
    statusMessage: "Article unavailable",
    fatal: true,
  });

const description = post.value.seoDescription || post.value.excerpt;
useSeoMeta({
  title: post.value.seoTitle || post.value.title,
  description,
  ogTitle: post.value.title,
  ogDescription: description,
  ogImage: post.value.coverImage || undefined,
  robots: post.value.noIndex ? "noindex" : undefined,
});
useHead({ link: [{ rel: "canonical", href: post.value.canonicalUrl }] });
</script>

<template>
  <main>
    <h1>{{ post.title }}</h1>
    <p>{{ post.author.name }}, {{ formatBlogDate(post.publishedAt) }}</p>
    <div v-html="post.renderedHtml" />
  </main>
</template>
```

BlogStax cleans the article HTML before it’s published, so `v-html` is safe here. Scoped styles don’t reach that HTML, so style it with `:deep()` or your main stylesheet.

If your site had no `pages` folder before this, make sure `app/app.vue` contains `<NuxtPage />`.

## 4. Add the sitemap

Create `server/routes/blog/sitemap.xml.ts`:

```ts
export default defineEventHandler(async (event) => {
  setHeader(event, "content-type", "application/xml");
  return await $fetch<string>(
    "https://app.blogstax.dev/public/your-blog/sitemap.xml",
    { responseType: "text" },
  );
});
```

Add its address to your robots file. For RSS, do the same in `feed.xml.ts` with `/feed.xml`.

## If you deploy with nuxt generate

That command builds every page once, so new posts wait for your next deploy. Use `nuxt build` with your host’s preset if posts should appear by themselves.

## Hand it over

Invite your client from **Members** in the dashboard. They can write, preview, schedule, and publish, and they only see their own blog.

If something in this guide doesn’t work on your site, email [hello@boldlaunchstudio.com](mailto:hello@boldlaunchstudio.com).
