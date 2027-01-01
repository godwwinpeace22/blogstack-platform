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
