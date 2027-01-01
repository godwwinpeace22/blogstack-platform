<script setup lang="ts">
import "~/assets/blog.css";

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
  <div class="blog">
    <h1>{{ post.title }}</h1>
    <p class="date">{{ post.author.name }}, {{ formatBlogDate(post.publishedAt) }}</p>
    <div v-html="post.renderedHtml" />
  </div>
</template>
