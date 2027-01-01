# blogstax

Adds a [BlogStax](https://blogstax.dev) blog to an existing Next.js website.

```sh
npx blogstax add --project your-blog --site https://example.com
```

Everything goes into one folder, `app/blog`. The installer does not change your other files, apart from adding two packages to `package.json`. To remove the blog, delete that folder and uninstall `@blogstack/sdk` and `@blogstack/ui`.

You need Next.js 15 or newer with the App Router. TypeScript and JavaScript projects both work, with or without Tailwind CSS.

| Option | What it does |
|---|---|
| `--project` | Your blog's slug, from its project settings in BlogStax |
| `--site` | Your website's address, such as `https://example.com` |
| `--path` | Where the blog lives. The default is `blog` |
| `--api` | Your own API address, if you self-host |
| `--dry-run` | Lists the files without writing anything |
| `--skip-install` | Writes the files but leaves the packages to you |

The blog takes its font and text color from your site. Change the spacing, corners, and headings at the top of `app/blog/blogstax.css`.
