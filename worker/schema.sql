-- 启东 · 江浙沪软件招标雷达 Cloudflare D1 数据库初始化脚本

CREATE TABLE IF NOT EXISTS users (
  username TEXT PRIMARY KEY,
  password_hash TEXT NOT NULL,
  is_default INTEGER NOT NULL DEFAULT 1,
  failed_attempts INTEGER NOT NULL DEFAULT 0,
  locked_until INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS team_leads (
  tender_id TEXT PRIMARY KEY,
  status TEXT NOT NULL DEFAULT '',
  owner TEXT NOT NULL DEFAULT '',
  note TEXT NOT NULL DEFAULT '',
  updated_by TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS user_prefs (
  username TEXT PRIMARY KEY,
  profile_json TEXT NOT NULL DEFAULT '{}',
  watchwords_json TEXT NOT NULL DEFAULT '[]',
  read_changes_json TEXT NOT NULL DEFAULT '[]',
  updated_at TEXT NOT NULL
);

-- 初始化两个团队账号（初始密码加盐 SHA-256 摘要，不存明文）
INSERT OR IGNORE INTO users (username, password_hash, is_default, failed_attempts, locked_until, updated_at) VALUES
  ('yff', '96c891a02de9a4ad95cddbf70d608e6e119fa8e13c9d1d8b9ae674110b4a278c', 1, 0, 0, '2026-12-19T00:00:00Z'),
  ('nzy', 'fbb7d949176f4737149072818ba875271e14d0a8801c78fcb09e605c1ff1d987', 1, 0, 0, '2026-12-19T00:00:00Z');
