import { describe, expect, test } from "bun:test";
import worker, { app } from "../src/index.js";
import { enqueueDuePosts, MAX_LATE_SECONDS } from "../src/lib/publish.js";
import { processJob } from "../src/lib/jobs.js";
import { fixture } from "./support.js";

type F = ReturnType<typeof fixture>;
async function call(
  f: F,
  path: string,
  method = "GET",
  body?: unknown,
  cookie?: string,
) {
  return app.request(
    path,
    {
      method,
      headers: {
        "content-type": "application/json",
        origin: f.env.FRONTEND_URL,
        cookie: cookie ?? (await f.session()),
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    },
    f.env,
    f.ctx,
  );
}
const P = "/projects/p1/posts";
async function draft(f: F, title = "Later", extra = {}) {
  const res = await call(f, P, "POST", { title, ...extra });
  expect(res.status).toBe(201);
  return (await res.json()) as any;
}
const row = (f: F, id: string) =>
  f.sql
    .query(
      "SELECT status,scheduled_at,published_at,title FROM posts WHERE id=?",
    )
    .get(id) as any;
const live = async (f: F, slug: string) =>
  (await app.request("/public/p1/posts/" + slug, {}, f.env, f.ctx)).status;
const move = (f: F, id: string, at: number) =>
  f.sql.run("UPDATE posts SET scheduled_at=? WHERE id=?", [at, id]);
async function tick(f: F) {
  await enqueueDuePosts(f.env);
  for (const job of f.sql
    .query(
      "SELECT id FROM background_jobs WHERE kind='publish_scheduled' AND status='pending'",
    )
    .all() as { id: string }[])
    await processJob(f.env, job.id).catch(() => {});
}

describe("scheduled publishing", () => {
  test("stays private until its time, then publishes the latest draft exactly once", async () => {
    const f = fixture(),
      p = await draft(f);
    const at = f.now + 3600;
    const res = await call(f, P + "/" + p.id + "/schedule", "POST", {
      scheduledAt: at,
      revision: p.revision,
    });
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({
      status: "scheduled",
      scheduledAt: at,
    });
    expect(await live(f, "later")).toBe(404);
    await tick(f);
    expect(row(f, p.id).status).toBe("scheduled");
    // An editor's correction is included without rescheduling.
    await call(f, P + "/" + p.id, "PATCH", {
      revision: p.revision,
      title: "Corrected",
    });
    move(f, p.id, f.now - 5);
    await tick(f);
    await tick(f);
    expect(row(f, p.id)).toMatchObject({
      status: "published",
      scheduled_at: null,
      title: "Corrected",
    });
    expect(await live(f, "later")).toBe(200);
    expect(
      f.sql
        .query(
          "SELECT COUNT(*) AS n FROM background_jobs WHERE kind='publish_scheduled'",
        )
        .get(),
    ).toEqual({ n: 1 });
  });

  test("the minute cron publishes due posts", async () => {
    const f = fixture(),
      p = await draft(f);
    await call(f, P + "/" + p.id + "/schedule", "POST", {
      scheduledAt: f.now + 3600,
    });
    move(f, p.id, f.now - 1);
    // A large import leaves many older jobs waiting.
    for (let i = 0; i < 40; i++)
      f.sql.run(
        "INSERT INTO background_jobs(id,kind,payload,created_at) VALUES(?,'index_post','{}',1)",
        ["backlog-" + i],
      );
    const waiting: Promise<unknown>[] = [];
    await worker.scheduled(
      { cron: "* * * * *", scheduledTime: f.now * 1000 } as any,
      f.env,
      { waitUntil: (job: Promise<unknown>) => waiting.push(job) } as any,
    );
    await Promise.all(waiting);
    expect(row(f, p.id).status).toBe("published");
  });

  test("cancelling or moving the time stops a job that is already queued", async () => {
    const f = fixture(),
      a = await draft(f, "Cancelled"),
      b = await draft(f, "Moved");
    for (const p of [a, b]) {
      await call(f, P + "/" + p.id + "/schedule", "POST", {
        scheduledAt: f.now + 3600,
      });
      move(f, p.id, f.now - 1);
    }
    await enqueueDuePosts(f.env);
    expect((await call(f, P + "/" + a.id + "/unpublish", "POST")).status).toBe(
      200,
    );
    await call(f, P + "/" + b.id + "/schedule", "POST", {
      scheduledAt: f.now + 7200,
    });
    await tick(f);
    expect(row(f, a.id)).toMatchObject({ status: "draft", scheduled_at: null });
    expect(row(f, b.id)).toMatchObject({
      status: "scheduled",
      scheduled_at: f.now + 7200,
    });
  });

  test("rejects past and distant times, live posts, stale revisions and blogs without an address", async () => {
    const f = fixture(),
      p = await draft(f),
      url = P + "/" + p.id + "/schedule";
    for (const scheduledAt of [f.now - 10, f.now + 400 * 86400])
      expect((await call(f, url, "POST", { scheduledAt })).status).toBe(400);
    const scheduledAt = f.now + 3600;
    expect(
      (await call(f, url, "POST", { scheduledAt, revision: 99 })).status,
    ).toBe(409);
    await call(f, P + "/" + p.id + "/publish", "POST");
    expect((await call(f, url, "POST", { scheduledAt })).status).toBe(409);
    const other = await draft(f, "No address");
    f.sql.run("UPDATE projects SET settings='{}' WHERE id='p1'");
    expect(
      (await call(f, P + "/" + other.id + "/schedule", "POST", { scheduledAt }))
        .status,
    ).toBe(409);
  });

  test("writers can neither schedule nor change an approved scheduled article", async () => {
    const f = fixture();
    f.sql.run(
      "INSERT INTO project_members(project_id,user_id,role,invited_by,invited_at,joined_at) VALUES('p1','writer','writer','owner',1,1)",
    );
    const writer = await f.session("writer");
    const created = await call(f, P, "POST", { title: "Mine" }, writer);
    const p = (await created.json()) as any;
    const body = { scheduledAt: f.now + 3600 };
    expect(
      (await call(f, P + "/" + p.id + "/schedule", "POST", body, writer))
        .status,
    ).toBe(403);
    expect(
      (await call(f, P + "/" + p.id + "/schedule", "POST", body)).status,
    ).toBe(200);
    const edit = { revision: p.revision, title: "Swapped after approval" };
    expect((await call(f, P + "/" + p.id, "PATCH", edit, writer)).status).toBe(
      409,
    );
    await call(f, P + "/" + p.id + "/unpublish", "POST");
    expect((await call(f, P + "/" + p.id, "PATCH", edit, writer)).status).toBe(
      200,
    );
  });

  test("a post more than a day late returns to draft and its author is told once", async () => {
    const f = fixture(),
      p = await draft(f, "Missed <b>launch</b>");
    await call(f, P + "/" + p.id + "/schedule", "POST", {
      scheduledAt: f.now + 3600,
    });
    move(f, p.id, f.now - MAX_LATE_SECONDS - 10);
    await tick(f);
    await tick(f);
    expect(row(f, p.id)).toMatchObject({ status: "draft", scheduled_at: null });
    const mail = f.sql
      .query("SELECT payload FROM background_jobs WHERE kind='email'")
      .all() as { payload: string }[];
    expect(mail).toHaveLength(1);
    expect(mail[0]!.payload).toContain("Missed &lt;b");
  });

  test("lists and counts scheduled posts", async () => {
    const f = fixture(),
      p = await draft(f);
    await draft(f, "Plain draft");
    await call(f, P + "/" + p.id + "/schedule", "POST", {
      scheduledAt: f.now + 3600,
    });
    const list = (await (await call(f, P + "?status=scheduled")).json()) as any;
    expect(list.data.map((x: any) => x.id)).toEqual([p.id]);
    expect(await (await call(f, "/projects/p1/stats")).json()).toMatchObject({
      scheduledCount: 1,
      draftCount: 1,
    });
  });
});

describe("imported articles", () => {
  test("keep their original date when published, and only editors may set it", async () => {
    const f = fixture(),
      original = f.now - 900 * 86400;
    const p = await draft(f, "From 2024", { originalPublishedAt: original });
    expect(p.status).toBe("draft");
    expect(await live(f, "from-2024")).toBe(404);
    await call(f, P + "/" + p.id + "/publish", "POST");
    expect(row(f, p.id).published_at).toBe(original);
    f.sql.run(
      "INSERT INTO project_members(project_id,user_id,role,invited_by,invited_at,joined_at) VALUES('p1','writer','writer','owner',1,1)",
    );
    expect(
      (
        await call(
          f,
          P,
          "POST",
          { title: "Backdated", originalPublishedAt: original },
          await f.session("writer"),
        )
      ).status,
    ).toBe(403);
  });

  test("copies an image through the scanner and keeps nothing when it fails", async () => {
    const f = fixture();
    const asked: string[] = [];
    let reply = () =>
      new Response(new Uint8Array(120), {
        headers: { "content-type": "image/png" },
      });
    (f.env as any).LINK_SCANNER = {
      fetch: async (_: string, init: RequestInit) => {
        asked.push(JSON.parse(String(init.body)).url);
        return reply();
      },
    };
    const url = "https://old.example/wp-content/uploads/Caf%C3%A9.png";
    const ok = await call(f, "/projects/p1/media/import", "POST", { url });
    expect(ok.status).toBe(201);
    const media = (await ok.json()) as any;
    expect(media).toMatchObject({ size: 120, filename: "Café.png" });
    expect(asked).toEqual([url]);
    expect(f.objects.has(media.key)).toBe(true);
    reply = () => Response.json({ error: "unsafe" }, { status: 422 });
    const bad = await call(f, "/projects/p1/media/import", "POST", {
      url: "http://169.254.169.254/latest",
    });
    expect(bad.status).toBe(422);
    expect(f.objects.size).toBe(1);
    expect(f.sql.query("SELECT COUNT(*) AS n FROM media").get()).toEqual({
      n: 1,
    });
  });
});
