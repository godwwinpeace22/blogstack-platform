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
