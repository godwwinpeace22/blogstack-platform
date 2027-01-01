import { PLANS } from "@blogstack/core";

/**
 * Facts about other products come from their own public pages. Recheck every
 * source before changing CHECKED, because readers rely on that date.
 */
export const CHECKED = "January 1, 2027";
export interface Comparison {
  slug: string;
  name: string;
  title: string;
  description: string;
  intro: string;
  them: string[];
  us: string[];
  rows: [topic: string, blogstax: string, other: string][];
  price: string;
  sources: [label: string, url: string][];
}
const site = "$" + PLANS.solo.monthly,
  agency = "$" + PLANS.studio.monthly,
  blogs = PLANS.studio.maxProjects;
const ourPrice = `Free for now, then ${site} a month for one blog or ${agency} for ${blogs}`;
const ourPages =
  "As files in your project: one command for Next.js, Astro, SvelteKit, Nuxt, React Router, or PHP, and a JSON API for the rest";
const ourLicense = "MIT, in your own Cloudflare account";

export const COMPARISONS: Comparison[] = [
  {
    slug: "hyvor-blogs",
    name: "Hyvor Blogs",
    title: "BlogStax vs Hyvor Blogs for client websites",
    description:
      "Hyvor Blogs has more publishing features. BlogStax puts the blog pages in your own codebase. Prices, differences, and when to choose each.",
    intro:
      "Hyvor Blogs is a mature publishing platform with themes, live collaboration, and several languages. BlogStax is newer and does less. The main difference is where the blog’s design lives: in a Hyvor theme, or in the website you already built.",
    them: [
      "You publish in more than one language.",
      "Several people edit the same post at once, or review each other’s suggestions.",
      "You want comments and a newsletter from the same company.",
      "You’d rather pick a theme than keep blog pages in your code.",
    ],
    us: [
      "The blog should use the same components, fonts, and layout as the rest of the site.",
      "You want the page files in the client’s repository, where you can change anything.",
      "Your client needs a simple editor that shows only their own blog.",
      "You want an MIT license, including for the dashboard.",
    ],
    rows: [
      [
        "Pages on your site",
        ourPages,
        "Hyvor renders your theme and your server delivers it at /blog, or go headless with the Data API",
      ],
      ["Design", "Your own code and styles", "Official and custom themes"],
      ["Scheduled posts", "Yes", "Yes"],
      ["Live collaboration", "No", "Yes, with a suggestion mode"],
      ["Languages", "One per blog", "1 to 10 per blog, depending on plan"],
      [
        "Comments and newsletter",
        "Connect your own provider",
        "Included, with monthly limits",
      ],
      ["Self-hosting", ourLicense, "AGPLv3, with Docker"],
      [
        "Price",
        ourPrice,
        "€9 a month for one blog, €29 for 2, €79 for 5, €199 for 10",
      ],
    ],
    price:
      "Don’t choose BlogStax over Hyvor Blogs on price. Hyvor sells extra blogs for €5 a month each, so ten blogs on its Pro plan come to about €69 a month with three people per blog. Hyvor’s branding is removed from Pro upward.",
    sources: [
      ["Hyvor Blogs pricing", "https://hyvor.com/blogs/pricing"],
      ["Hyvor Blogs features", "https://hyvor.com/blogs"],
      ["Hyvor Blogs in a subdirectory", "https://hyvor.com/blogs/subdirectory"],
    ],
  },
  {
    slug: "dropinblog",
    name: "DropInBlog",
    title: "BlogStax vs DropInBlog for agencies",
    description:
      "DropInBlog works with more platforms. BlogStax has one price for up to ten client blogs and is open source. How to choose between them.",
    intro:
      "DropInBlog does a similar job: it adds a hosted blog to a website that already exists. It works with many more platforms. BlogStax focuses on custom-coded sites, puts the pages in your project, and charges one price for a group of clients.",
    them: [
      "Your clients are on Shopify, WordPress, or a site builder.",
      "You use Laravel or Express and want a ready-made package for it.",
      "You need version history, an audit log, or single sign-on.",
      "You want to resell a blog under your own brand through an established program.",
    ],
    us: [
      "You look after several client blogs and want one bill for all of them.",
      "You want the page files in your project, where you can edit them.",
      "You want to be able to host the whole platform yourself.",
      "You’re happy to use a newer product, and want to start free.",
    ],
    rows: [
      [
        "Pages on your site",
        ourPages,
        "Apps and embeds for more than 50 platforms, plus server-rendered packages for Next.js, Laravel, Astro, and others",
      ],
      [
        "People",
        "5 on Site, 50 on Agency",
        "1 on Solo, 5 on Team, 10 on Business",
      ],
      ["Posts", "1,000 per blog", "Unlimited"],
      [
        "Version history",
        "No",
        "15 minutes on Solo, up to 90 days on Business",
      ],
      [
        "Your own brand",
        "Workspace name and logo included. Shared sign-in pages say BlogStax",
        "White-label reseller option, with a $499 fee",
      ],
      ["Self-hosting", ourLicense, "Hosted service"],
      [
        "Price",
        ourPrice,
        "Solo is $49 a month billed yearly, or $99 monthly. Team is $159 or $199",
      ],
    ],
    price:
      "DropInBlog’s agency page offers resellers 20% off for 2 to 10 accounts. Its pricing page doesn’t say how many blogs each plan includes, so ask before you compare totals.",
    sources: [
      ["DropInBlog pricing", "https://dropinblog.com/pricing/"],
      ["DropInBlog for agencies", "https://dropinblog.com/agencies/"],
      [
        "DropInBlog developer docs",
        "https://docs.dropinblog.com/en/article/does-dropinblog-get-indexed-by-search-engines-wlvfo1/",
      ],
    ],
  },
  {
    slug: "ghost",
    name: "Ghost",
    title: "BlogStax vs Ghost for a blog inside an existing website",
    description:
      "Ghost is built for publications with members and newsletters. BlogStax adds a blog to a site you already have. What each costs at /blog.",
    intro:
      "Ghost is an excellent choice when the publication is the product. It has memberships, newsletters, and themes. If you only need a blog at /blog on a site that already exists, you’ll spend time and money getting Ghost to fit.",
    them: [
      "Readers will subscribe, pay, or get posts by email.",
      "The blog is a website of its own, on its own domain or subdomain.",
      "You want to choose from established themes.",
      "You’re comfortable running a Node.js server, or paying for Ghost(Pro).",
    ],
    us: [
      "The blog belongs at /blog on a site you already built.",
      "You don’t want to run a proxy or a second website.",
      "You manage blogs for several clients from one account.",
      "Your client only needs to write and publish.",
    ],
    rows: [
      [
        "Pages on your site",
        ourPages,
        "Its own website. At /blog, it needs a reverse proxy, or you build the pages with the Content API",
      ],
      [
        "Blog at /blog on the hosted plan",
        "Every plan",
        "A $50 a month add-on to the $199 Business plan, plus your own proxy",
      ],
      ["Paid memberships", "No", "Yes"],
      ["Newsletter", "Connect your own provider", "Built in"],
      [
        "People",
        "5 on Site, 50 on Agency",
        "1 on Starter, 3 on Publisher, 15 on Business",
      ],
      ["Self-hosting", ourLicense, "MIT, on your own server"],
      [
        "Price",
        ourPrice,
        "From $18 a month billed yearly for Starter, $29 for Publisher",
      ],
    ],
    price:
      "Self-hosted Ghost has no license fee. You pay for the server and look after updates, backups, and email. Used headless, any hosted plan gives you the Content API, and you build the blog pages yourself.",
    sources: [
      ["Ghost pricing", "https://ghost.org/pricing/"],
      [
        "Ghost in a subdirectory",
        "https://ghost.org/help/run-ghost-from-a-subdirectory/",
      ],
      ["Ghost license", "https://docs.ghost.org/license"],
    ],
  },
  {
    slug: "wordpress",
    name: "WordPress",
    title: "BlogStax vs WordPress for a client’s blog",
    description:
      "WordPress can do almost anything, and someone has to look after it. When a second install is worth it, and when a hosted editor is enough.",
    intro:
      "If a client’s whole website should run on WordPress, use WordPress. This page is about a different case: the website is already built in something else, and all it needs is a blog.",
    them: [
      "The client wants to edit every page, not only blog posts.",
      "You need a shop, bookings, or something else a plugin already does.",
      "The client knows WordPress and wants to keep using it.",
      "You need custom content types or a complex approval process.",
    ],
    us: [
      "The site is already finished, and only the blog is missing.",
      "You don’t want to look after PHP, a database, a theme, and plugins for a few posts a month.",
      "The blog should match the site without rebuilding its design as a theme.",
      "You want to move an existing WordPress blog into the new site.",
    ],
    rows: [
      [
        "Pages on your site",
        ourPages,
        "A second install with its own theme, or build the pages with its REST API",
      ],
      [
        "What you maintain",
        "The blog pages in your project",
        "WordPress, its theme, and its plugins, unless your host does it",
      ],
      ["Plugins", "No", "More than 60,000"],
      ["Scheduled posts", "Yes", "Yes"],
      [
        "Moving posts",
        "Imports a WordPress export. Exports JSON and images",
        "Exports a WordPress file",
      ],
      ["Self-hosting", ourLicense, "On any host with PHP and MySQL or MariaDB"],
      [
        "Price",
        ourPrice,
        "The software is free and you pay for hosting. WordPress.com is $4 to $45 a month, billed yearly",
      ],
    ],
    price:
      "On paper, WordPress is cheaper. The real cost is time: updates, backups, security, and a theme that matches the main site. If you already do that for a client, a blog on the same install may cost you nothing extra.",
    sources: [
      ["WordPress.com pricing", "https://wordpress.com/pricing/"],
      [
        "WordPress REST API",
        "https://developer.wordpress.org/rest-api/reference/",
      ],
      ["WordPress requirements", "https://wordpress.org/about/requirements/"],
    ],
  },
  {
    slug: "wisp",
    name: "Wisp",
    title: "BlogStax vs Wisp for Next.js blogs",
    description:
      "Two small blog services for developers. Wisp has a permanent free plan. BlogStax is open source and priced per agency. How they differ.",
    intro:
      "Wisp and BlogStax agree on the main idea: developers keep the website, and writers get a simple editor. They differ in how you pay, what gets added to your project, and whether you can run it yourself.",
    them: [
      "You want a permanent free plan and don’t mind a credit line under each post.",
      "You have one or two writers and many blogs.",
      "You’re starting a new site from a blog template.",
      "You want writers to place your own React components inside posts.",
    ],
    us: [
      "You invite many clients, and paying per person would add up.",
      "You want one command that adds finished pages to a site that isn’t only Next.js.",
      "You’re moving posts from WordPress and need redirects.",
      "You want the source code and the option to self-host.",
    ],
    rows: [
      [
        "Pages on your site",
        ourPages,
        "A Next.js starter kit, or build them with its JavaScript SDK",
      ],
      ["How you pay", "Per account, with clients included", "Per user"],
      [
        "Free plan",
        "Everything is free until paid plans open",
        "Yes, with a credit line on each post",
      ],
      ["React components in posts", "No", "Yes"],
      ["Source code", ourLicense, "We couldn’t find a self-hosted version"],
      ["Price", ourPrice, "$16 per user a month"],
    ],
    price:
      "For one or two people, Wisp costs less than BlogStax will when paid plans open. At seven or more paid users it costs more than our Agency plan, which includes 50 people.",
    sources: [
      ["Wisp pricing", "https://www.wisp.blog/pricing"],
      ["Wisp docs", "https://www.wisp.blog/docs"],
    ],
  },
  {
    slug: "sanity",
    name: "Sanity",
    title: "BlogStax vs Sanity when you only need a blog",
    description:
      "Sanity can model any content. BlogStax gives you a finished blog. How much you’d build yourself, and what each costs for client sites.",
    intro:
      "Sanity is a toolkit for structured content, and it’s very good at that. You define the content types, shape the editor, and build every page. BlogStax has already made those decisions, for blogs only.",
    them: [
      "You need more than a blog, such as products, locations, or landing pages.",
      "You want to design the editing screens yourself.",
      "The same content feeds a website, an app, and other places.",
      "Several people need to edit at the same time.",
    ],
    us: [
      "The client needs a blog, and the rest of the site is fine as it is.",
      "You don’t want to build an index, article pages, a feed, and a sitemap again.",
      "The client should be able to write without training.",
      "You want scheduling without paying per person.",
    ],
    rows: [
      ["Pages on your site", ourPages, "You build them"],
      ["Content types", "Blog posts and tags", "Anything you define"],
      [
        "Roles without paying",
        "All of them, until paid plans open",
        "Administrator and Viewer",
      ],
      ["Scheduled posts", "Yes", "Scheduled drafts on Growth and above"],
      [
        "Self-hosting",
        ourLicense,
        "The editor can be self-hosted. Content stays in Sanity’s cloud",
      ],
      ["Price", ourPrice, "Free plan, then $15 a month per person"],
    ],
    price:
      "Sanity’s free plan is generous: 20 people and 10,000 documents. For a single site, it may cost you nothing except the time to build the blog.",
    sources: [
      ["Sanity pricing", "https://www.sanity.io/pricing"],
      ["Sanity Studio", "https://www.sanity.io/content-studio"],
      [
        "Self-hosting Sanity",
        "https://www.sanity.io/glossary/self-hosting-software-and-content-infrastructure",
      ],
    ],
  },
];
