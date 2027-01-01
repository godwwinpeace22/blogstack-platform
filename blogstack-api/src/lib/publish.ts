import { HTTPException } from "hono/http-exception";
import { getDraft, validateTags, type DraftRow } from "./drafts.js";
import { projectBlogUrl } from "./links.js";
import { renderBlockNote } from "./render.js";
import { enqueue } from "./jobs.js";
import type { Bindings, DbPost } from "../types.js";

/** Posts this late are returned to draft instead of appearing unexpectedly. */
export const MAX_LATE_SECONDS = 86400;
const MAX_AHEAD_SECONDS = 366 * 86400;

async function load(env: Bindings, projectId: string, postId: string) {
  const [post, draft, project] = await Promise.all([
    env.MAIN_DB.prepare("SELECT * FROM posts WHERE id=? AND project_id=?")
      .bind(postId, projectId)
      .first<DbPost>(),
    getDraft(env, postId, projectId),
    env.MAIN_DB.prepare("SELECT settings FROM projects WHERE id=?")
      .bind(projectId)
      .first<{ settings: string }>(),
  ]);
  if (!post || !draft)
    throw new HTTPException(404, { message: "Post not found" });
  if (!projectBlogUrl(project?.settings ?? null))
    throw new HTTPException(409, {
      message: "Set the website blog URL in project settings before publishing",
    });
  return { post, draft };
}
const changed = () =>
  new HTTPException(409, { message: "The draft changed before publishing" });

/**
 * Publishes the current draft. With `scheduledAt`, it only succeeds while the
 * post is still scheduled for exactly that time.
 */
export async function publishPost(
  env: Bindings,
  projectId: string,
  postId: string,
  options: { revision?: number; scheduledAt?: number } = {},
): Promise<{ post: DbPost; draft: DraftRow; jobId: string }> {
  const { draft } = await load(env, projectId, postId);
  if (options.revision !== undefined && options.revision !== draft.revision)
    throw changed();
  // Render before touching the publication. The compare-and-swap below also
  // protects against saves that complete while rendering is in flight.
  const rendered = await renderBlockNote(draft.content);
  const tagIds: string[] = JSON.parse(draft.tag_ids);
  await validateTags(env, projectId, tagIds);
  const now = Math.floor(Date.now() / 1000),
    jobId = "index:" + postId + ":" + draft.revision,
    scheduledAt = options.scheduledAt ?? null;
  const result = await env.MAIN_DB.batch([
    env.MAIN_DB.prepare(
      "UPDATE posts SET title=?,slug=?,content=?,rendered_html=?,excerpt=?,cover_image=?,seo_title=?,seo_description=?,canonical_url=?,no_index=?,primary_keyword=?,status='published',ever_published=1,published_revision=?,published_at=COALESCE(published_at,?),scheduled_at=NULL,updated_at=? WHERE id=? AND EXISTS(SELECT 1 FROM post_drafts WHERE post_id=? AND revision=?) AND (? IS NULL OR (status='scheduled' AND scheduled_at=?))",
    ).bind(
      draft.title,
      draft.slug,
      draft.content,
      rendered,
      draft.excerpt,
      draft.cover_image,
      draft.seo_title,
      draft.seo_description,
      draft.canonical_url,
      draft.no_index,
      draft.primary_keyword,
      draft.revision,
      now,
      now,
      postId,
      postId,
      draft.revision,
      scheduledAt,
      scheduledAt,
    ),
    env.MAIN_DB.prepare(
      "DELETE FROM post_tags WHERE post_id=? AND EXISTS(SELECT 1 FROM posts WHERE id=? AND status='published' AND published_revision=?)",
    ).bind(postId, postId, draft.revision),
    env.MAIN_DB.prepare(
      "INSERT OR IGNORE INTO background_jobs(id,kind,payload) SELECT ?,'index_post',? WHERE EXISTS(SELECT 1 FROM posts WHERE id=? AND status='published' AND published_revision=?)",
    ).bind(jobId, JSON.stringify({ postId }), postId, draft.revision),
    ...tagIds.map((id) =>
      env.MAIN_DB.prepare(
        "INSERT OR IGNORE INTO post_tags(post_id,tag_id) SELECT ?,? WHERE EXISTS(SELECT 1 FROM posts WHERE id=? AND status='published' AND published_revision=?)",
      ).bind(postId, id, postId, draft.revision),
    ),
  ]);
  if (!result[0]?.meta.changes) throw changed();
  const post = await env.MAIN_DB.prepare("SELECT * FROM posts WHERE id=?")
    .bind(postId)
    .first<DbPost>();
  return { post: post!, draft, jobId };
}

export async function schedulePost(
  env: Bindings,
  projectId: string,
  postId: string,
  scheduledAt: number,
  revision?: number,
) {
  const now = Math.floor(Date.now() / 1000);
  if (scheduledAt < now + 30)
    throw new HTTPException(400, { message: "Choose a time in the future" });
  if (scheduledAt > now + MAX_AHEAD_SECONDS)
    throw new HTTPException(400, { message: "Choose a time within a year" });
  const { post, draft } = await load(env, projectId, postId);
  if (post.status === "published")
    throw new HTTPException(409, {
      message:
        "This article is already live. Publish your changes now, or unpublish it before scheduling.",
    });
  if (revision !== undefined && revision !== draft.revision) throw changed();
  // Problems should surface now, while someone is here to fix them.
  await renderBlockNote(draft.content);
  await validateTags(env, projectId, JSON.parse(draft.tag_ids));
  const result = await env.MAIN_DB.prepare(
    "UPDATE posts SET status='scheduled',scheduled_at=?,updated_at=unixepoch() WHERE id=? AND project_id=? AND status!='published'",
  )
    .bind(scheduledAt, postId, projectId)
    .run();
  if (!result.meta.changes) throw changed();
  return {
    post: (await env.MAIN_DB.prepare("SELECT * FROM posts WHERE id=?")
      .bind(postId)
      .first<DbPost>())!,
    draft,
  };
}

/** Returns a post to draft and tells its author, if that schedule still stands. */
export async function abandonSchedule(
  env: Bindings,
  postId: string,
  scheduledAt: number,
) {
  const row = await env.MAIN_DB.prepare(
    "SELECT d.title,p.project_id,u.email FROM posts p JOIN post_drafts d ON d.post_id=p.id JOIN users u ON u.id=p.author_id WHERE p.id=?",
  )
    .bind(postId)
    .first<{ title: string; project_id: string; email: string }>();
  const reverted = await env.MAIN_DB.prepare(
    "UPDATE posts SET status='draft',scheduled_at=NULL,updated_at=unixepoch() WHERE id=? AND status='scheduled' AND scheduled_at=?",
  )
    .bind(postId, scheduledAt)
    .run();
  if (!row || !reverted.meta.changes) return;
  const title = row.title
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll('"', "&quot;");
  await enqueue(
    env,
    "email",
    {
      to: row.email,
      subject: "Your scheduled article was not published",
      html:
        "<p>We could not publish “" +
        title +
        '” at the time you chose. It is saved as a draft.</p><p><a href="' +
        env.FRONTEND_URL +
        "/projects/" +
        row.project_id +
        "/posts/" +
        postId +
        '">Open the article</a> to publish it or choose another time.</p>',
    },
    "schedule-missed:" + postId + ":" + scheduledAt,
  );
}

/** Runs every minute. Each due post becomes one durable, retryable job. */
export async function enqueueDuePosts(
  env: Bindings,
  now = Math.floor(Date.now() / 1000),
) {
  const late = await env.MAIN_DB.prepare(
    "SELECT id,scheduled_at FROM posts WHERE status='scheduled' AND scheduled_at<? LIMIT 10",
  )
    .bind(now - MAX_LATE_SECONDS)
    .all<{ id: string; scheduled_at: number }>();
  for (const post of late.results)
    await abandonSchedule(env, post.id, post.scheduled_at);
  const due = await env.MAIN_DB.prepare(
    "SELECT p.id,p.project_id,p.scheduled_at FROM posts p JOIN projects r ON r.id=p.project_id JOIN account_access a ON a.account_id=r.account_id WHERE p.status='scheduled' AND p.scheduled_at<=? AND a.writable=1 ORDER BY p.scheduled_at LIMIT 10",
  )
    .bind(now)
    .all<{ id: string; project_id: string; scheduled_at: number }>();
  for (const post of due.results)
    await enqueue(
      env,
      "publish_scheduled",
      {
        projectId: post.project_id,
        postId: post.id,
        scheduledAt: post.scheduled_at,
      },
      "publish:" + post.id + ":" + post.scheduled_at,
    );
  return due.results.length;
}

/** Cancelled, moved and already published posts need no work. */
export async function publishScheduled(
  env: Bindings,
  job: { projectId: string; postId: string; scheduledAt: number },
) {
  const current = await env.MAIN_DB.prepare(
    "SELECT id FROM posts WHERE id=? AND status='scheduled' AND scheduled_at=?",
  )
    .bind(job.postId, job.scheduledAt)
    .first();
  if (!current) return null;
  return (
    await publishPost(env, job.projectId, job.postId, {
      scheduledAt: job.scheduledAt,
    })
  ).jobId;
}
