/**
 * 启东 · 江浙沪软件招标雷达 Cloudflare Worker 云端 API
 * 功能：服务端鉴权（SHA-256 + HMAC-SHA256 Token）、跨设备改密、双人实时跟进协作与偏好同步。
 */

const SALT_PREFIX = 'jzh_radar_v1:';
const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_MS = 15 * 1000;
const REMEMBER_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const SESSION_TTL_MS = 12 * 60 * 60 * 1000;

const ALLOWED_STATUS = new Set(['', 'starred', 'bidding', 'contacted', 'submitted', 'ignored']);
const ALLOWED_OWNERS = new Set(['', 'yff', 'nzy', 'both']);

const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder();

function isAllowedOrigin(origin) {
  if (!origin) return false;
  if (origin === 'https://mjlandyff.github.io') return true;
  if (/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)) return true;
  return false;
}

function buildCorsHeaders(request) {
  const origin = request.headers.get('Origin') || '';
  const headers = {
    'Vary': 'Origin',
    'Access-Control-Allow-Methods': 'GET, POST, PUT, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Max-Age': '86400'
  };
  if (isAllowedOrigin(origin)) {
    headers['Access-Control-Allow-Origin'] = origin;
  }
  return headers;
}

function jsonResponse(request, data, status = 200) {
  const headers = {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    ...buildCorsHeaders(request)
  };
  return new Response(JSON.stringify(data), { status, headers });
}

function logEvent(level, event, detail) {
  const payload = {
    ts: new Date().toISOString(),
    level,
    event,
    ...(detail || {})
  };
  if (level === 'error') {
    console.error(JSON.stringify(payload));
  } else {
    console.log(JSON.stringify(payload));
  }
}

function bytesToHex(bytes) {
  let out = '';
  for (let i = 0; i < bytes.length; i++) {
    out += bytes[i].toString(16).padStart(2, '0');
  }
  return out;
}

function hexToBytes(hex) {
  if (typeof hex !== 'string' || hex.length % 2 !== 0) return new Uint8Array(0);
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i++) {
    const val = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
    if (Number.isNaN(val)) return new Uint8Array(0);
    out[i] = val;
  }
  return out;
}

function bytesToBase64Url(bytes) {
  let bin = '';
  for (let i = 0; i < bytes.length; i++) {
    bin += String.fromCharCode(bytes[i]);
  }
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlToBytes(str) {
  const padded = str.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (padded.length % 4)) % 4;
  const bin = atob(padded + '='.repeat(padLen));
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    out[i] = bin.charCodeAt(i);
  }
  return out;
}

function timingSafeEqualBytes(a, b) {
  if (!(a instanceof Uint8Array) || !(b instanceof Uint8Array) || a.length !== b.length) {
    return false;
  }
  if (typeof crypto.subtle.timingSafeEqual === 'function') {
    return crypto.subtle.timingSafeEqual(a, b);
  }
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a[i] ^ b[i];
  }
  return diff === 0;
}

async function sha256Hex(str) {
  const digest = await crypto.subtle.digest('SHA-256', textEncoder.encode(String(str)));
  return bytesToHex(new Uint8Array(digest));
}

async function hashPassword(username, password) {
  return sha256Hex(SALT_PREFIX + String(username).trim().toLowerCase() + ':' + String(password));
}

async function importHmacKey(secret) {
  return crypto.subtle.importKey(
    'raw',
    textEncoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
}

async function signToken(username, remember, secret) {
  if (!secret || typeof secret !== 'string') {
    throw new Error('AUTH_SIGNING_SECRET missing');
  }
  const nowMs = Date.now();
  const ttl = remember ? REMEMBER_TTL_MS : SESSION_TTL_MS;
  const expiresAt = nowMs + ttl;
  const payload = {
    u: String(username).toLowerCase(),
    iat: nowMs,
    exp: expiresAt
  };
  const payloadB64 = bytesToBase64Url(textEncoder.encode(JSON.stringify(payload)));
  const key = await importHmacKey(secret);
  const sigBuf = await crypto.subtle.sign('HMAC', key, textEncoder.encode(payloadB64));
  const sigB64 = bytesToBase64Url(new Uint8Array(sigBuf));
  return {
    token: `${payloadB64}.${sigB64}`,
    expiresAt
  };
}

async function verifyToken(request, env) {
  const authHeader = request.headers.get('Authorization') || '';
  if (!authHeader.startsWith('Bearer ')) {
    return { ok: false, error: '未登录或缺少凭证' };
  }
  const token = authHeader.slice(7).trim();
  const parts = token.split('.');
  if (parts.length !== 2 || !parts[0] || !parts[1]) {
    return { ok: false, error: '凭证格式无效' };
  }
  const secret = env.AUTH_SIGNING_SECRET;
  if (!secret) {
    return { ok: false, error: '服务端签名密钥未配置' };
  }
  try {
    const key = await importHmacKey(secret);
    const expectedBuf = await crypto.subtle.sign('HMAC', key, textEncoder.encode(parts[0]));
    const actualBytes = base64UrlToBytes(parts[1]);
    if (!timingSafeEqualBytes(new Uint8Array(expectedBuf), actualBytes)) {
      return { ok: false, error: '凭证校验失败' };
    }
    const payloadJson = textDecoder.decode(base64UrlToBytes(parts[0]));
    const payload = JSON.parse(payloadJson);
    if (!payload || typeof payload.u !== 'string' || typeof payload.exp !== 'number') {
      return { ok: false, error: '凭证载荷无效' };
    }
    if (Date.now() > payload.exp) {
      return { ok: false, error: '登录已过期，请重新登录' };
    }
    return { ok: true, username: payload.u.toLowerCase(), expiresAt: payload.exp };
  } catch {
    return { ok: false, error: '凭证解析失败' };
  }
}

async function readJsonBody(request, maxBytes = 65536) {
  const contentLength = Number(request.headers.get('Content-Length') || '0');
  if (contentLength > maxBytes) {
    return { ok: false, status: 413, error: '请求体过大' };
  }
  try {
    const raw = await request.text();
    if (raw.length > maxBytes) {
      return { ok: false, status: 413, error: '请求体过大' };
    }
    const data = raw ? JSON.parse(raw) : {};
    if (!data || typeof data !== 'object' || Array.isArray(data)) {
      return { ok: false, status: 400, error: '请求体必须为 JSON 对象' };
    }
    return { ok: true, data };
  } catch {
    return { ok: false, status: 400, error: 'JSON 解析失败' };
  }
}

function safeJsonParse(raw, fallback) {
  if (!raw || typeof raw !== 'string') return fallback;
  try {
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

async function handleHealth(request, env) {
  try {
    await env.DB.prepare('SELECT 1 AS ok').first();
    return jsonResponse(request, {
      ok: true,
      service: 'jzh-tenders-api',
      db: 'ok',
      time: new Date().toISOString()
    });
  } catch (err) {
    logEvent('error', 'health_db_fail', { message: String(err) });
    return jsonResponse(request, { ok: false, service: 'jzh-tenders-api', db: 'error' }, 500);
  }
}

async function handleLogin(request, env) {
  const body = await readJsonBody(request, 8192);
  if (!body.ok) {
    return jsonResponse(request, { ok: false, error: body.error }, body.status);
  }
  const username = String(body.data.username || '').trim().toLowerCase();
  const password = String(body.data.password || '');
  const remember = Boolean(body.data.remember);

  if (!username || !password) {
    return jsonResponse(request, { ok: false, error: '请输入账号和密码' }, 400);
  }

  const user = await env.DB.prepare(
    'SELECT username, password_hash, is_default, failed_attempts, locked_until FROM users WHERE username = ?'
  ).bind(username).first();

  if (!user) {
    return jsonResponse(request, { ok: false, error: '账号或密码不正确' }, 401);
  }

  const nowMs = Date.now();
  const lockedUntil = Number(user.locked_until) || 0;
  if (lockedUntil > nowMs) {
    const waitSec = Math.max(1, Math.ceil((lockedUntil - nowMs) / 1000));
    return jsonResponse(request, { ok: false, error: `失败次数过多，请 ${waitSec} 秒后重试` }, 429);
  }

  const candidateHex = await hashPassword(username, password);
  const okPwd = timingSafeEqualBytes(hexToBytes(candidateHex), hexToBytes(user.password_hash));

  if (!okPwd) {
    const nextFails = (lockedUntil > 0 && lockedUntil <= nowMs) ? 1 : (Number(user.failed_attempts) || 0) + 1;
    let nextLock = 0;
    let msg = '账号或密码不正确';
    if (nextFails >= MAX_FAILED_ATTEMPTS) {
      nextLock = nowMs + LOCKOUT_MS;
      msg = '连续失败 5 次，账号已临时锁定 15 秒';
    }
    await env.DB.prepare(
      'UPDATE users SET failed_attempts = ?, locked_until = ?, updated_at = ? WHERE username = ?'
    ).bind(nextFails >= MAX_FAILED_ATTEMPTS ? 0 : nextFails, nextLock, new Date().toISOString(), username).run();

    logEvent('warn', 'login_failed', { username, nextFails, locked: nextLock > 0 });
    return jsonResponse(request, { ok: false, error: msg }, 401);
  }

  await env.DB.prepare(
    'UPDATE users SET failed_attempts = 0, locked_until = 0 WHERE username = ?'
  ).bind(username).run();

  const { token, expiresAt } = await signToken(username, remember, env.AUTH_SIGNING_SECRET);
  logEvent('info', 'login_ok', { username, remember });
  return jsonResponse(request, {
    ok: true,
    token,
    username,
    isDefaultPassword: Number(user.is_default) === 1,
    expiresAt
  });
}

async function handleMe(request, env) {
  const auth = await verifyToken(request, env);
  if (!auth.ok) {
    return jsonResponse(request, { ok: false, error: auth.error }, 401);
  }
  const user = await env.DB.prepare(
    'SELECT username, is_default FROM users WHERE username = ?'
  ).bind(auth.username).first();
  if (!user) {
    return jsonResponse(request, { ok: false, error: '账号不存在' }, 401);
  }
  return jsonResponse(request, {
    ok: true,
    username: user.username,
    isDefaultPassword: Number(user.is_default) === 1,
    expiresAt: auth.expiresAt
  });
}

async function handleChangePassword(request, env) {
  const auth = await verifyToken(request, env);
  if (!auth.ok) {
    return jsonResponse(request, { ok: false, error: auth.error }, 401);
  }
  const body = await readJsonBody(request, 8192);
  if (!body.ok) {
    return jsonResponse(request, { ok: false, error: body.error }, body.status);
  }
  const currentPassword = String(body.data.currentPassword || '');
  const newPassword = String(body.data.newPassword || '');
  const confirmPassword = body.data.confirmPassword !== undefined ? String(body.data.confirmPassword) : newPassword;

  if (!currentPassword || !newPassword) {
    return jsonResponse(request, { ok: false, error: '请输入当前密码和新密码' }, 400);
  }
  if (newPassword.length < 6 || newPassword.length > 64) {
    return jsonResponse(request, { ok: false, error: '新密码长度需在 6~64 位之间' }, 400);
  }
  if (newPassword !== confirmPassword) {
    return jsonResponse(request, { ok: false, error: '两次输入的新密码不一致' }, 400);
  }
  if (newPassword === currentPassword) {
    return jsonResponse(request, { ok: false, error: '新密码不能与当前密码相同' }, 400);
  }

  const user = await env.DB.prepare(
    'SELECT password_hash FROM users WHERE username = ?'
  ).bind(auth.username).first();
  if (!user) {
    return jsonResponse(request, { ok: false, error: '账号不存在' }, 404);
  }

  const currentHex = await hashPassword(auth.username, currentPassword);
  if (!timingSafeEqualBytes(hexToBytes(currentHex), hexToBytes(user.password_hash))) {
    return jsonResponse(request, { ok: false, error: '当前密码不正确' }, 400);
  }

  const nextHex = await hashPassword(auth.username, newPassword);
  const nowIso = new Date().toISOString();
  await env.DB.prepare(
    'UPDATE users SET password_hash = ?, is_default = 0, failed_attempts = 0, locked_until = 0, updated_at = ? WHERE username = ?'
  ).bind(nextHex, nowIso, auth.username).run();

  logEvent('info', 'password_changed', { username: auth.username });
  return jsonResponse(request, { ok: true, isDefaultPassword: false, updatedAt: nowIso });
}

async function handleGetCollabState(request, env) {
  const auth = await verifyToken(request, env);
  if (!auth.ok) {
    return jsonResponse(request, { ok: false, error: auth.error }, 401);
  }

  const leadsRes = await env.DB.prepare(
    'SELECT tender_id, status, owner, note, updated_by, updated_at FROM team_leads ORDER BY updated_at DESC'
  ).all();

  const leads = {};
  const rows = leadsRes && Array.isArray(leadsRes.results) ? leadsRes.results : [];
  for (let i = 0; i < rows.length; i++) {
    const r = rows[i];
    leads[r.tender_id] = {
      status: r.status || '',
      owner: r.owner || '',
      note: r.note || '',
      updatedBy: r.updated_by || '',
      updatedAt: r.updated_at || ''
    };
  }

  const prefRow = await env.DB.prepare(
    'SELECT profile_json, watchwords_json, read_changes_json, updated_at FROM user_prefs WHERE username = ?'
  ).bind(auth.username).first();

  const prefs = prefRow
    ? {
        profile: safeJsonParse(prefRow.profile_json, null),
        watchwords: safeJsonParse(prefRow.watchwords_json, null),
        readChanges: safeJsonParse(prefRow.read_changes_json, null),
        updatedAt: prefRow.updated_at || ''
      }
    : null;

  return jsonResponse(request, {
    ok: true,
    leads,
    prefs,
    serverTime: new Date().toISOString()
  });
}

async function handlePutLead(request, env, rawTenderId) {
  const auth = await verifyToken(request, env);
  if (!auth.ok) {
    return jsonResponse(request, { ok: false, error: auth.error }, 401);
  }
  const tenderId = decodeURIComponent(rawTenderId || '').trim();
  if (!tenderId || tenderId.length > 80) {
    return jsonResponse(request, { ok: false, error: '无效的标讯 ID' }, 400);
  }

  const body = await readJsonBody(request, 16384);
  if (!body.ok) {
    return jsonResponse(request, { ok: false, error: body.error }, body.status);
  }

  const status = String(body.data.status || '').trim();
  const owner = String(body.data.owner || '').trim().toLowerCase();
  const note = String(body.data.note || '').trim();

  if (!ALLOWED_STATUS.has(status)) {
    return jsonResponse(request, { ok: false, error: '不支持的跟进状态' }, 400);
  }
  if (!ALLOWED_OWNERS.has(owner)) {
    return jsonResponse(request, { ok: false, error: '不支持的负责人字段' }, 400);
  }
  if (note.length > 500) {
    return jsonResponse(request, { ok: false, error: '备忘内容最多 500 字' }, 400);
  }

  if (!status && !owner && !note) {
    await env.DB.prepare('DELETE FROM team_leads WHERE tender_id = ?').bind(tenderId).run();
    logEvent('info', 'lead_deleted', { tenderId, by: auth.username });
    return jsonResponse(request, { ok: true, tenderId, lead: null });
  }

  const nowIso = new Date().toISOString();
  await env.DB.prepare(
    `INSERT INTO team_leads (tender_id, status, owner, note, updated_by, updated_at)
     VALUES (?, ?, ?, ?, ?, ?)
     ON CONFLICT(tender_id) DO UPDATE SET
       status = excluded.status,
       owner = excluded.owner,
       note = excluded.note,
       updated_by = excluded.updated_by,
       updated_at = excluded.updated_at`
  ).bind(tenderId, status, owner, note, auth.username, nowIso).run();

  const lead = {
    status,
    owner,
    note,
    updatedBy: auth.username,
    updatedAt: nowIso
  };
  logEvent('info', 'lead_saved', { tenderId, status, owner, by: auth.username });
  return jsonResponse(request, { ok: true, tenderId, lead });
}

async function handlePutPrefs(request, env) {
  const auth = await verifyToken(request, env);
  if (!auth.ok) {
    return jsonResponse(request, { ok: false, error: auth.error }, 401);
  }
  const body = await readJsonBody(request, 32768);
  if (!body.ok) {
    return jsonResponse(request, { ok: false, error: body.error }, body.status);
  }

  const profileJson = JSON.stringify(body.data.profile && typeof body.data.profile === 'object' ? body.data.profile : {});
  const watchwordsArr = Array.isArray(body.data.watchwords) ? body.data.watchwords.slice(0, 30).map(x => String(x).slice(0, 30)) : [];
  const readChangesArr = Array.isArray(body.data.readChanges) ? body.data.readChanges.slice(0, 200).map(x => String(x).slice(0, 80)) : [];
  const watchwordsJson = JSON.stringify(watchwordsArr);
  const readChangesJson = JSON.stringify(readChangesArr);
  const nowIso = new Date().toISOString();

  await env.DB.prepare(
    `INSERT INTO user_prefs (username, profile_json, watchwords_json, read_changes_json, updated_at)
     VALUES (?, ?, ?, ?, ?)
     ON CONFLICT(username) DO UPDATE SET
       profile_json = excluded.profile_json,
       watchwords_json = excluded.watchwords_json,
       read_changes_json = excluded.read_changes_json,
       updated_at = excluded.updated_at`
  ).bind(auth.username, profileJson, watchwordsJson, readChangesJson, nowIso).run();

  return jsonResponse(request, { ok: true, updatedAt: nowIso });
}

export default {
  async fetch(request, env) {
    try {
      if (request.method === 'OPTIONS') {
        return new Response(null, { status: 204, headers: buildCorsHeaders(request) });
      }

      const url = new URL(request.url);
      const path = url.pathname;

      if (path === '/api/health' && request.method === 'GET') {
        return handleHealth(request, env);
      }
      if (path === '/api/auth/login' && request.method === 'POST') {
        return handleLogin(request, env);
      }
      if (path === '/api/auth/me' && request.method === 'GET') {
        return handleMe(request, env);
      }
      if (path === '/api/auth/change-password' && request.method === 'POST') {
        return handleChangePassword(request, env);
      }
      if (path === '/api/collab/state' && request.method === 'GET') {
        return handleGetCollabState(request, env);
      }
      if (path.startsWith('/api/collab/leads/') && request.method === 'PUT') {
        const rawId = path.slice('/api/collab/leads/'.length);
        return handlePutLead(request, env, rawId);
      }
      if (path === '/api/collab/prefs' && request.method === 'PUT') {
        return handlePutPrefs(request, env);
      }

      return jsonResponse(request, { ok: false, error: '接口不存在' }, 404);
    } catch (err) {
      logEvent('error', 'unhandled_error', { message: String(err) });
      return jsonResponse(request, { ok: false, error: '云端服务暂时异常，请稍后重试' }, 500);
    }
  }
};
