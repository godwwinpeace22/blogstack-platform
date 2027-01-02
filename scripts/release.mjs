/**
 * One command for the managed BlogStax release:
 *   node scripts/release.mjs            deploy everything
 *   node scripts/release.mjs --dry-run  print the steps and run only local checks
 *   node scripts/release.mjs --skip-demo
 *
 * It stops at the first failure. Every step can safely run again. Signup opens
 * only after the database is backed up, migrated and switched to beta mode.
 */
import { spawnSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  readFileSync,
  chmodSync,
  statSync,
} from "node:fs";
import { resolve } from "node:path";
import { DEMO_POSTS_ADDED, demoPostStatements } from "./demo-posts.mjs";

const dry = process.argv.includes("--dry-run");
const skipDemo = process.argv.includes("--skip-demo");
const root = process.cwd();
const fail = (message) => {
  console.error("\nSTOPPED: " + message);
  process.exit(1);
};
let count = 0;
const step = (title) => console.log("\n[" + ++count + "] " + title);

function run(command, args, { cwd = root, env = {}, remote = false } = {}) {
  if (dry && remote) {
    console.log("    would run: " + [command, ...args].join(" "));
    return;
  }
  const result = spawnSync(command, args, {
    cwd,
    stdio: "inherit",
    env: { ...process.env, NEXT_TELEMETRY_DISABLED: "1", ...env },
  });
  if (result.error) fail(result.error.message);
  if (result.status !== 0)
    fail(
      args.slice(0, 4).join(" ") +
        " failed. Fix the problem above and run this command again.",
    );
}
const npm = (...args) => run("npm", args);
/**
 * Runs Wrangler with the account selected in .launch/settings.json. When
 * Cloudflare says there were too many requests, waits as long as it asks and
 * tries again. Every step is safe to repeat.
 */
function wrangler(args, { env = {}, stdio }) {
  for (let attempt = 1; ; attempt++) {
    const result = spawnSync(
      process.execPath,
      ["scripts/launch.mjs", "cloudflare", ...args],
      { cwd: root, encoding: "utf8", stdio, env: { ...process.env, ...env } },
    );
    if (result.error) fail(result.error.message);
    const output = (result.stdout ?? "") + (result.stderr ?? "");
    const limited = /429 Too Many Requests|retryAfterMs/i.test(output);
    if (result.status === 0 || !limited || attempt === 4) return result;
    const asked = Number(/"?retryAfterMs"?:\s*(\d+)/.exec(output)?.[1]);
    const wait = Math.min(asked || 300_000, 900_000) + 5000;
    console.log(
      "    Cloudflare asked us to slow down. Trying again in " +
        Math.ceil(wait / 60_000) +
        " minute(s). Leave this window open.",
    );
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, wait);
  }
}
function cloudflare(args, { env } = {}) {
  if (dry) {
    console.log("    would run: wrangler " + args.join(" "));
    return;
  }
  const result = wrangler(args, {
    env,
    stdio: ["inherit", "inherit", "pipe"],
  });
  if (result.stderr) process.stderr.write(result.stderr);
  if (result.status !== 0)
    fail(
      "wrangler " +
        args.slice(0, 3).join(" ") +
        " failed. Fix the problem above and run this command again.",
    );
}
function query(sql) {
  const result = wrangler(
    [
      ...["d1", "execute", "MAIN_DB", "--remote", "--json"],
      ...["--config", APP, "--command", sql],
    ],
    { stdio: "pipe" },
  );
  if (result.status !== 0)
    fail("Database query failed.\n" + (result.stderr || result.stdout));
  const text = result.stdout;
  return JSON.parse(text.slice(text.search(/^\[/m)))[0].results;
}

const installer =
  "blogstax-" +
  JSON.parse(readFileSync("blogstack-installer/package.json", "utf8")).version +
  ".tgz";
const APP = ".launch/app.wrangler.json";
const OPS = ".launch/ops.wrangler.json";
const DEMO = ".launch/production-blog";

step("Check this computer and the release settings");
if (Number(process.versions.node.split(".")[0]) < 22)
  fail("Use Node.js 22 or newer. You have " + process.version + ".");
for (const path of [
  APP,
  OPS,
  ".launch/settings.json",
  "node_modules/wrangler/bin/wrangler.js",
])
  if (!existsSync(path))
    fail(
      path +
        " is missing. Run this from the blogstack-platform folder after npm ci.",
    );
const app = JSON.parse(readFileSync(APP, "utf8"));
if (app.vars.CHECKOUT_ENABLED !== "false")
  fail(
    "CHECKOUT_ENABLED must stay false. The configured payment products still charge the old prices.",
  );
if (app.vars.SIGNUP_MODE !== "open" || !(Number(app.vars.SIGNUP_LIMIT) > 0))
  fail("Set SIGNUP_MODE to open and SIGNUP_LIMIT to a positive number.");
console.log(
  "    Node " +
    process.version +
    ", signup open for " +
    app.vars.SIGNUP_LIMIT +
    " accounts, checkout off",
);

step("Check the Cloudflare login");
cloudflare(["whoami"]);

step("Install any new packages");
npm("install", "--no-audit", "--no-fund");

step("Build everything before changing anything live");
npm("run", "build:packages");
run(process.execPath, ["scripts/check-launch.mjs", "--static"]);
npm("run", "build", "-w", "@blogstack/dashboard");
npm("run", "build", "-w", "@blogstack/registry");
// The registry also serves the installer that the dashboard tells people to run.
run(process.execPath, ["scripts/build.mjs", "--pack"], {
  cwd: resolve("blogstack-installer"),
});
npm("run", "build", "-w", "@blogstack/docs");
const analytics = ".launch/marketing-google-analytics.json";
run("npm", ["run", "build", "-w", "@blogstack/web"], {
  env: existsSync(analytics)
    ? {
        PUBLIC_GOOGLE_ANALYTICS_ID: JSON.parse(readFileSync(analytics, "utf8"))
          .measurementId,
      }
    : {},
});
const demoReady = !skipDemo && existsSync(DEMO + "/node_modules");
if (demoReady) run("npm", ["run", "build:cloudflare"], { cwd: resolve(DEMO) });

step("Back up the live database");
mkdirSync(".launch/backups", { recursive: true });
const backup =
  ".launch/backups/live-" +
  new Date().toISOString().replaceAll(":", "-") +
  ".sql";
cloudflare(
  [
    ...["d1", "export", "MAIN_DB", "--remote"],
    ...["--config", APP, "--output", backup],
  ],
  { env: { CI: "true" } },
);
if (!dry) {
  if (!existsSync(backup) || statSync(backup).size < 1000)
    fail("The backup file is missing or empty.");
  chmodSync(backup, 0o600);
  console.log("    Saved " + backup);
}

step("Update the monitor and the live database");
cloudflare(["deploy", "--config", OPS]);
cloudflare(
  [
    ...["d1", "migrations", "apply", "MAIN_DB", "--remote"],
    ...["--config", APP],
  ],
  { env: { CI: "true" } },
);

step("Keep access free");
const beta =
  "UPDATE deployment_settings SET beta=1 WHERE id=1 AND mode='hosted' AND beta=0";
if (dry) console.log("    would run: " + beta);
else {
  query(beta);
  const [state] = query(
    "SELECT beta,beta_ends_at,(SELECT COUNT(*) FROM account_access WHERE trial_started_at IS NOT NULL AND purged_at IS NULL AND writable=0) AS locked FROM deployment_settings WHERE id=1",
  );
  if (state?.beta !== 1 || state.beta_ends_at !== null)
    fail("Beta mode is not active, so signup was not opened.");
  if (state.locked)
    fail(state.locked + " account(s) are still locked. Signup was not opened.");
  console.log("    Beta is on and no account is locked");
}

step("Deploy the app, installer, docs and website");
// The app asks the scanner to copy images, so the scanner goes first.
cloudflare(["deploy", "--config", "blogstack-link-worker/wrangler.toml"]);
cloudflare(["deploy", "--config", APP]);
for (const service of ["registry", "docs", "site"])
  cloudflare(["deploy", "--config", "blogstack-" + service + "/wrangler.toml"]);

step("Update the demo blog");
if (!demoReady) console.log("    Skipped");
else {
  // Renames the product in the demo article and its draft. Safe to repeat.
  const renamed = (column) =>
    column + "=replace(" + column + ",'BlogStack','BlogStax')";
  const note = [
    "BlogStax is currently in private preview. Public signup and paid checkout will open after the remaining launch checks are complete.",
    "BlogStax is free until paid plans open. You can join without a card.",
    "BlogStax is free during the founding beta. You can join without a card.",
  ];
  const current = (column) =>
    column +
    "=replace(replace(replace(" +
    column +
    ",'BlogStack','BlogStax'),'" +
    note[0] +
    "','" +
    note[1] +
    "'),'" +
    note[2] +
    "','" +
    note[1] +
    "')";
  const demo = "project_id IN(SELECT id FROM projects WHERE slug='blogstack')";
  const text = ["title", "excerpt", "seo_title", "seo_description"]
    .map(renamed)
    .join(",");
  const statements = [
    "UPDATE projects SET name='BlogStax' WHERE slug='blogstack' AND name='BlogStack'",
    // The demo author's name, and a cover that showed the retired homepage
    // from the previous Cloudflare account.
    "UPDATE users SET name='BlogStax' WHERE name='BlogStack' AND id IN(SELECT a.owner_id FROM accounts a JOIN projects p ON p.account_id=a.id WHERE p.slug='blogstack')",
    ...[
      ["posts", demo],
      ["post_drafts", "post_id IN(SELECT id FROM posts WHERE " + demo + ")"],
    ].map(
      ([table, scope]) =>
        "UPDATE " +
        table +
        " SET cover_image='https://blogstax.dev/og-blogstax.png' WHERE cover_image LIKE 'https://blogstack-cdn.hidden-silence%' AND " +
        scope,
    ),
    "UPDATE posts SET " +
      [text, current("content"), current("rendered_html")].join(",") +
      " WHERE " +
      demo,
    "UPDATE post_drafts SET " +
      [text, current("content")].join(",") +
      " WHERE post_id IN(SELECT id FROM posts WHERE " +
      demo +
      ")",
  ];
  for (const sql of statements)
    if (dry) console.log("    would run: " + sql.slice(0, 90) + "…");
    else query(sql);
  const articles = demoPostStatements();
  if (dry) console.log("    would add the demo articles once");
  else {
    const [demoBlog] = query(DEMO_POSTS_ADDED);
    if (demoBlog && !demoBlog.added) {
      for (const sql of articles) query(sql);
      console.log("    Added the demo articles");
    }
  }
  // Same isolated Cloudflare login as every other step.
  const settings = JSON.parse(readFileSync(".launch/settings.json", "utf8"));
  run(
    process.execPath,
    [
      "node_modules/wrangler/bin/wrangler.js",
      "deploy",
      "--config",
      "wrangler.jsonc",
    ],
    {
      cwd: resolve(DEMO),
      remote: true,
      env: {
        CLOUDFLARE_ACCOUNT_ID: settings.accountId,
        CLOUDFLARE_API_TOKEN: undefined,
        ...(settings.cloudflareConfigHome
          ? { XDG_CONFIG_HOME: resolve(settings.cloudflareConfigHome) }
          : {}),
      },
    },
  );
}

step("Check the live sites");
if (dry) console.log("    would check the public addresses");
else {
  // Taken from the page just built, so rewording it never breaks this check.
  const homeHeading = readFileSync(
    resolve(root, "blogstack-site/dist/index.html"),
    "utf8",
  ).match(/<h2[^>]*>([^<]{15,})<\/h2>/)?.[1];
  if (!homeHeading) fail("The built home page has no heading to check.");
  const checks = [
    ["https://blogstax.dev/", homeHeading],
    ["https://blogstax.dev/pricing/", "Then priced per agency"],
    ["https://blogstax.dev/blog/introducing-blogstax/", "WordPress import"],
    ["https://blogstax.dev/compare/hyvor-blogs/", "Side by side"],
    ["https://blogstax.dev/blog/add-a-blog-to-astro/", "Add the article page"],
    ["https://docs.blogstax.dev/docs/wordpress", "Import from WordPress"],
    ["https://docs.blogstax.dev/docs/mcp", "Write from your AI tool"],
    ["https://registry.blogstax.dev/downloads/" + installer, ""],
    ["https://app.blogstax.dev/health", '"ok":true'],
    ["https://app.blogstax.dev/public/plans", '"monthly":99'],
    ...(demoReady ? [["https://demo.blogstax.dev/blog", "BlogStax"]] : []),
  ];
  const broken = [];
  for (const [url, expected] of checks) {
    let ok = false;
    for (let attempt = 0; attempt < 6 && !ok; attempt++) {
      if (attempt) await new Promise((done) => setTimeout(done, 5000));
      ok = await fetch(url, { headers: { accept: "text/html,*/*" } })
        .then(async (r) => r.ok && (await r.text()).includes(expected))
        .catch(() => false);
    }
    console.log("    " + (ok ? "OK    " : "FAILED ") + url);
    if (!ok) broken.push(url);
  }
  if (broken.length)
    fail("Deployed, but these pages did not show the new version yet.");
}
console.log(
  dry
    ? "\nDry run finished. Nothing live changed."
    : "\nDone. Signup is open at https://app.blogstax.dev/register",
);
