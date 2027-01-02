---
title: "How to move a WordPress blog without losing its traffic"
description: "A checklist for developers who are rebuilding a client’s WordPress site in something else."
pubDate: 2027-01-02
author: "BlogStax"
tags: ["wordpress"]
---

The risky part of leaving WordPress isn’t the content. It’s the addresses. Every post that people have linked to, bookmarked, or found in search has a URL, and each one has to keep working.

## 1. List what you have

Before you change anything, save a copy of these:

- The WordPress sitemap, usually at `/wp-sitemap.xml` or `/sitemap_index.xml`
- The most visited pages from the last year, from Search Console or analytics
- A full export from **Tools → Export**, with **All content** selected

Sort the posts by traffic. If a blog has 200 posts and 15 bring in most of the visits, check those 15 by hand.

## 2. Keep the same addresses if you can

If posts live at `/blog/how-to-choose-a-boiler`, keep that exact path on the new site. No redirect is safer than an address that never changed.

Addresses with dates, such as `/2021/04/how-to-choose-a-boiler`, will usually need to change. That’s fine, as long as you do the next step.

## 3. Redirect each old address to its match

[Google’s guidance on moving pages](https://developers.google.com/search/docs/crawling-indexing/site-move-with-url-changes) is clear about how to do this:

- Use a permanent redirect on the server, such as a 301 or 308.
- Go straight to the final address, without passing through others.
- Keep the redirects for at least a year. Longer is better for your readers.
- Don’t send everything to the home page. It confuses people, and Google may treat those pages as missing.

If you’re dropping a post, redirect it only when another page really replaces it. Otherwise, let it return a 404.

## 4. Move the details people forget

- Original publish dates
- Search titles and descriptions, which often live in an SEO plugin
- Picture descriptions
- Links between posts, which still point to the old addresses
- The RSS feed, if anyone subscribes to it

Tables, forms, shortcodes, and embedded players rarely survive a move. Look for them in your top posts first.

## 5. Check before you switch

Open the 15 posts that matter and compare them with the old site. Then test the redirects:

```sh
curl -I https://example.com/2021/04/how-to-choose-a-boiler
```

You want a single `301` or `308` with the new address after `location:`.

## 6. Watch it for a few weeks

Submit the new sitemap in Search Console. Expect some movement in search results while Google revisits the pages. For a medium-sized site, that can take a few weeks. Look at the list of pages that weren’t found, and add any redirect you missed.

Keep the old site, or at least a full backup, until things settle.

## Doing this with BlogStax

Choose **Import from WordPress** in your blog and select the export file. Posts keep their text, pictures, tags, dates, and the last part of their address. Links between posts are updated, and you can download a redirects file for the addresses that change.

Tables become plain lines of text, and shortcodes and forms are removed. The results list shows which posts need a look. The [import guide](https://docs.blogstax.dev/docs/wordpress) has the details.
