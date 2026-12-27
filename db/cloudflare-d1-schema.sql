-- RunPlay Wave 1 + 2. Cloudflare D1 / SQLite.
-- Apply only to a new database: wrangler d1 execute <DB_NAME> --file=cloudflare-d1-schema.sql
-- D1 enforces foreign keys. The Worker must enforce authentication, moderation,
-- rate limits, and subscription checks; SQL constraints do not replace API authorization.
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS recipes (
  id TEXT PRIMARY KEY NOT NULL,
  section TEXT NOT NULL CHECK (section IN ('models','skills','marketing','trading','community')),
  category TEXT NOT NULL,
  title TEXT NOT NULL,
  summary TEXT NOT NULL DEFAULT '',
  provider TEXT NOT NULL,
  source_id TEXT NOT NULL,
  source_url TEXT NOT NULL UNIQUE CHECK (source_url LIKE 'https://%'),
  published_at TEXT NOT NULL,
  fetched_at TEXT NOT NULL,
  freshness TEXT NOT NULL DEFAULT 'live' CHECK (freshness IN ('live','stale')),
  metrics_json TEXT NOT NULL DEFAULT '{}' CHECK (json_valid(metrics_json)),
  ranking_score REAL,
  recipe_json TEXT NOT NULL CHECK (json_valid(recipe_json)),
  skill_md TEXT NOT NULL DEFAULT '',
  access_tier TEXT NOT NULL DEFAULT 'free' CHECK (access_tier IN ('free','pro')),
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','published','archived')),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS idx_recipes_latest ON recipes(status, section, published_at DESC);
CREATE INDEX IF NOT EXISTS idx_recipes_rank ON recipes(status, category, ranking_score DESC);
CREATE INDEX IF NOT EXISTS idx_recipes_source ON recipes(source_id);

CREATE TABLE IF NOT EXISTS articles (
  id TEXT PRIMARY KEY NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  category TEXT NOT NULL,
  title_en TEXT NOT NULL,
  title_zh_tw TEXT NOT NULL,
  summary_en TEXT NOT NULL DEFAULT '',
  summary_zh_tw TEXT NOT NULL DEFAULT '',
  content_en TEXT NOT NULL,
  content_zh_tw TEXT NOT NULL,
  recipe_ids_json TEXT NOT NULL DEFAULT '[]' CHECK (json_valid(recipe_ids_json) AND json_type(recipe_ids_json) = 'array'),
  sources_json TEXT NOT NULL CHECK (json_valid(sources_json) AND json_type(sources_json) = 'array'),
  cost_json TEXT NOT NULL DEFAULT '{}' CHECK (json_valid(cost_json)),
  skill_md_en TEXT NOT NULL DEFAULT '',
  skill_md_zh_tw TEXT NOT NULL DEFAULT '',
  access_tier TEXT NOT NULL DEFAULT 'free' CHECK (access_tier IN ('free','pro')),
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','published','archived')),
  published_at TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS idx_articles_latest ON articles(status, published_at DESC);
CREATE INDEX IF NOT EXISTS idx_articles_category ON articles(status, category, published_at DESC);

-- Exactly one target per reaction/comment. User IDs come from the Worker's authenticated identity.
CREATE TABLE IF NOT EXISTS reactions (
  id INTEGER PRIMARY KEY,
  user_id TEXT NOT NULL,
  recipe_id TEXT REFERENCES recipes(id) ON DELETE CASCADE,
  article_id TEXT REFERENCES articles(id) ON DELETE CASCADE,
  reaction TEXT NOT NULL CHECK (reaction IN ('useful','like','insightful','tried')),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  CHECK ((recipe_id IS NOT NULL) + (article_id IS NOT NULL) = 1)
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_reactions_recipe_user ON reactions(recipe_id,user_id,reaction) WHERE recipe_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS idx_reactions_article_user ON reactions(article_id,user_id,reaction) WHERE article_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS comments (
  id TEXT PRIMARY KEY NOT NULL,
  user_id TEXT NOT NULL,
  recipe_id TEXT REFERENCES recipes(id) ON DELETE CASCADE,
  article_id TEXT REFERENCES articles(id) ON DELETE CASCADE,
  parent_id TEXT REFERENCES comments(id) ON DELETE CASCADE,
  body TEXT NOT NULL CHECK (length(trim(body)) BETWEEN 1 AND 4000),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected','deleted')),
  moderated_by TEXT,
  moderated_at TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  CHECK ((recipe_id IS NOT NULL) + (article_id IS NOT NULL) = 1)
);
CREATE INDEX IF NOT EXISTS idx_comments_recipe ON comments(recipe_id,status,created_at);
CREATE INDEX IF NOT EXISTS idx_comments_article ON comments(article_id,status,created_at);
CREATE INDEX IF NOT EXISTS idx_comments_parent ON comments(parent_id);
CREATE INDEX IF NOT EXISTS idx_comments_moderation ON comments(status,created_at);

CREATE TABLE IF NOT EXISTS submissions (
  id TEXT PRIMARY KEY NOT NULL,
  user_id TEXT NOT NULL,
  title TEXT NOT NULL CHECK (length(trim(title)) BETWEEN 1 AND 300),
  description TEXT NOT NULL CHECK (length(trim(description)) BETWEEN 1 AND 10000),
  source_url TEXT NOT NULL CHECK (source_url LIKE 'https://%'),
  category TEXT NOT NULL,
  payload_json TEXT NOT NULL DEFAULT '{}' CHECK (json_valid(payload_json)),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected')),
  reviewed_by TEXT,
  review_note TEXT,
  reviewed_at TEXT,
  recipe_id TEXT REFERENCES recipes(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  UNIQUE(user_id,source_url)
);
CREATE INDEX IF NOT EXISTS idx_submissions_queue ON submissions(status,created_at);
CREATE INDEX IF NOT EXISTS idx_submissions_recipe ON submissions(recipe_id);

-- Store only a SHA-256 hash of a high-entropy random key. Return the plaintext key once.
-- The Worker must update subscription state from verified payment webhooks.
CREATE TABLE IF NOT EXISTS mcp_keys (
  id TEXT PRIMARY KEY NOT NULL,
  user_id TEXT NOT NULL,
  key_hash TEXT NOT NULL UNIQUE CHECK (length(key_hash) = 64 AND key_hash NOT GLOB '*[^0-9a-f]*'),
  key_prefix TEXT NOT NULL,
  label TEXT NOT NULL DEFAULT '',
  plan TEXT NOT NULL DEFAULT 'free' CHECK (plan IN ('free','pro')),
  scopes_json TEXT NOT NULL DEFAULT '["read"]' CHECK (json_valid(scopes_json) AND json_type(scopes_json) = 'array'),
  billing_provider TEXT CHECK (billing_provider IS NULL OR billing_provider IN ('polar','paddle')),
  billing_customer_id TEXT,
  billing_subscription_id TEXT,
  subscription_status TEXT NOT NULL DEFAULT 'inactive' CHECK (subscription_status IN ('inactive','trialing','active','past_due','canceled','expired')),
  current_period_end TEXT,
  monthly_quota INTEGER NOT NULL DEFAULT 100 CHECK (monthly_quota >= 0),
  usage_month TEXT NOT NULL DEFAULT (strftime('%Y-%m','now')),
  usage_count INTEGER NOT NULL DEFAULT 0 CHECK (usage_count >= 0),
  last_used_at TEXT,
  expires_at TEXT,
  revoked_at TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS idx_mcp_keys_user ON mcp_keys(user_id);
CREATE INDEX IF NOT EXISTS idx_mcp_keys_subscription ON mcp_keys(billing_provider,billing_subscription_id);
