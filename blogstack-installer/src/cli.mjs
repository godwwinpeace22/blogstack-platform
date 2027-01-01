#!/usr/bin/env node
import { spawnSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  writeFileSync,
} from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { createInterface } from "node:readline/promises";
import { parseArgs } from "node:util";

const PACKAGES = ["@blogstack/sdk@0.2.0", "@blogstack/ui@0.2.0"];
const HELP = `Add a BlogStax blog to this Next.js website

  blogstax add --project your-blog --site https://example.com

  --project        Your blog's slug, from its BlogStax project settings
  --site           Your website's address
  --path           Where the blog lives (default: blog)
  --api            Your own API address, if you self-host
  --app-dir        Your app folder, if it isn't app or src/app
  --dry-run        List the files without writing anything
  --skip-install   Write the files but leave the packages to you
`;
class Stop extends Error {}
const say = (text = "") => console.log(text);

/** Reads the project and works out every file before anything is written. */
export function plan(cwd, options, templates) {
  const manifest = join(cwd, "package.json");
  if (!existsSync(manifest))
    throw new Stop("Run this in your website's folder, where package.json is.");
  const pkg = JSON.parse(readFileSync(manifest, "utf8"));
  const wanted = { ...pkg.devDependencies, ...pkg.dependencies }.next;
  if (!wanted)
    throw new Stop(
      "This folder isn't a Next.js website. For other frameworks, see https://docs.blogstax.dev/docs/sdk",
    );
  let version = wanted;
  try {
    version = JSON.parse(
      readFileSync(join(cwd, "node_modules/next/package.json"), "utf8"),
    ).version;
  } catch {
    /* not installed yet; use the requested range */
  }
  const major = Number(/\d+/.exec(version)?.[0]);
  if (major && major < 15)
    throw new Stop(`This needs Next.js 15 or newer. You have ${version}.`);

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
  const site = origin(options.site, "--site"),
    api = origin(options.api, "--api");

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
  const { default: templates } = await import("./templates.mjs");
  const cwd = process.cwd();
  const job = plan(
    cwd,
    {
      ...values,
      appDir: values["app-dir"],
      path: values.path.replace(/^\/+|\/+$/g, ""),
    },
    templates,
  );
  const blog = await checkBlog(job);
  say(`\nAdding ${job.files.length} files to ${relative(cwd, job.target)}`);
  for (const file of job.files) say("  " + relative(cwd, file.path));
  const command = job.install.flat().join(" ");
  if (values["dry-run"]) {
    say(`\nThen: ${command}\n\nDry run. Nothing was changed.`);
    return;
  }
  write(job.files);
  if (values["skip-install"]) say(`\nInstall the packages with: ${command}`);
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
  say("\nYour blog is ready. Start your site and open /" + job.path);
  const todo = [];
  if (blog.warning) todo.push(blog.warning);
  if (blog.warning || !blog.matches)
    todo.push(
      `In BlogStax, open your blog's settings and set the website blog URL to ${job.blogUrl}`,
    );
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
