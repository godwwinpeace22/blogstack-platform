process.env.BLOGSTAX_TEST = "1";
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
const { plan, write, checkBlog } = await import("../dist/cli.mjs");
const { default: templates } = await import("../dist/templates.mjs");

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
    [site({ "package.json": null }), {}, /package\.json/],
    [site({ "package.json": "{}" }), {}, /isn't a Next\.js/],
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
