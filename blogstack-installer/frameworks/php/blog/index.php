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
  <link rel="stylesheet" href="/blog/blog.css">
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
  <!-- Your site's header goes here -->
  <main class="blog">
  <?php if ($post): ?>
    <h1><?= e($post['title']) ?></h1>
    <p class="date"><?= e($post['author']['name']) ?>, <?= gmdate('j F Y', $post['publishedAt']) ?></p>
    <?= $post['renderedHtml'] ?>
  <?php elseif ($data): ?>
    <h1>Blog</h1>
    <?php foreach ($data['data'] as $item): ?>
    <article>
      <h2><a href="/blog/<?= e($item['slug']) ?>"><?= e($item['title']) ?></a></h2>
      <p class="date"><?= gmdate('j F Y', $item['publishedAt']) ?></p>
      <p><?= e($item['excerpt']) ?></p>
    </article>
    <?php endforeach ?>
  <?php else: ?>
    <h1>This page isn’t available.</h1>
    <p><a href="/blog/">Go to the blog</a></p>
  <?php endif ?>
  </main>
  <!-- Your site's footer goes here -->
</body>
</html>
