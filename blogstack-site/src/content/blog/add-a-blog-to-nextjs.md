---
title: "How to add a blog to an existing Next.js site"
description: "Three ways to do it, and a one-command setup that gives your client an editor."
pubDate: 2027-01-01
author: "BlogStax"
tags: ["guide"]
---

You have a finished Next.js site, and now it needs a blog at `/blog`. The code is the easy part. The question that matters is who will write the posts.

## Three ways to do it

**Markdown files in the repository.** Free, fast, and a good choice if developers write the posts. Every typo is a commit and a deploy, so it’s a poor fit for a client.

**A general-purpose CMS.** You get a flexible editor and design the content model yourself. You also build the index, article pages, metadata, sitemap, and feed.

**A blog service that renders in your app.** The pages live in your project, and the editor is hosted for you. BlogStax works this way, and the rest of this guide uses it.

## Before you start

You need a BlogStax account, which is free during the founding beta and doesn’t need a card.

1. [Sign up](https://app.blogstax.dev/register) and create a blog. Note its **slug**.
2. In the blog’s settings, set the website blog URL to `https://example.com/blog`, using your own domain.
3. Publish one post, so you have something to look at.

Published posts are public, so the code below doesn’t need an API key.

You also need Next.js 15 or newer with the App Router.

## Run one command

Copy the command from your blog’s page in the dashboard and run it in your website’s folder. It looks like this:

```sh
npx --yes https://registry.blogstax.dev/downloads/blogstax-0.1.0.tgz add --project your-blog --site https://example.com
```

Add `--dry-run` first if you’d like to see the file list without changing anything.

The command adds one folder, `app/blog`, and two packages. The folder holds an index with search and tags, the article pages, a sitemap, and an RSS feed. If `app/blog` already exists, the command stops and leaves your files alone.

## Check it

Start your site and open `/blog`. View the page source of an article and you’ll find the full text, the title and description, a canonical link, and structured data. Search engines don’t need to run any JavaScript to read it.

Publish another post and refresh. It appears within about a minute, without a deploy.

## Make it match

The blog already uses your site’s font and text color. Corners, link color, and the heading font are at the top of `app/blog/blogstax.css`, and those styles don’t affect the rest of your site.

Want a different layout? Pass `layout="grid"` or `layout="list"` in `app/blog/_blogstax/listing.tsx`.

## Two last steps

Link to `/blog` from your menu, and add `https://example.com/blog/sitemap.xml` to your robots file.

## If you use Cache Components

New Next.js projects turn on Cache Components, which changes how pages that load data must be written. The command detects this and installs a version that works. In that mode, a missing article shows your not-found page and tells search engines to skip it, but its response code is 200 instead of 404.

## Hand it over

Invite your client from **Members** in the dashboard. They can write, preview, schedule, and publish, and they only see their own blog.

If something in this guide doesn’t work on your site, email [hello@boldlaunchstudio.com](mailto:hello@boldlaunchstudio.com).
