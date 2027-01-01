<script setup lang="ts">
import "~/assets/blog.css";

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
  <div class="blog">
    <h1>Blog</h1>
    <article v-for="post in posts" :key="post.slug">
      <h2>
        <NuxtLink :to="'/blog/' + post.slug">{{ post.title }}</NuxtLink>
      </h2>
      <p class="date">{{ formatBlogDate(post.publishedAt) }}</p>
      <p>{{ post.excerpt }}</p>
    </article>
  </div>
</template>
