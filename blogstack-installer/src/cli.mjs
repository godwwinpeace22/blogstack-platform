#!/usr/bin/env node
import { spawnSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  writeFileSync,
} from "node:fs";
import { basename, dirname, join, relative, resolve } from "node:path";
import { createInterface } from "node:readline/promises";
import { parseArgs } from "node:util";

const PACKAGES = ["@blogstack/sdk@0.2.0", "@blogstack/ui@0.2.0"];
const HELP = `Add a BlogStax blog to this website

Works with Next.js, Astro, SvelteKit, Nuxt, React Router and PHP.

  blogstax add --project your-blog --site https://example.com

  --project        Your blog's slug, from its BlogStax project settings
  --site           Your website's address
  --path           Where the blog lives (default: blog)
  --api            Your own API address, if you self-host
  --app-dir        Next.js: your app folder. PHP: your public web folder
  --dry-run        List the files without writing anything
  --skip-install   Write the files but leave the packages to you
`;
class Stop extends Error {}
const say = (text = "") => console.log(text);

const text = (path) => (existsSync(path) ? readFileSync(path, "utf8") : "");
const json = (path) => {
  try {
    return JSON.parse(text(path));
  } catch {
    return {};
  }
};
const config = (cwd, name) =>
  ["ts", "mjs", "js", "mts", "cjs"]
    .map((ext) => text(join(cwd, `${name}.config.${ext}`)))
    .join("\n");
const ROUTES = (path) =>
  [
    "sitemap.xml|blog-sitemap.ts",
    "feed.xml|blog-feed.ts",
    ":slug|blog-post.tsx",
  ]
    .map((line) => line.split("|"))
    .reduce(
      (out, [url, file]) =>
        out + `\n       route("${path}/${url}", "routes/${file}"),`,
      `\n       route("${path}", "routes/blog.tsx"),`,
    );

/** Other frameworks get plain files that match the published guides. */
const FRAMEWORKS = {
  astro: {
    name: "Astro",
    dependency: "astro",
    min: 5,
    steps: (cwd) => [
      ...(/adapter\s*:/.test(config(cwd, "astro"))
        ? []
        : [
            "Let Astro load posts on request. Run the one for your host:\n       npx astro add vercel | netlify | cloudflare | node",
          ]),
      "Put your site's header and footer in src/layouts/BlogLayout.astro",
    ],
  },
  sveltekit: {
    name: "SvelteKit",
    dependency: "@sveltejs/kit",
    min: 2,
    steps: (cwd) =>
      /adapter-static/.test(config(cwd, "svelte") + config(cwd, "vite"))
        ? [
            "Replace adapter-static with the adapter for your host. Blog pages load posts on request",
          ]
        : [],
  },
  nuxt: {
    name: "Nuxt",
    dependency: "nuxt",
    min: 3,
    steps: (cwd) =>
      [join(cwd, "app/app.vue"), join(cwd, "app.vue")]
        .filter(existsSync)
        .some((file) => !/<NuxtPage|<nuxt-page/.test(text(file)))
        ? ["Add <NuxtPage /> to app.vue, so Nuxt shows your pages"]
        : [],
  },
  "react-router": {
    name: "React Router",
    dependency: "@react-router/dev",
    min: 7,
    steps: (cwd, path) => [
      `In app/routes.ts, import route from "@react-router/dev/routes" and add:${ROUTES(path)}`,
      ...(/ssr\s*:\s*false/.test(config(cwd, "react-router"))
        ? [
            "Set ssr to true in your React Router config, so articles are in the page's HTML",
          ]
        : []),
    ],
  },
  php: {
    name: "PHP",
    steps: (cwd, path) => [
      `Put your site's header and footer in ${path}/index.php`,
      `On nginx, send the addresses to that file. See https://blogstax.dev/blog/add-a-blog-to-php`,
    ],
  },
};
const GUIDES = "https://blogstax.dev/blog";

/** Checks the options that every framework shares. */
function settings(options) {
  const { project, path } = options;
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(project ?? ""))
    throw new Stop(
      "Use your blog's slug for --project, such as my-blog. It's in the blog's BlogStax settings.",
    );
  if (!/^[a-z0-9-]+(?:\/[a-z0-9-]+)*$/.test(path))
    throw new Stop(
      "Use lowercase letters, numbers and hyphens for --path, such as blog or company/news.",
    );
  const origin = (value, flag) => {
    try {
      const url = new URL(value);
      const local = ["localhost", "127.0.0.1"].includes(url.hostname);
      if (url.username || url.password) throw 0;
      if (url.protocol === "https:" || (url.protocol === "http:" && local))
        return url.origin;
    } catch {
      /* explained below */
    }
    throw new Stop(
      `Use a complete https:// address for ${flag}, such as https://example.com`,
    );
  };
  return {
    project,
    path,
    site: origin(options.site, "--site"),
    api: origin(options.api, "--api"),
  };
}
function installed(cwd, dependency, wanted, min, name) {
  const version =
    json(join(cwd, "node_modules", dependency, "package.json")).version ??
    wanted;
  const major = Number(/\d+/.exec(version)?.[0]);
  if (major && major < min)
    throw new Stop(`This needs ${name} ${min} or newer. You have ${version}.`);
  return major;
}

/** Reads the project and works out every file before anything is written. */
export function plan(cwd, options, templates, frameworks = {}) {
  const pkg = json(join(cwd, "package.json"));
  const needs = { ...pkg.devDependencies, ...pkg.dependencies };
  if (needs.next) return planNext(cwd, options, templates, needs.next);
  const id = Object.keys(FRAMEWORKS).find(
    (key) => needs[FRAMEWORKS[key].dependency],
  );
  if (id) return planFiles(cwd, options, id, frameworks[id], needs);
  if (needs["@remix-run/react"])
    throw new Stop(
      `This is an older Remix project. Upgrade it to React Router 7 or newer first, or follow ${GUIDES}/add-a-blog-to-react-router`,
    );
  const php = options.appDir
    ? resolve(cwd, options.appDir)
    : [cwd, join(cwd, "public_html")].find((d) =>
        existsSync(join(d, "index.php")),
      );
  if (existsSync(join(cwd, "wp-config.php")))
    throw new Stop(
      "This is a WordPress site, which already has a blog. To move its posts, see https://docs.blogstax.dev/docs/wordpress",
    );
  const composer = json(join(cwd, "composer.json")).require ?? {};
  if (composer["laravel/framework"] || composer["symfony/framework-bundle"])
    throw new Stop(
      `There isn't a ready-made version for Laravel or Symfony yet. The code in ${GUIDES}/add-a-blog-to-php is a good start for a route of your own.`,
    );
  if (php && existsSync(join(php, "index.php")))
    return planFiles(cwd, options, "php", frameworks.php, {}, php);
  throw new Stop(
    existsSync(join(cwd, "package.json"))
      ? "This doesn't look like a Next.js, Astro, SvelteKit, Nuxt, React Router or PHP website. For anything else, use the JSON API: https://docs.blogstax.dev/docs/sdk"
      : "Run this in your website's folder, where package.json or index.php is.",
  );
}

function planFiles(cwd, options, id, source, needs, root = cwd) {
  const framework = FRAMEWORKS[id],
    job = settings(options),
    { path } = job;
  if (path.includes("/"))
    throw new Stop(
      `With ${framework.name}, use one word for --path, such as news.`,
    );
  if (relative(cwd, root).startsWith(".."))
    throw new Stop("--app-dir must be inside this project.");
  const major = framework.dependency
    ? installed(
        cwd,
        framework.dependency,
        needs[framework.dependency],
        framework.min,
        framework.name,
      )
    : null;
  // Nuxt 3 keeps pages at the top of the project; Nuxt 4 uses app/.
  const flat =
    id === "nuxt" &&
    major === 3 &&
    !["app/app.vue", "app/pages"].some((d) => existsSync(join(cwd, d)));
  const blogUrl = job.site + "/" + path;
  const files = Object.entries(source).map(([name, content]) => ({
    path: join(
      root,
      (flat ? name.replace(/^app\//, "") : name)
        .replace(/((?:^|\/)(?:pages|routes)\/)blog\//, `$1${path}/`)
        .replace(/^blog\//, path + "/"),
    ),
    // The templates are the guides' own example, so only its example values
    // need to change.
    content: content
      .replaceAll(
        "https://app.blogstax.dev/public/your-blog",
        `${job.api}/public/${job.project}`,
      )
      .replaceAll("https://example.com/blog", blogUrl)
      .replace(/(["'\s])\/blog(?=[/"'])/g, `$1/${path}`),
  }));
  const pages = files.find((f) =>
    /^(index\.|\+page|blog\.tsx)/.test(basename(f.path)),
  ).path;
  const folder = dirname(pages);
  const clash = [
    ...files.map((f) => f.path),
    ...(id === "react-router"
      ? []
      : [
          folder,
          ...[".astro", ".vue", ".md", ".mdx", ".php"].map((e) => folder + e),
        ]),
  ].find(existsSync);
  if (clash)
    throw new Stop(
      `${relative(cwd, clash)} already exists, so nothing was changed. Move it, or choose another address with --path.`,
    );
  return {
    ...job,
    files,
    blogUrl,
    framework: framework.name,
    steps: framework.steps(cwd, path),
    target: folder,
    install: null,
  };
}

function planNext(cwd, options, templates, wanted) {
  installed(cwd, "next", wanted, 15, "Next.js");
  const { project, path, site, api } = settings(options);

  const appDir = options.appDir
    ? resolve(cwd, options.appDir)
    : ["app", "src/app"].map((d) => join(cwd, d)).find(existsSync);
  if (!appDir || !existsSync(appDir))
    throw new Stop(
      "No app folder found. The installer needs the Next.js App Router. If yours is somewhere else, add --app-dir.",
    );
  if (relative(cwd, appDir).startsWith(".."))
    throw new Stop("--app-dir must be inside this project.");
  if (
    !["layout.tsx", "layout.jsx", "layout.js", "layout.ts"].some((f) =>
      existsSync(join(appDir, f)),
    )
  ) {
    const groups = readdirSync(appDir).filter((name) => name.startsWith("("));
    throw new Stop(
      `${relative(cwd, appDir)} has no root layout.` +
        (groups.length
          ? ` Choose the folder that has one, such as --app-dir "${join(relative(cwd, appDir), groups[0])}".`
          : ""),
    );
  }
  const target = join(appDir, path);
  const pages = ["pages", "src/pages"].map((d) => join(cwd, d, path));
  const clash = [
    target,
    ...pages,
    ...pages.flatMap((p) => [".tsx", ".jsx", ".js", ".ts"].map((e) => p + e)),
  ].find(existsSync);
  if (clash)
    throw new Stop(
      `${relative(cwd, clash)} already exists, so nothing was changed. Move it, or choose another address with --path.`,
    );
  const typescript = existsSync(join(cwd, "tsconfig.json"));
  const values = {
    __PROJECT__: project,
    __API__: api,
    __SITE__: site,
    __PATH__: path,
  };
  // New Next.js projects turn this on, and it changes how request-time pages
  // must be written.
  const cacheComponents = ["ts", "mjs", "js", "cjs", "mts"]
    .map((ext) => join(cwd, "next.config." + ext))
    .filter(existsSync)
    .some((file) =>
      /^[^/\n]*\bcacheComponents\s*:\s*true/m.test(readFileSync(file, "utf8")),
    );
  const chosen = Object.entries(templates).flatMap(([name, t]) => {
    if (name === "layout.tsx" && cacheComponents) return [];
    if (name !== "layout.cache.tsx") return [[name, t]];
    return cacheComponents
      ? [["layout.tsx", { ...t, jsName: "layout.jsx" }]]
      : [];
  });
  const files = chosen.map(([name, t]) => ({
    path: join(target, typescript ? name : t.jsName),
    content: (typescript ? t.ts : t.js).replace(
      /__(?:PROJECT|API|SITE|PATH)__/g,
      (key) => values[key],
    ),
  }));
  const manager =
    [
      ["pnpm-lock.yaml", "pnpm"],
      ["yarn.lock", "yarn"],
      ["bun.lock", "bun"],
      ["bun.lockb", "bun"],
    ].find(([f]) => existsSync(join(cwd, f)))?.[1] ?? "npm";
  return {
    files,
    manager,
    project,
    site,
    api,
    path,
    target,
    typescript,
    framework: "Next.js",
    steps: [],
    blogUrl: site + "/" + path,
    install: [manager, [manager === "npm" ? "install" : "add", ...PACKAGES]],
  };
}

export function write(files) {
  for (const file of files) {
    mkdirSync(dirname(file.path), { recursive: true });
    // Never replace a file, even one created since the plan was made.
    writeFileSync(file.path, file.content, { flag: "wx" });
  }
}

/** Confirms the blog exists before changing the website. */
export async function checkBlog(job, request = fetch) {
  let response;
  try {
    response = await request(job.api + "/public/" + job.project, {
      signal: AbortSignal.timeout(15000),
    });
  } catch {
    return {
      warning: `Could not reach ${job.api}, so your blog's settings were not checked.`,
    };
  }
  if (response.status === 404)
    throw new Stop(
      `There is no blog called "${job.project}". Copy the slug from your blog's settings in ${job.api}`,
    );
  if (!response.ok)
    return { warning: "Your blog's settings could not be checked right now." };
  const info = await response.json();
  return {
    matches: (info.blogUrl ?? "").replace(/\/+$/, "") === job.blogUrl,
    current: info.blogUrl,
  };
}

async function main() {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      project: { type: "string" },
      site: { type: "string" },
      path: { type: "string", default: "blog" },
      api: { type: "string", default: "https://app.blogstax.dev" },
      "app-dir": { type: "string" },
      "dry-run": { type: "boolean", default: false },
      "skip-install": { type: "boolean", default: false },
      help: { type: "boolean", short: "h", default: false },
    },
  });
  if (
    values.help ||
    (positionals[0] && positionals[0] !== "add") ||
    positionals.length > 1
  ) {
    say(HELP);
    if (!values.help) process.exitCode = 1;
    return;
  }
  if ((!values.project || !values.site) && process.stdin.isTTY) {
    const prompt = createInterface({
      input: process.stdin,
      output: process.stdout,
    });
    values.project ||= (
      await prompt.question("Blog slug (from its BlogStax settings): ")
    ).trim();
    values.site ||= (
      await prompt.question("Website address (https://…): ")
    ).trim();
    prompt.close();
  }
  const { default: templates, frameworks } = await import("./templates.mjs");
  const cwd = process.cwd();
  const job = plan(
    cwd,
    {
      ...values,
      appDir: values["app-dir"],
      path: values.path.replace(/^\/+|\/+$/g, ""),
    },
    templates,
    frameworks,
  );
  const blog = await checkBlog(job);
  say(`\nFound ${job.framework}. Adding ${job.files.length} files:`);
  for (const file of job.files) say("  " + relative(cwd, file.path));
  const command = job.install?.flat().join(" ");
  if (values["dry-run"]) {
    if (command) say(`\nThen: ${command}`);
    say("\nDry run. Nothing was changed.");
    return;
  }
  write(job.files);
  if (!command) {
    /* These files use only what the website already has. */
  } else if (values["skip-install"])
    say(`\nInstall the packages with: ${command}`);
  else {
    say(`\n${command}`);
    const result = spawnSync(job.install[0], job.install[1], {
      cwd,
      stdio: "inherit",
      shell: process.platform === "win32",
    });
    if (result.status !== 0)
      throw new Stop(
        `The files were added, but the packages did not install. Fix the problem above, then run: ${command}`,
      );
  }
  say(
    job.steps.length
      ? "\nThe files are in place."
      : "\nYour blog is ready. Start your site and open /" + job.path,
  );
  const todo = [...job.steps];
  if (blog.warning) todo.push(blog.warning);
  if (blog.warning || !blog.matches)
    todo.push(
      `In BlogStax, open your blog's settings and set the website blog URL to ${job.blogUrl}`,
    );
  if (job.steps.length) todo.push(`Start your site and open /${job.path}`);
  todo.push(`Link to /${job.path} from your site's menu`);
  todo.push(`Add ${job.blogUrl}/sitemap.xml to your robots.txt or robots file`);
  say("\nStill to do:");
  todo.forEach((item, index) => say(`  ${index + 1}. ${item}`));
  say();
}
/* Tests import this file without running it. */
if (!process.env.BLOGSTAX_TEST)
  main().catch((error) => {
    console.error(
      "\n" +
        (error instanceof Stop || error?.code?.startsWith?.("ERR_PARSE_ARGS")
          ? error.message
          : error),
    );
    process.exitCode = 1;
  });
