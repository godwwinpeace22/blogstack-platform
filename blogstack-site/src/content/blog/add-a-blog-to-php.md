---
title: "How to add a blog to a PHP website without WordPress"
description: "Two files add a blog to an existing PHP site. No database, no plugins, and nothing extra to update."
pubDate: 2027-01-01
author: "BlogStax"
tags: ["guide"]
---

Plenty of client sites are a few PHP files on ordinary shared hosting. Adding a blog usually means installing WordPress in a subfolder, with its own database, theme, plugins, and updates.

This guide uses two small files instead. Your client writes in BlogStax, and your server fetches the posts and prints them inside your own header and footer.

## Before you start

You need a BlogStax account, which is free during the founding beta and doesn’t need a card.

1. [Sign up](https://app.blogstax.dev/register) and create a blog. Note its **slug**.
2. In the blog’s settings, set the website blog URL to `https://example.com/blog`, using your own domain.
3. Publish one post, so you have something to look at.

Published posts are public, so the code below doesn’t need an API key.

You need PHP 8 with the cURL extension, which most hosts include. Tested with PHP 8.3 on Apache.

## 1. Send blog addresses to one file

Create `blog/.htaccess`:

```apache
DirectoryIndex index.php
FallbackResource /blog/index.php
```

On nginx, use this in your server block instead:

```nginx
location /blog/ {
  try_files $uri /blog/index.php$is_args$args;
}
```

## 2. Add the blog

Create `blog/index.php`, and put your blog’s slug and address at the top:

```php
<?php
const API = 'https://app.blogstax.dev/public/your-blog';
const BLOG_URL = 'https://example.com/blog';

/** Returns [status, body], and reuses a successful answer for a minute. */
function fetch_blog(string $path): array {
  $file = sys_get_temp_dir() . '/blogstax-' . md5(API . $path);
  if (is_file($file) && filemtime($file) > time() - 60)
    return [200, file_get_contents($file)];
  $request = curl_init(API . $path);
  curl_setopt_array($request, [CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 8]);
  $body = curl_exec($request);
  $status = $body === false ? 503 : curl_getinfo($request, CURLINFO_RESPONSE_CODE);
  if ($status === 200) file_put_contents($file, $body, LOCK_EX);
  // If BlogStax can't be reached, an older copy is better than an error.
  elseif ($status >= 500 && is_file($file)) return [200, file_get_contents($file)];
  return [$status, (string) $body];
}
function e(?string $text): string {
  return htmlspecialchars($text ?? '', ENT_QUOTES, 'UTF-8');
}

$path = parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH);
$slug = rawurldecode(trim(substr($path, strlen('/blog')), '/'));

if ($slug === 'sitemap.xml' || $slug === 'feed.xml') {
  [$status, $body] = fetch_blog('/' . $slug);
  http_response_code($status);
  header('Content-Type: application/xml; charset=utf-8');
  exit($status === 200 ? $body : '');
}

$isArticle = $slug !== '' && $slug !== 'index.php';
[$status, $body] = fetch_blog(
  $isArticle ? '/posts/' . rawurlencode($slug) : '/posts?limit=100'
);
http_response_code($status);
$data = $status === 200 ? json_decode($body, true) : null;
$post = $isArticle ? $data : null;
$title = $post ? ($post['seoTitle'] ?: $post['title']) : ($data ? 'Blog' : 'Page not available');
$description = $post ? ($post['seoDescription'] ?: $post['excerpt']) : '';
?>
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title><?= e($title) ?></title>
  <?php if ($post): ?>
  <meta name="description" content="<?= e($description) ?>">
  <link rel="canonical" href="<?= e($post['canonicalUrl']) ?>">
  <meta property="og:title" content="<?= e($post['title']) ?>">
  <?php if ($post['coverImage']): ?><meta property="og:image" content="<?= e($post['coverImage']) ?>"><?php endif ?>
  <?php if ($post['noIndex']): ?><meta name="robots" content="noindex"><?php endif ?>
  <?php elseif ($data): ?>
  <link rel="canonical" href="<?= e(BLOG_URL) ?>">
  <?php endif ?>
</head>
<body>
  <main>
  <?php if ($post): ?>
    <h1><?= e($post['title']) ?></h1>
    <p><?= e($post['author']['name']) ?>, <?= gmdate('j F Y', $post['publishedAt']) ?></p>
    <?= $post['renderedHtml'] ?>
  <?php elseif ($data): ?>
    <h1>Blog</h1>
    <?php foreach ($data['data'] as $item): ?>
    <article>
      <h2><a href="/blog/<?= e($item['slug']) ?>"><?= e($item['title']) ?></a></h2>
      <p><?= gmdate('j F Y', $item['publishedAt']) ?></p>
      <p><?= e($item['excerpt']) ?></p>
    </article>
    <?php endforeach ?>
  <?php else: ?>
    <h1>This page isn’t available.</h1>
    <p><a href="/blog/">Go to the blog</a></p>
  <?php endif ?>
  </main>
</body>
</html>
```

Replace the top and bottom of the page with your site’s own header and footer files. Keep the tags inside `<head>`.

BlogStax cleans the article HTML before it’s published, which is why `renderedHtml` is the only value printed without `e()`.

## 3. Check it

Open `/blog/` and then an article. If article addresses return a 404 from Apache itself, your host has turned off `.htaccess` files. Ask them to allow `FallbackResource`, or `AllowOverride All`, for your site.

Your sitemap is at `/blog/sitemap.xml` and your feed is at `/blog/feed.xml`. Add the sitemap to your robots file.

## How fresh are the posts?

Each answer is kept for a minute in the server’s temporary folder, so a busy page doesn’t call BlogStax on every visit. If BlogStax can’t be reached, readers see the last copy.

## Hand it over

Invite your client from **Members** in the dashboard. They can write, preview, schedule, and publish, and they only see their own blog.

If something in this guide doesn’t work on your site, email [hello@boldlaunchstudio.com](mailto:hello@boldlaunchstudio.com).
