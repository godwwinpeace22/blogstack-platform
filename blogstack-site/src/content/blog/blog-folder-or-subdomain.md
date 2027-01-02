---
title: "Should the blog go at /blog or blog.example.com?"
description: "What Google says, what changes in practice, and how to choose for a client."
pubDate: 2027-01-02
author: "BlogStax"
tags: ["seo"]
---

Use `example.com/blog` if you can. It’s simpler to run, and the blog feels like part of the website. A subdomain is a fair choice when something makes the folder hard to set up.

## What Google says

Google’s [SEO starter guide](https://developers.google.com/search/docs/fundamentals/seo-starter-guide) treats this as a business decision. It doesn’t promise better rankings for either one, and it notes that folders can be easier to manage.

You’ll also find case studies that report more traffic after a move from a subdomain to a folder. They may be right about their own site. But a move usually comes with a new design, new links, and a tidy-up of old posts, so it’s hard to say which change did the work.

Don’t sell a client on a ranking boost. There are better reasons.

## Why a folder is easier to live with

- **One website.** The header, menu, and styles are the ones you already built.
- **One set of reports.** Search Console and your analytics tool show the blog and the rest of the site together.
- **Natural links.** An article can send readers to a service page without leaving the site.
- **Less to maintain.** There’s no extra DNS record, certificate, or robots file.

## When a subdomain makes sense

- The main site runs on a platform that won’t let you add pages under `/blog`.
- A different team owns the blog and releases it separately.
- The blog is really a different product, with its own audience.

In those cases, give the blog the same header and footer as the main site, and link between the two in both directions.

## If the blog is already on a subdomain

Leave it there unless you have another reason to change. Moving every address is real work, and search results can jump around while Google catches up. A good time to move is when you’re rebuilding the site anyway.

If you do move, redirect each old address to its new one. [This checklist](/blog/move-wordpress-blog-without-losing-traffic) covers the details.

## How BlogStax does it

The blog pages are files in your client’s own project, so they’re served from `/blog` like any other page. You can also use another path, such as `/news`, by adding `--path news` to the [install command](https://docs.blogstax.dev/docs/quickstart).
