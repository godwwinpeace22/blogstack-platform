---
title: "How to use AI for client posts without publishing something wrong"
description: "A simple routine: real material in, a private draft out, and a person who checks the facts."
pubDate: 2027-01-02
author: "BlogStax"
tags: ["ai"]
---

An AI tool can write 800 words about a dentist in half a minute. The trouble is that they could be about any dentist, and one of the facts may be wrong.

It’s much more useful when you give it something real to work from, and when it can’t publish by itself.

## Start with the client’s own words

Ask the client for a voice note, or write down how they answer this on a call:

- What did a customer ask you this week?
- What do people usually get wrong about it?
- What would you tell a friend?

Five minutes of that is worth more than any prompt. Paste it in and ask for a draft that uses only what’s there.

## Ask for what’s missing

Add one line to your request:

> If you need a fact that isn’t in my notes, leave a note in square brackets. Don’t fill it in.

You’ll get a draft with gaps such as `[price of a check-up?]`. That’s a good result. The client can fill a gap in seconds. A confident mistake is much harder to spot.

## Keep it as a draft

If you connect an AI tool to BlogStax, you choose what its key may do. With **Write drafts**, it can read the blog and save private drafts, and nothing it does changes what readers see. Use that one for client work.

In Claude Code, connecting a blog is one command:

```sh
claude mcp add --transport http blogstax https://app.blogstax.dev/mcp --header "Authorization: Bearer YOUR_KEY"
```

Create the key on your blog’s **API keys** page. Codex, Cursor, and other tools are covered in [the guide](https://docs.blogstax.dev/docs/mcp).

Then you can ask for things like:

- “Read the last three posts, then draft one from these notes in the same style.”
- “Find posts without a search description and suggest one for each.”
- “Shorten the introduction of the draft about gum disease.”

## Check four things before you publish

1. **Names, prices, and dates.** Compare each one with the notes.
2. **Claims about results.** “Painless”, “guaranteed”, and “the best” can get a client into trouble, especially in health, law, or finance.
3. **Quotes and sources.** Open every link. If you can’t find where a quote came from, remove it.
4. **The voice.** Read it aloud. If the client would never say it, change it.

Someone at the client’s business should read the post too. They know what’s true in a way that neither you nor the tool can.

## Where AI helps most

Finishing things, more than starting them. It’s good at tidying a rough draft, suggesting a clearer title, writing a search description, and turning one long article into two. Those jobs are easy to check, because the facts are already on the page.
