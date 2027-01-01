import { describe, expect, test } from "bun:test";
import { BETA_LIMITS } from "@blogstack/core";
import { app } from "../src/index.js";
import {
  accountAccess,
  requirePublicDelivery,
  requireWritable,
  usagePeriod,
} from "../src/lib/entitlements.js";
import { runLifecycle } from "../src/lib/lifecycle.js";
import { checkout } from "../src/lib/polar.js";
import { fixture } from "./support.js";

const DAY = 86400;
type F = ReturnType<typeof fixture>;
const startBeta = (f: F) =>
  f.sql.run("UPDATE deployment_settings SET beta=1 WHERE id=1");
const ageTrial = (f: F, days: number) =>
  f.sql.run(
    "UPDATE account_billing SET trial_started_at=?,trial_ends_at=?,period_anchor=?,paid_through=NULL WHERE account_id='account'",
    [f.now - (days + 14) * DAY, f.now - days * DAY, f.now - (days + 14) * DAY],
  );
/** Moves the announced end into the past, which the guard forbids in normal use. */
function forceEnd(f: F, at: number) {
  const guard = (
    f.sql
      .query("SELECT sql FROM sqlite_master WHERE name='beta_requires_notice'")
      .get() as { sql: string }
  ).sql;
  f.sql.run("DROP TRIGGER beta_requires_notice");
  f.sql.run("UPDATE deployment_settings SET beta=1,beta_ends_at=?", [at]);
  f.sql.run(guard);
}
const emails = (f: F) =>
  (
    f.sql.query("SELECT kind FROM lifecycle_notices ORDER BY kind").all() as {
      kind: string;
    }[]
  ).map((row) => row.kind);
const signUp = (f: F, email: string) =>
  app.request(
    "/api/auth/sign-up/email",
    {
      method: "POST",
      headers: {
        "content-type": "application/json",
        origin: f.env.FRONTEND_URL,
      },
      body: JSON.stringify({ name: "New", email, password: "a-long-password" }),
    },
    f.env,
    f.ctx,
  );

describe("founding beta", () => {
  test("is off by default, so ordinary trials still expire", async () => {
    const f = fixture();
    ageTrial(f, 1);
    const a = await accountAccess(f.env, "account");
    expect(a.on_beta).toBe(0);
    expect(a.writable).toBe(0);
  });

  test("keeps year-old unpaid accounts writable, published and undeleted, without expiry emails", async () => {
    const f = fixture();
    startBeta(f);
    ageTrial(f, 365);
    const a = await accountAccess(f.env, "account");
    expect(a).toMatchObject({
      on_beta: 1,
      writable: 1,
      public_delivery: 1,
      access_until: 0,
      max_blogs: 10,
      storage_bytes: BETA_LIMITS.storageBytes,
      ai_credits: BETA_LIMITS.aiCredits,
      link_checks: BETA_LIMITS.linkChecks,
    });
    expect(() => requireWritable(a)).not.toThrow();
    await requirePublicDelivery(f.env, "account");
    await runLifecycle(f.env);
    expect(f.sql.query("SELECT COUNT(*) AS n FROM projects").get()).toEqual({
      n: 2,
    });
    expect(emails(f)).toEqual([]);
    // Allowances renew monthly instead of being a one-off trial total.
    expect(usagePeriod(a)).toBeGreaterThan(f.now - 32 * DAY);
  });

  test("the billing page reports the beta and never a trial deadline", async () => {
    const f = fixture();
    startBeta(f);
    ageTrial(f, 100);
    const response = await app.request(
      "/accounts/account/billing",
      { headers: { cookie: await f.session() } },
      f.env,
      f.ctx,
    );
    expect(await response.json()).toMatchObject({
      status: "beta",
      beta: true,
      betaEndsAt: null,
      trialEndsAt: null,
      deletesAt: null,
      canWrite: true,
      configured: false,
    });
  });

  test("paying customers and self-hosted installations are not treated as beta accounts", async () => {
    const f = fixture();
    startBeta(f);
    f.sql.run(
      "UPDATE account_billing SET plan='studio',paid_through=? WHERE account_id='account'",
      [f.now + 30 * DAY],
    );
    const paid = await accountAccess(f.env, "account");
    expect(paid.on_beta).toBe(0);
    expect(paid.storage_bytes).toBe(100_000_000_000);
    f.sql.run("UPDATE deployment_settings SET mode='self_hosted'");
    expect((await accountAccess(f.env, "account")).on_beta).toBe(0);
  });

  test("cannot be switched off abruptly or ended with under 30 days' notice", () => {
    const f = fixture();
    startBeta(f);
    expect(() => f.sql.run("UPDATE deployment_settings SET beta=0")).toThrow(
      "BETA_NEEDS_END_DATE",
    );
    expect(() =>
      f.sql.run("UPDATE deployment_settings SET beta_ends_at=?", [
        f.now + 29 * DAY,
      ]),
    ).toThrow("BETA_NEEDS_30_DAYS_NOTICE");
    f.sql.run("UPDATE deployment_settings SET beta_ends_at=?", [
      f.now + 31 * DAY,
    ]);
  });

  test("an announced end emails once, again in the last week, and keeps access until the date", async () => {
    const f = fixture();
    startBeta(f);
    ageTrial(f, 200);
    f.sql.run("UPDATE deployment_settings SET beta_ends_at=?", [
      f.now + 31 * DAY,
    ]);
    await runLifecycle(f.env);
    await runLifecycle(f.env);
    expect(emails(f)).toEqual(["beta_ending"]);
    await runLifecycle(f.env, f.now + 25 * DAY);
    expect(emails(f)).toEqual(["beta_ending", "beta_final_week"]);
    expect((await accountAccess(f.env, "account")).writable).toBe(1);
  });

  test("after the end, grace and deletion count from the announced date, not the old trial", async () => {
    const f = fixture();
    startBeta(f);
    ageTrial(f, 300);
    forceEnd(f, f.now - 2 * DAY);
    const ended = await accountAccess(f.env, "account");
    expect(ended).toMatchObject({
      on_beta: 0,
      writable: 0,
      public_delivery: 1,
      access_until: f.now - 2 * DAY,
    });
    await runLifecycle(f.env);
    expect(f.sql.query("SELECT COUNT(*) AS n FROM projects").get()).toEqual({
      n: 2,
    });
    forceEnd(f, f.now - 91 * DAY);
    await runLifecycle(f.env);
    expect(f.sql.query("SELECT COUNT(*) AS n FROM projects").get()).toEqual({
      n: 0,
    });
    expect((await accountAccess(f.env, "account")).purged_at).not.toBeNull();
  });
});

describe("open signup", () => {
  test("accepts strangers, pauses at the account cap, and still admits invited clients", async () => {
    const f = fixture();
    f.env.SIGNUP_MODE = "open";
    const accepted = await signUp(f, "stranger@example.com");
    expect(accepted.status).not.toBe(403);
    f.env.SIGNUP_LIMIT = "1";
    const full = await signUp(f, "late@example.com");
    expect(full.status).toBe(403);
    expect(((await full.json()) as any).code).toBe("BETA_FULL");
    f.sql.run(
      "INSERT INTO invitations(id,project_id,email,role,token,invited_by,expires_at) VALUES('i','p1','client@example.com','writer','tok','owner',?)",
      [f.now + 1000],
    );
    expect((await signUp(f, "client@example.com")).status).not.toBe(403);
  });
});

test("unlisted plans cannot be bought through checkout", async () => {
  const f = fixture();
  await expect(checkout(f.env, "account", "growth", "month")).rejects.toThrow(
    "Contact us to arrange this plan",
  );
});
