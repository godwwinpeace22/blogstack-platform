// Builds the self-contained package: CLI, TypeScript and JavaScript templates,
// and one stylesheet that works with or without Tailwind in the website.
import {
  cpSync,
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { dirname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";
import postcss from "postcss";
import tailwind from "@tailwindcss/postcss";
import prettier from "prettier";
import ts from "typescript";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const dist = join(root, "dist");
const ui = resolve(root, "../blogstack-ui-react/src");

/** Only components the blog pages reach need styles. */
function reachable(entry, seen = new Set()) {
  if (seen.has(entry)) return seen;
  seen.add(entry);
  for (const [, path] of readFileSync(entry, "utf8").matchAll(
    /from ["'](\.[^"']+)\.js["']/g,
  ))
    for (const ext of [".tsx", ".ts"]) {
      const file = resolve(dirname(entry), path + ext);
      if (existsSync(file)) reachable(file, seen);
    }
  return seen;
}
export function walk(dir) {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? walk(path) : [path];
  });
}
const sources = [
  ...reachable(join(ui, "components/blog-index.tsx")),
  ...reachable(join(ui, "components/blog-post.tsx")),
  ...walk(join(root, "templates")),
];
const input =
  readFileSync(join(root, "src/styles.css"), "utf8") +
  sources
    .map(
      (file) => `@source ${JSON.stringify(relative(join(root, "src"), file))};`,
    )
    .join("\n");
const compiled = await postcss([tailwind({ optimize: false })]).process(input, {
  from: join(root, "src/styles.css"),
});
const output = postcss.parse("");
function scope(node) {
  if (node.type === "comment") return;
  if (node.type === "atrule" && node.name === "layer") {
    // Unlayered rules also win over unlayered resets in the website's CSS.
    node.nodes?.forEach((child) => scope(child));
    return;
  }
  const copy = node.clone();
  const prefix = (rule) => {
    if (
      rule.parent?.type === "atrule" &&
      rule.parent.name.endsWith("keyframes")
    )
      return;
    rule.selectors = [
      ...new Set(
        rule.selectors.map((selector) =>
          [":root", ":host"].includes(selector)
            ? ".blogstax"
            : ".blogstax " + selector,
        ),
      ),
    ];
  };
  if (copy.type === "rule") {
    // Nested rules inherit the prefix from their parent.
    prefix(copy);
  } else
    copy.walkRules((rule) => {
      if (rule.parent?.type !== "rule") prefix(rule);
    });
  output.append(copy);
}
compiled.root.nodes.forEach((node) => scope(node));
const css = await prettier.format(
  readFileSync(join(root, "src/base.css"), "utf8") + "\n" + output.toString(),
  { parser: "css" },
);

const templates = {};
for (const file of walk(join(root, "templates"))) {
  const name = relative(join(root, "templates"), file).replace(
    /^slug\//,
    "[slug]/",
  );
  const source = readFileSync(file, "utf8");
  // Keep blank lines through the compiler, which otherwise drops them.
  const js = ts
    .transpileModule(source.replace(/\n\n/g, "\n//__blank\n"), {
      compilerOptions: {
        target: ts.ScriptTarget.ESNext,
        module: ts.ModuleKind.ESNext,
        jsx: ts.JsxEmit.Preserve,
      },
      fileName: file,
    })
    .outputText.replace(/^\s*\/\/__blank$/gm, "");
  templates[name] = {
    ts: source,
    jsName: name.replace(/\.tsx$/, ".jsx").replace(/\.ts$/, ".js"),
    js: await prettier.format(js, { parser: "babel" }),
  };
}
templates["blogstax.css"] = { ts: css, jsName: "blogstax.css", js: css };

mkdirSync(dist, { recursive: true });
cpSync(join(root, "src/cli.mjs"), join(dist, "cli.mjs"));
// Copied as they are: the same files appear in the website's guides.
const frameworks = {};
for (const id of readdirSync(join(root, "frameworks"))) {
  const folder = join(root, "frameworks", id);
  frameworks[id] = Object.fromEntries(
    walk(folder)
      .sort()
      .map((file) => [
        relative(folder, file).split(sep).join("/"),
        readFileSync(file, "utf8"),
      ]),
  );
}
writeFileSync(
  join(dist, "templates.mjs"),
  "export default " +
    JSON.stringify(templates, null, 1) +
    ";\nexport const frameworks = " +
    JSON.stringify(frameworks, null, 1) +
    ";\n",
);
// Served by the component registry until the package is published to npm.
if (process.argv.includes("--pack")) {
  const version = JSON.parse(
    readFileSync(join(root, "package.json"), "utf8"),
  ).version;
  const target = resolve(root, "../blogstack-registry/public/downloads");
  mkdirSync(target, { recursive: true });
  execFileSync("npm", ["pack", "--pack-destination", target], {
    cwd: root,
    stdio: "ignore",
  });
  console.log("Packed blogstax-" + version + ".tgz for the registry");
}
console.log(
  `Built ${Object.keys(templates).length} files, ${Math.round(css.length / 1024)} KB of CSS`,
);
