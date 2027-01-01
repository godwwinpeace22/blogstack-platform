-- New public catalog: Site ($29) and Agency ($99). Plan IDs are unchanged, so
-- existing foreign keys and payment records stay valid. 'growth' is no longer
-- sold; operators can still assign it for individually arranged accounts.
UPDATE launch_plans SET max_blogs=1,max_people=5,storage_bytes=10000000000,ai_credits=100,link_checks=2500,analytics_days=365 WHERE id='solo';
UPDATE launch_plans SET max_blogs=10,max_people=50,storage_bytes=100000000000,ai_credits=500,link_checks=25000,analytics_days=365 WHERE id='studio';
UPDATE launch_plans SET max_blogs=NULL,max_people=200,storage_bytes=500000000000,ai_credits=2000,link_checks=100000,analytics_days=365 WHERE id='growth';

-- Founding beta. Off by default, so new installations and self-hosters are
-- unaffected. While it runs, unpaid hosted accounts never expire. Resource
-- budgets are capped separately because nobody is paying for them yet.
ALTER TABLE deployment_settings ADD COLUMN beta INTEGER NOT NULL DEFAULT 0 CHECK(beta IN (0,1));
-- NULL means no end date has been announced.
ALTER TABLE deployment_settings ADD COLUMN beta_ends_at INTEGER;
ALTER TABLE deployment_settings ADD COLUMN beta_storage_bytes INTEGER NOT NULL DEFAULT 5000000000 CHECK(beta_storage_bytes>0);
ALTER TABLE deployment_settings ADD COLUMN beta_ai_credits INTEGER NOT NULL DEFAULT 100 CHECK(beta_ai_credits>=0);
ALTER TABLE deployment_settings ADD COLUMN beta_link_checks INTEGER NOT NULL DEFAULT 2500 CHECK(beta_link_checks>=0);

-- Turning the flag off directly would expire every beta account at once, using
-- trial dates that may be months old. Ending the beta must go through an
-- announced date at least 30 days away.
CREATE TRIGGER beta_requires_notice BEFORE UPDATE OF beta,beta_ends_at ON deployment_settings BEGIN
 SELECT CASE WHEN OLD.beta=1 AND NEW.beta=0 THEN RAISE(ABORT,'BETA_NEEDS_END_DATE') END;
 SELECT CASE WHEN NEW.beta=1 AND NEW.beta_ends_at IS NOT NULL AND NEW.beta_ends_at IS NOT OLD.beta_ends_at
  AND NEW.beta_ends_at<unixepoch()+2592000 THEN RAISE(ABORT,'BETA_NEEDS_30_DAYS_NOTICE') END;
 SELECT CASE WHEN OLD.beta=1 AND OLD.beta_ends_at IS NOT NULL AND OLD.beta_ends_at<=unixepoch()
  AND NEW.beta_ends_at IS NOT OLD.beta_ends_at THEN RAISE(ABORT,'BETA_ALREADY_ENDED') END;
END;

DROP VIEW account_access;
CREATE VIEW account_access AS
 SELECT b.*,
 CASE WHEN d.mode='self_hosted' THEN d.max_blogs
   WHEN p.max_blogs IS NOT NULL AND (l.max_blogs IS NULL OR p.max_blogs<l.max_blogs) THEN p.max_blogs ELSE l.max_blogs END AS max_blogs,
 CASE WHEN d.mode='self_hosted' THEN d.max_people ELSE MIN(l.max_people,COALESCE(p.max_people,l.max_people)) END AS max_people,
 CASE WHEN d.mode='self_hosted' THEN d.storage_bytes
   WHEN b.on_beta=1 THEN MIN(l.storage_bytes,COALESCE(p.storage_bytes,l.storage_bytes),d.beta_storage_bytes)
   ELSE MIN(l.storage_bytes,COALESCE(p.storage_bytes,l.storage_bytes)) END AS storage_bytes,
 CASE WHEN d.mode='self_hosted' THEN d.ai_credits WHEN b.on_beta=1 THEN MIN(l.ai_credits,d.beta_ai_credits) ELSE l.ai_credits END AS ai_credits,
 CASE WHEN d.mode='self_hosted' THEN d.link_checks WHEN b.on_beta=1 THEN MIN(l.link_checks,d.beta_link_checks) ELSE l.link_checks END AS link_checks,
 CASE WHEN d.mode='self_hosted' THEN d.analytics_days ELSE l.analytics_days END AS analytics_days,
 CASE WHEN d.mode='self_hosted' THEN d.max_posts ELSE 1000 END AS max_posts,
 CASE WHEN d.mode='self_hosted' THEN d.audit_days WHEN b.plan='solo' OR b.on_beta=1 THEN 7 ELSE 1 END AS audit_days,
 d.mode='self_hosted' AS self_hosted,
 CASE WHEN d.mode='self_hosted' OR b.internal_access=1 OR (b.on_beta=1 AND d.beta_ends_at IS NULL) THEN 0 ELSE b.covered_until END AS access_until,
 b.purged_at IS NULL AND (d.mode='self_hosted' OR b.internal_access=1 OR b.on_beta=1 OR b.covered_until>unixepoch()) AS writable,
 b.purged_at IS NULL AND (d.mode='self_hosted' OR b.internal_access=1 OR b.on_beta=1 OR b.covered_until+2592000>unixepoch()) AS public_delivery
 FROM (
  SELECT a.*,
  s.mode='hosted' AND s.beta=1 AND (s.beta_ends_at IS NULL OR s.beta_ends_at>unixepoch())
   AND a.internal_access=0 AND COALESCE(a.paid_through,0)<=unixepoch() AS on_beta,
  -- After the beta ends its announced date still anchors the grace and
  -- retention periods, but only for accounts that took part.
  MAX(COALESCE(a.paid_through,0),COALESCE(a.trial_ends_at,0),
   CASE WHEN s.mode='hosted' AND s.beta=1 AND s.beta_ends_at IS NOT NULL AND a.trial_started_at IS NOT NULL
    AND a.trial_started_at<s.beta_ends_at THEN s.beta_ends_at ELSE 0 END) AS covered_until,
  s.beta_ends_at AS beta_ends_at
  FROM account_billing a CROSS JOIN deployment_settings s
 ) b JOIN launch_plans l ON l.id=b.plan
 LEFT JOIN launch_plans p ON p.id=b.pending_plan CROSS JOIN deployment_settings d;
