process.env.BLOGSTAX_TEST = "1";
import assert from "node:assert/strict";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
const { plan, write, checkBlog } = await import("../dist/cli.mjs");
const { default: templates, frameworks } = await import(
  "../dist/templates.mjs"
);

function site(files = {}, next = "16.5.3") {
  const dir = mkdtempSync(join(tmpdir(), "blogstax-"));
  const all = {
    "package.json": JSON.stringify({ dependencies: { next } }),
    "app/layout.tsx": "",
    "tsconfig.json": "{}",
    ...files,
  };
  for (const [name, content] of Object.entries(all)) {
    if (content === null) continue;
    mkdirSync(join(dir, name, ".."), { recursive: true });
    writeFileSync(join(dir, name), content);
  }
  return dir;
}
const options = {
  project: "acme",
  site: "https://acme.example/ignored?x=1",
  api: "https://app.blogstax.dev",
  path: "blog",
};
const names = (job) => job.files.map((f) => f.path.split("/blog/")[1]).sort();

test("writes one self-contained folder with the real settings and no placeholders", () => {
  const dir = site(),
    job = plan(dir, options, templates);
  write(job.files);
  assert.ok(job.files.every((f) => f.path.startsWith(join(dir, "app/blog/"))));
  const config = readFileSync(
    join(dir, "app/blog/_blogstax/config.ts"),
    "utf8",
  );
  assert.match(
    config,
    /"acme"[\s\S]*"https:\/\/app\.blogstax\.dev"[\s\S]*"https:\/\/acme\.example"[\s\S]*"\/blog"/,
  );
  for (const file of job.files)
    assert.doesNotMatch(file.content, /__[A-Z]+__|hidden-silence/);
  assert.equal(job.blogUrl, "https://acme.example/blog");
  assert.throws(() => write(job.files), /EEXIST/);
});
test("chooses JavaScript, src folders and the site's package manager", () => {
  const dir = site({
    "tsconfig.json": null,
    "app/layout.tsx": null,
    "src/app/layout.js": "",
    "pnpm-lock.yaml": "",
  });
  const job = plan(dir, options, templates);
  assert.ok(names(job).includes("[slug]/page.jsx"));
  assert.ok(!names(job).some((n) => /\.tsx?$/.test(n)));
  assert.deepEqual(job.install[1][0], "add");
  assert.equal(job.install[0], "pnpm");
  for (const file of job.files)
    assert.doesNotMatch(file.content, /: Props|: ReactNode|import type/);
});
test("supports both Next.js caching modes", () => {
  const layout = (config) => {
    const job = plan(site({ "next.config.ts": config }), options, templates);
    assert.equal(names(job).filter((n) => n.startsWith("layout")).length, 1);
    return job.files.find((f) => f.path.endsWith("layout.tsx")).content;
  };
  assert.match(
    layout("export default {\n  cacheComponents: true,\n}"),
    /<Suspense>/,
  );
  assert.doesNotMatch(
    layout("export default {\n  // cacheComponents: true\n}"),
    /<Suspense>/,
  );
  // These settings break the build when Cache Components is on.
  for (const t of Object.values(templates))
    assert.doesNotMatch(t.ts, /export const (dynamic|revalidate)/);
});
test("stops before changing anything when the website is not ready", () => {
  for (const [dir, change, expected] of [
    [site({ "package.json": null }), {}, /package\.json or index\.php/],
    [site({ "package.json": "{}" }), {}, /doesn't look like/],
    [site({}, "^14.2.0"), {}, /Next\.js 15/],
    [site({ "app/layout.tsx": null }), {}, /App Router/],
    [
      site({ "app/layout.tsx": null, "app/(site)/layout.tsx": "" }),
      {},
      /--app-dir "app\/\(site\)"/,
    ],
    [site({ "app/blog/page.tsx": "mine" }), {}, /already exists/],
    [site({ "pages/blog.tsx": "mine" }), {}, /already exists/],
    [site(), { project: "My Blog" }, /slug/],
    [site(), { site: "http://acme.example" }, /https/],
    [site(), { site: "https://user:pw@acme.example" }, /https/],
    [site(), { path: "../outside" }, /--path/],
    [site(), { project: '"; process.exit()' }, /slug/],
  ])
    assert.throws(
      () => plan(dir, { ...options, ...change }, templates),
      expected,
    );
});
test("checks the blog first and copes with a blog service that is down", async () => {
  const job = plan(site(), options, templates);
  const reply = (status, body) => async () => Response.json(body, { status });
  await assert.rejects(checkBlog(job, reply(404, {})), /no blog called "acme"/);
  assert.equal(
    (
      await checkBlog(
        job,
        reply(200, { blogUrl: "https://acme.example/blog/" }),
      )
    ).matches,
    true,
  );
  assert.equal(
    (await checkBlog(job, reply(200, { blogUrl: null }))).matches,
    false,
  );
  assert.ok(
    (
      await checkBlog(job, async () => {
        throw new Error("offline");
      })
    ).warning,
  );
});
test("styles never leak into the rest of the website", () => {
  const css = templates["blogstax.css"].ts.replace(/\/\*[\s\S]*?\*\//g, "");
  const outside = css
    .split("\n")
    .filter(
      (line) =>
        /^\S.*[{,]$/.test(line) &&
        !/^(\.blogstax|@|[\d.]+%|from|to)/.test(line),
    );
  assert.deepEqual(outside, []);
  assert.doesNotMatch(css, /@import|@source|@apply|@theme|@tailwind/);
});

const other = (dependencies, files = {}) =>
  site({
    "app/layout.tsx": null,
    "tsconfig.json": null,
    "package.json": JSON.stringify({ dependencies }),
    ...files,
  });
const paths = (dir, job) =>
  job.files.map((f) => f.path.slice(dir.length + 1)).sort();
test("recognizes each framework, uses the real settings and never changes existing files", () => {
  for (const [dir, name, expected] of [
    [other({ astro: "^7.5.0" }), "Astro", "src/pages/blog/[slug].astro"],
    [
      other({ "@sveltejs/kit": "^3.7.0", svelte: "^5" }),
      "SvelteKit",
      "src/routes/blog/[slug]/+page.svelte",
    ],
    [other({ nuxt: "^4.7.0" }), "Nuxt", "app/pages/blog/[slug].vue"],
    [other({ nuxt: "^3.20.0" }), "Nuxt", "pages/blog/[slug].vue"],
    [
      other({ "react-router": "^8", "@react-router/dev": "^8" }),
      "React Router",
      "app/routes/blog-post.tsx",
    ],
    [
      other({}, { "package.json": null, "index.php": "<?php" }),
      "PHP",
      "blog/index.php",
    ],
    [
      other({}, { "package.json": null, "public_html/index.php": "<?php" }),
      "PHP",
      "public_html/blog/.htaccess",
    ],
  ]) {
    const job = plan(dir, options, templates, frameworks);
    assert.equal(job.framework, name);
    assert.equal(job.install, null);
    assert.ok(paths(dir, job).includes(expected), name + " " + expected);
    const all = job.files.map((f) => f.content).join("\n");
    assert.doesNotMatch(all, /your-blog|example\.com\/blog/);
    assert.match(all, /https:\/\/app\.blogstax\.dev\/public\/acme/);
    write(job.files);
    assert.throws(
      () => plan(dir, options, templates, frameworks),
      /already exists/,
    );
  }
});
test("another address changes the files, links and instructions together", () => {
  for (const dependencies of [
    { astro: "7" },
    { "@sveltejs/kit": "3" },
    { nuxt: "4" },
    { "@react-router/dev": "8" },
    {},
  ]) {
    const dir = other(dependencies, { "index.php": "<?php" });
    const job = plan(dir, { ...options, path: "news" }, templates, frameworks);
    const all =
      job.files.map((f) => f.content).join("\n") + job.steps.join("\n");
    assert.doesNotMatch(all, /["'\s]\/blog["'/](?!\/)/);
    assert.match(all, /\/?news/);
    assert.equal(job.blogUrl, "https://acme.example/news");
    if (job.framework !== "React Router")
      assert.ok(existsSync(dir) && /\/news$/.test(job.target));
  }
});
test("says what the website still needs, and only that", () => {
  const steps = (dependencies, files) =>
    plan(other(dependencies, files), options, templates, frameworks).steps.join(
      "\n",
    );
  assert.match(steps({ astro: "7" }), /astro add/);
  assert.doesNotMatch(
    steps({ astro: "7" }, { "astro.config.mjs": "{ adapter: node() }" }),
    /astro add/,
  );
  assert.match(
    steps({ "@sveltejs/kit": "3" }, { "vite.config.js": "adapter-static" }),
    /adapter/,
  );
  assert.equal(steps({ "@sveltejs/kit": "3" }), "");
  assert.match(
    steps({ nuxt: "4" }, { "app/app.vue": "<NuxtWelcome />" }),
    /NuxtPage/,
  );
  assert.equal(steps({ nuxt: "4" }, { "app/app.vue": "<NuxtPage/>" }), "");
  assert.match(
    steps({ "@react-router/dev": "8" }),
    /route\("blog\/:slug", "routes\/blog-post\.tsx"\)/,
  );
});
test("explains websites it cannot help with", () => {
  for (const [dir, expected, change = {}] of [
    [other({ astro: "^4.16.0" }), /Astro 5/],
    [other({ "@remix-run/react": "2" }), /React Router 7/],
    [other({ react: "18", vite: "6" }), /JSON API/],
    [other({}, { "index.php": "", "wp-config.php": "" }), /WordPress/],
    [
      other(
        {},
        {
          "index.php": "",
          "composer.json": '{"require":{"laravel/framework":"^12"}}',
        },
      ),
      /Laravel/,
    ],
    [other({ astro: "7" }), /one word/, { path: "company/news" }],
  ])
    assert.throws(
      () => plan(dir, { ...options, ...change }, templates, frameworks),
      expected,
    );
});
test("the website's guides show exactly the code that the command adds", () => {
  for (const [id, files] of Object.entries(frameworks)) {
    const guide = readFileSync(
      new URL(
        `../../blogstack-site/src/content/blog/add-a-blog-to-${id}.md`,
        import.meta.url,
      ),
      "utf8",
    );
    for (const [path, content] of Object.entries(files)) {
      // The feed differs from the sitemap by one word, which the guide explains.
      if (/feed\.xml/.test(path)) continue;
      assert.ok(guide.includes("\n" + content + "```"), id + ": " + path);
      assert.ok(guide.includes("`" + path + "`"), id + ": " + path);
    }
  }
});
