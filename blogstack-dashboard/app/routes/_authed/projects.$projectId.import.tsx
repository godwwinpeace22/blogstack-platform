import * as React from "react";
import { createFileRoute, Link, useBlocker } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useProject } from "@blogstack/sdk/react";
import { parseDocument } from "@blogstack/sdk";
import { Button } from "@blogstack/ui";
import { api } from "../../lib/api";
import {
  addressKey,
  convertHtml,
  readExport,
  redirects,
  replaceImages,
  type WpExport,
  type WpPost,
} from "../../lib/wordpress";
import { downloadJson, ErrorMessage, Panel } from "../../components/feedback";

export const Route = createFileRoute("/_authed/projects/$projectId/import")({
  component: ImportPage,
});
interface Result {
  post: WpPost;
  id?: string;
  state: "imported" | "published" | "skipped" | "failed";
  notes: string[];
}
const MAX_FILE = 100 * 1024 * 1024;
const message = (cause: unknown) =>
  cause instanceof Error ? cause.message : "This article could not be imported";
const count = (n: number, noun: string) =>
  n.toLocaleString() + " " + noun + (n === 1 ? "" : "s");

function ImportPage() {
  const { projectId } = Route.useParams(),
    project = useProject(api, projectId),
    qc = useQueryClient();
  const [data, setData] = React.useState<WpExport | null>(null),
    [error, setError] = React.useState<unknown>(null),
    [copyImages, setCopyImages] = React.useState(true),
    [publish, setPublish] = React.useState(false),
    [running, setRunning] = React.useState(false),
    [finished, setFinished] = React.useState(false),
    [results, setResults] = React.useState<Result[]>([]);
  const stop = React.useRef(false);
  useBlocker({
    shouldBlockFn: () =>
      running &&
      !window.confirm(
        "The import is still running. Leave now? You can choose the same file again to continue.",
      ),
    enableBeforeUnload: () => running,
  });
  const blogUrl = project.data?.settings?.blogUrl ?? "";
  const allowed = project.data?.canWrite && project.data.role !== "writer";

  async function choose(file: File | undefined) {
    setError(null);
    setData(null);
    setResults([]);
    setFinished(false);
    if (!file) return;
    try {
      if (file.size > MAX_FILE)
        throw new Error(
          "This file is over 100 MB. In WordPress, export a shorter date range and import each file.",
        );
      const parsed = readExport(await file.text());
      if (!parsed.posts.length)
        throw new Error("This export has no posts in it.");
      setData(parsed);
    } catch (cause) {
      setError(cause);
    }
  }

  async function run() {
    if (!data) return;
    stop.current = false;
    setRunning(true);
    setFinished(false);
    setError(null);
    setResults([]);
    const done: Result[] = [];
    try {
      const existing = new Set<string>();
      let cursor: string | undefined;
      do {
        const page = await api.posts.list(projectId, {
          limit: 100,
          ...(cursor ? { cursor } : {}),
        });
        page.data.forEach((post) => existing.add(post.slug));
        cursor = page.nextCursor ?? undefined;
      } while (cursor);
      const tags = new Map(
        (await api.tags.list(projectId)).map((tag) => [tag.slug, tag.id]),
      );
      const links = new Map(
        blogUrl
          ? data.posts.map((post) => [
              addressKey(post.oldUrl),
              blogUrl + "/" + post.slug,
            ])
          : [],
      );
      links.delete("");
      const copied = new Map<string, string>();
      for (const post of data.posts) {
        if (stop.current) break;
        const add = (result: Omit<Result, "post">) => {
          done.push({ post, ...result });
          setResults([...done]);
        };
        if (existing.has(post.slug)) {
          add({ state: "skipped", notes: ["Already in this blog"] });
          continue;
        }
        try {
          const converted = convertHtml(post.html, {
            siteUrl: data.siteUrl,
            links,
          });
          const notes = [...converted.notes];
          if (post.slugChanged) notes.push("New address: /" + post.slug);
          const pictures = [
            ...new Set([
              ...(post.cover ? [post.cover] : []),
              ...converted.images,
            ]),
          ];
          let missed = 0;
          if (copyImages)
            for (let i = 0; i < pictures.length; i += 3)
              await Promise.all(
                pictures.slice(i, i + 3).map(async (url) => {
                  if (copied.has(url)) return;
                  try {
                    copied.set(
                      url,
                      (await api.media.importUrl(projectId, url)).url,
                    );
                  } catch {
                    missed++;
                  }
                }),
              );
          if (missed)
            notes.push(
              count(missed, "image") +
                " could not be copied and still load from the old site",
            );
          const tagIds: string[] = [];
          for (const tag of post.tags) {
            let id = tags.get(tag.slug);
            if (!id) {
              id = (await api.tags.create(projectId, tag)).id;
              tags.set(tag.slug, id);
            }
            tagIds.push(id);
          }
          const content = JSON.stringify(
            replaceImages(converted.blocks, copied),
          );
          parseDocument(content);
          const created = await api.posts.create(projectId, {
            title: post.title,
            slug: post.slug,
            content,
            excerpt: post.excerpt || null,
            coverImage: post.cover
              ? (copied.get(post.cover) ?? post.cover)
              : null,
            seoTitle: post.seoTitle,
            seoDescription: post.seoDescription,
            tagIds,
            ...(post.date ? { originalPublishedAt: post.date } : {}),
          });
          existing.add(post.slug);
          if (publish && post.wasLive && blogUrl) {
            try {
              await api.posts.publish(projectId, created.id, created.revision);
              add({ id: created.id, state: "published", notes });
              continue;
            } catch (cause) {
              notes.push("Saved as a draft. " + message(cause));
            }
          }
          add({ id: created.id, state: "imported", notes });
        } catch (cause) {
          add({ state: "failed", notes: [message(cause)] });
        }
      }
    } catch (cause) {
      setError(cause);
    } finally {
      setRunning(false);
      setFinished(true);
      void qc.invalidateQueries({ queryKey: api.queryKey([]) });
    }
  }
  const total = (state: Result["state"]) =>
    results.filter((result) => result.state === state).length;
  const live = data?.posts.filter((post) => post.wasLive).length ?? 0;
  const attention = results.filter((result) => result.notes.length);
  const moves = data && blogUrl ? redirects(data.posts, blogUrl) : [];

  return (
    <div className="max-w-3xl space-y-5">
      <Link
        to="/projects/$projectId"
        params={{ projectId }}
        className="text-sm text-muted-foreground hover:underline"
      >
        ← All articles
      </Link>
      <h2 className="text-xl font-semibold">Import from WordPress</h2>
      {project.data && !allowed ? (
        <p className="text-sm text-muted-foreground">
          Only editors and admins can import articles.
        </p>
      ) : (
        <Panel title="1. Choose your export">
          <p className="text-sm text-muted-foreground">
            In WordPress, open Tools → Export, choose Posts, and download the
            file. Then choose that .xml file here. To bring cover images too,
            choose All content instead.
          </p>
          <input
            type="file"
            aria-label="WordPress export file"
            accept=".xml,text/xml,application/xml"
            disabled={running}
            className="block text-sm"
            onChange={(event) => void choose(event.target.files?.[0])}
          />
        </Panel>
      )}
      <ErrorMessage error={error} />
      {data ? (
        <Panel title="2. Check and import">
          <p>
            <strong>{count(data.posts.length, "post")}</strong> found, including{" "}
            {live.toLocaleString()} that {live === 1 ? "was" : "were"} public.
            {data.pages
              ? " " + count(data.pages, "page") + " will be left out."
              : ""}
            {data.trashed
              ? " " + count(data.trashed, "deleted post") + " will be left out."
              : ""}
          </p>
          <fieldset className="space-y-3 text-sm" disabled={running}>
            <label className="flex items-start gap-2">
              <input
                type="checkbox"
                className="mt-1"
                checked={copyImages}
                onChange={(event) => setCopyImages(event.target.checked)}
              />
              <span>
                Copy images to BlogStax
                <span className="block text-muted-foreground">
                  Otherwise they keep loading from the old site, and break if
                  you close it.
                </span>
              </span>
            </label>
            <label className="flex items-start gap-2">
              <input
                type="checkbox"
                className="mt-1"
                checked={publish && !!blogUrl}
                disabled={!blogUrl}
                onChange={(event) => setPublish(event.target.checked)}
              />
              <span>
                Publish posts that were public, with their original dates
                <span className="block text-muted-foreground">
                  {blogUrl
                    ? "Leave this off to review everything as drafts first."
                    : "Set your website blog URL in project settings to use this."}
                </span>
              </span>
            </label>
          </fieldset>
          <div className="flex flex-wrap items-center gap-3">
            <Button disabled={running} onClick={() => void run()}>
              {running
                ? "Importing…"
                : results.length
                  ? "Import what’s left"
                  : "Import " + count(data.posts.length, "post")}
            </Button>
            {running ? (
              <Button
                variant="outline"
                onClick={() => {
                  stop.current = true;
                }}
              >
                Stop
              </Button>
            ) : null}
            {running || results.length ? (
              <span role="status" className="text-sm text-muted-foreground">
                {results.length.toLocaleString()} of{" "}
                {data.posts.length.toLocaleString()} done
              </span>
            ) : null}
          </div>
          {running ? (
            <progress
              className="w-full"
              aria-label="Import progress"
              max={data.posts.length}
              value={results.length}
            />
          ) : null}
        </Panel>
      ) : null}
      {finished && results.length ? (
        <Panel title="3. Results">
          <ul className="space-y-1 text-sm">
            {total("published") ? (
              <li>{count(total("published"), "post")} published</li>
            ) : null}
            {total("imported") ? (
              <li>{count(total("imported"), "post")} saved as drafts</li>
            ) : null}
            {total("skipped") ? (
              <li>
                {count(total("skipped"), "post")} skipped because the address is
                already in this blog
              </li>
            ) : null}
            {total("failed") ? (
              <li className="text-destructive">
                {count(total("failed"), "post")} failed
              </li>
            ) : null}
          </ul>
          {moves.length ? (
            <div className="space-y-2 rounded border p-3 text-sm">
              <p>
                {moves.length === 1
                  ? "1 address changes"
                  : moves.length.toLocaleString() + " addresses change"}
                . Add redirects so old links and search results keep working.
              </p>
              <Button
                variant="outline"
                onClick={() => downloadJson("blogstax-redirects.json", moves)}
              >
                Download redirects for next.config
              </Button>
            </div>
          ) : null}
          {attention.some((result) => result.state !== "skipped") ? (
            <details open className="text-sm">
              <summary className="cursor-pointer font-medium">
                Worth checking
              </summary>
              <ul className="mt-2 max-h-96 space-y-2 overflow-y-auto">
                {attention
                  .filter((result) => result.state !== "skipped")
                  .map((result) => (
                    <li key={result.post.id}>
                      {result.id ? (
                        <Link
                          to="/projects/$projectId/posts/$postId"
                          params={{ projectId, postId: result.id }}
                          className="underline"
                        >
                          {result.post.title}
                        </Link>
                      ) : (
                        <span>{result.post.title}</span>
                      )}
                      <span className="block text-muted-foreground">
                        {result.notes.join(". ")}
                      </span>
                    </li>
                  ))}
              </ul>
            </details>
          ) : null}
        </Panel>
      ) : null}
    </div>
  );
}
