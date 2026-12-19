/**
 * 启东 · 江浙沪软件招标雷达 (JZH Software Tender Radar)
 * Client-Side Auth Gate & Self-Service Password Management Module
 * Pure-JS FIPS 180-4 SHA-256 so hashing works identically on HTTPS, HTTP, WeChat WebView, and file://.
 */
(function (root) {
  'use strict';

  const SALT_PREFIX = 'jzh_radar_v1:';
  const API_BASE = 'https://tender-api.qdevan.work';
  const API_TIMEOUT_MS = 15000;

  const DEFAULT_USERS = {
    yff: {
      displayName: 'yff',
      defaultHash: '96c891a02de9a4ad95cddbf70d608e6e119fa8e13c9d1d8b9ae674110b4a278c'
    },
    nzy: {
      displayName: 'nzy',
      defaultHash: 'fbb7d949176f4737149072818ba875271e14d0a8801c78fcb09e605c1ff1d987'
    }
  };

  const AUTH_KEYS = {
    PASSWORDS: 'jzh_radar_auth_passwords_v1',
    SESSION: 'jzh_radar_auth_session_v1',
    ATTEMPTS: 'jzh_radar_auth_attempts_v1'
  };

  const MAX_FAILED_ATTEMPTS = 5;
  const LOCKOUT_DURATION_MS = 15 * 1000;
  const REMEMBER_TTL_MS = 7 * 24 * 60 * 60 * 1000;
  const SESSION_TTL_MS = 12 * 60 * 60 * 1000;

  /* ==========================================================================
     1. PURE-JS FIPS 180-4 SHA-256
     ========================================================================== */

  const K = [
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
  ];

  function utf8ToBytes(str) {
    const s = String(str);
    if (typeof TextEncoder !== 'undefined') {
      return Array.from(new TextEncoder().encode(s));
    }
    const bytes = [];
    for (let i = 0; i < s.length; i++) {
      let code = s.charCodeAt(i);
      if (code < 0x80) {
        bytes.push(code);
      } else if (code < 0x800) {
        bytes.push(0xc0 | (code >> 6), 0x80 | (code & 0x3f));
      } else if (code >= 0xd800 && code <= 0xdbff && i + 1 < s.length) {
        const next = s.charCodeAt(++i);
        const cp = 0x10000 + (((code & 0x3ff) << 10) | (next & 0x3ff));
        bytes.push(
          0xf0 | (cp >> 18),
          0x80 | ((cp >> 12) & 0x3f),
          0x80 | ((cp >> 6) & 0x3f),
          0x80 | (cp & 0x3f)
        );
      } else {
        bytes.push(
          0xe0 | (code >> 12),
          0x80 | ((code >> 6) & 0x3f),
          0x80 | (code & 0x3f)
        );
      }
    }
    return bytes;
  }

  function rotr(x, n) {
    return (x >>> n) | (x << (32 - n));
  }

  function sha256Hex(str) {
    const bytes = utf8ToBytes(str);
    const bitLen = bytes.length * 8;

    bytes.push(0x80);
    while ((bytes.length % 64) !== 56) {
      bytes.push(0x00);
    }

    const highBits = Math.floor(bitLen / 0x100000000);
    const lowBits = bitLen >>> 0;
    bytes.push(
      (highBits >>> 24) & 0xff, (highBits >>> 16) & 0xff, (highBits >>> 8) & 0xff, highBits & 0xff,
      (lowBits >>> 24) & 0xff, (lowBits >>> 16) & 0xff, (lowBits >>> 8) & 0xff, lowBits & 0xff
    );

    let h0 = 0x6a09e667;
    let h1 = 0xbb67ae85;
    let h2 = 0x3c6ef372;
    let h3 = 0xa54ff53a;
    let h4 = 0x510e527f;
    let h5 = 0x9b05688c;
    let h6 = 0x1f83d9ab;
    let h7 = 0x5be0cd19;

    const w = new Array(64);

    for (let offset = 0; offset < bytes.length; offset += 64) {
      for (let i = 0; i < 16; i++) {
        const j = offset + i * 4;
        w[i] = ((bytes[j] << 24) | (bytes[j + 1] << 16) | (bytes[j + 2] << 8) | bytes[j + 3]) >>> 0;
      }
      for (let i = 16; i < 64; i++) {
        const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
        const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
        w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
      }

      let a = h0, b = h1, c = h2, d = h3, e = h4, f = h5, g = h6, h = h7;

      for (let i = 0; i < 64; i++) {
        const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
        const ch = (e & f) ^ ((~e) & g);
        const temp1 = (h + S1 + ch + K[i] + w[i]) >>> 0;
        const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
        const maj = (a & b) ^ (a & c) ^ (b & c);
        const temp2 = (S0 + maj) >>> 0;

        h = g;
        g = f;
        f = e;
        e = (d + temp1) >>> 0;
        d = c;
        c = b;
        b = a;
        a = (temp1 + temp2) >>> 0;
      }

      h0 = (h0 + a) >>> 0;
      h1 = (h1 + b) >>> 0;
      h2 = (h2 + c) >>> 0;
      h3 = (h3 + d) >>> 0;
      h4 = (h4 + e) >>> 0;
      h5 = (h5 + f) >>> 0;
      h6 = (h6 + g) >>> 0;
      h7 = (h7 + h) >>> 0;
    }

    const digest = [h0, h1, h2, h3, h4, h5, h6, h7];
    let hex = '';
    for (let i = 0; i < digest.length; i++) {
      hex += ('00000000' + digest[i].toString(16)).slice(-8);
    }
    return hex;
  }

  /* ==========================================================================
     2. STORAGE HELPERS
     ========================================================================== */

  function getLocalStore() {
    try {
      return root.localStorage || null;
    } catch (_) {
      return null;
    }
  }

  function getSessionStore() {
    try {
      return root.sessionStorage || null;
    } catch (_) {
      return null;
    }
  }

  function safeParse(raw, fallback) {
    if (!raw) return fallback;
    try {
      return JSON.parse(raw);
    } catch (_) {
      return fallback;
    }
  }

  function readOverrides() {
    const ls = getLocalStore();
    if (!ls) return {};
    const parsed = safeParse(ls.getItem(AUTH_KEYS.PASSWORDS), {});
    return parsed && typeof parsed === 'object' ? parsed : {};
  }

  function writeOverrides(map) {
    const ls = getLocalStore();
    if (!ls) return false;
    try {
      ls.setItem(AUTH_KEYS.PASSWORDS, JSON.stringify(map));
      return true;
    } catch (_) {
      return false;
    }
  }

  function readAttempts() {
    const ss = getSessionStore();
    if (!ss) return { count: 0, lockUntil: 0 };
    const parsed = safeParse(ss.getItem(AUTH_KEYS.ATTEMPTS), null);
    if (!parsed || typeof parsed !== 'object') {
      return { count: 0, lockUntil: 0 };
    }
    return {
      count: Number(parsed.count) || 0,
      lockUntil: Number(parsed.lockUntil) || 0
    };
  }

  function writeAttempts(obj) {
    const ss = getSessionStore();
    if (!ss) return;
    try {
      ss.setItem(AUTH_KEYS.ATTEMPTS, JSON.stringify(obj));
    } catch (_) {}
  }

  function clearAttempts() {
    const ss = getSessionStore();
    if (!ss) return;
    try {
      ss.removeItem(AUTH_KEYS.ATTEMPTS);
    } catch (_) {}
  }

  /* ==========================================================================
     3. PUBLIC AUTH API
     ========================================================================== */

  function normalizeUsername(raw) {
    return String(raw || '').trim().toLowerCase();
  }

  function hashPassword(username, password) {
    return sha256Hex(SALT_PREFIX + normalizeUsername(username) + ':' + String(password));
  }

  function getEffectiveHash(username) {
    const u = normalizeUsername(username);
    const baseUser = DEFAULT_USERS[u];
    if (!baseUser) return null;
    const overrides = readOverrides();
    if (overrides[u] && typeof overrides[u].hash === 'string' && overrides[u].hash.length === 64) {
      return overrides[u].hash;
    }
    return baseUser.defaultHash;
  }

  function isUsingDefaultPassword(username) {
    const u = normalizeUsername(username);
    const baseUser = DEFAULT_USERS[u];
    if (!baseUser) return false;
    return getEffectiveHash(u) === baseUser.defaultHash;
  }

  function getSession() {
    const ss = getSessionStore();
    const ls = getLocalStore();
    const sources = [
      { store: ss, key: AUTH_KEYS.SESSION },
      { store: ls, key: AUTH_KEYS.SESSION }
    ];

    const now = Date.now();
    for (let i = 0; i < sources.length; i++) {
      const store = sources[i].store;
      if (!store) continue;
      const raw = store.getItem(sources[i].key);
      if (!raw) continue;
      const session = safeParse(raw, null);
      if (
        session &&
        typeof session.username === 'string' &&
        DEFAULT_USERS[normalizeUsername(session.username)] &&
        Number(session.expiresAt) > now
      ) {
        return {
          username: normalizeUsername(session.username),
          remember: !!session.remember,
          loginAt: Number(session.loginAt) || now,
          expiresAt: Number(session.expiresAt),
          token: typeof session.token === 'string' ? session.token : '',
          cloud: Boolean(session.cloud && session.token),
          isDefaultPassword: Boolean(session.isDefaultPassword)
        };
      }
      try {
        store.removeItem(sources[i].key);
      } catch (_) {}
    }
    return null;
  }

  function login(rawUsername, password, remember) {
    const now = Date.now();
    const attempts = readAttempts();
    if (attempts.lockUntil > now) {
      const secs = Math.max(1, Math.ceil((attempts.lockUntil - now) / 1000));
      return {
        ok: false,
        error: '密码错误次数过多，请 ' + secs + ' 秒后重试',
        cooldownRemaining: secs
      };
    }

    const u = normalizeUsername(rawUsername);
    const pwd = String(password || '');

    if (!u) {
      return { ok: false, error: '请输入登录账号' };
    }
    if (!pwd) {
      return { ok: false, error: '请输入登录密码' };
    }

    const expectedHash = getEffectiveHash(u);
    const actualHash = expectedHash ? hashPassword(u, pwd) : '';

    if (!expectedHash || actualHash !== expectedHash) {
      const nextCount = (attempts.lockUntil && attempts.lockUntil <= now) ? 1 : (attempts.count + 1);
      if (nextCount >= MAX_FAILED_ATTEMPTS) {
        writeAttempts({ count: nextCount, lockUntil: now + LOCKOUT_DURATION_MS });
        return {
          ok: false,
          error: '密码错误次数过多，请 15 秒后重试',
          cooldownRemaining: 15
        };
      }
      writeAttempts({ count: nextCount, lockUntil: 0 });
      return { ok: false, error: '账号或密码错误，请重新输入' };
    }

    clearAttempts();

    const keepLoggedIn = remember !== false;
    const session = {
      username: u,
      remember: keepLoggedIn,
      loginAt: now,
      expiresAt: now + (keepLoggedIn ? REMEMBER_TTL_MS : SESSION_TTL_MS)
    };

    const ls = getLocalStore();
    const ss = getSessionStore();
    try {
      if (keepLoggedIn) {
        if (ls) ls.setItem(AUTH_KEYS.SESSION, JSON.stringify(session));
        if (ss) ss.removeItem(AUTH_KEYS.SESSION);
      } else {
        if (ss) ss.setItem(AUTH_KEYS.SESSION, JSON.stringify(session));
        if (ls) ls.removeItem(AUTH_KEYS.SESSION);
      }
    } catch (_) {}

    return {
      ok: true,
      username: u,
      remember: keepLoggedIn,
      expiresAt: session.expiresAt,
      isDefaultPassword: isUsingDefaultPassword(u)
    };
  }

  function changePassword(username, currentPwd, newPwd, confirmPwd) {
    const u = normalizeUsername(username);
    if (!DEFAULT_USERS[u]) {
      return { ok: false, error: '当前账号状态异常，请重新登录' };
    }

    const cur = String(currentPwd || '');
    const next = String(newPwd || '');
    const confirm = String(confirmPwd || '');

    if (!cur) {
      return { ok: false, error: '请输入当前密码' };
    }
    if (hashPassword(u, cur) !== getEffectiveHash(u)) {
      return { ok: false, error: '当前密码不正确' };
    }
    if (next.length < 6 || next.length > 32 || /\s/.test(next)) {
      return { ok: false, error: '新密码需为 6~32 位字符，且不能包含空格' };
    }
    if (next === cur) {
      return { ok: false, error: '新密码不能与当前密码相同' };
    }
    if (next !== confirm) {
      return { ok: false, error: '两次输入的新密码不一致' };
    }

    const overrides = readOverrides();
    overrides[u] = {
      hash: hashPassword(u, next),
      updatedAt: new Date().toISOString()
    };

    if (!writeOverrides(overrides)) {
      return { ok: false, error: '当前浏览器禁止写入本地存储，无法保存新密码' };
    }

    return { ok: true };
  }

  function logout() {
    const ls = getLocalStore();
    const ss = getSessionStore();
    try { if (ls) ls.removeItem(AUTH_KEYS.SESSION); } catch (_) {}
    try { if (ss) ss.removeItem(AUTH_KEYS.SESSION); } catch (_) {}
  }

  function scopedKey(baseKey, username) {
    const u = normalizeUsername(username);
    return u ? (String(baseKey) + '__' + u) : String(baseKey);
  }

  function writeSession(session) {
    const ls = getLocalStore();
    const ss = getSessionStore();
    try {
      if (session.remember) {
        if (ls) ls.setItem(AUTH_KEYS.SESSION, JSON.stringify(session));
        if (ss) ss.removeItem(AUTH_KEYS.SESSION);
      } else {
        if (ss) ss.setItem(AUTH_KEYS.SESSION, JSON.stringify(session));
        if (ls) ls.removeItem(AUTH_KEYS.SESSION);
      }
    } catch (_) {}
  }

  function canUseCloudApi() {
    if (typeof fetch !== 'function') return false;
    try {
      const proto = root.location && root.location.protocol;
      const host = root.location && root.location.hostname;
      return proto === 'https:' || host === 'localhost' || host === '127.0.0.1';
    } catch (_) {
      return false;
    }
  }

  function getToken() {
    const s = getSession();
    return s && s.token ? s.token : '';
  }

  function isCloudMode() {
    const s = getSession();
    return Boolean(s && s.cloud && s.token);
  }

  async function apiFetch(path, options) {
    const opts = options || {};
    const headers = Object.assign({ 'Content-Type': 'application/json' }, opts.headers || {});
    if (opts.auth !== false) {
      const tok = getToken();
      if (tok) headers.Authorization = 'Bearer ' + tok;
    }
    const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = ctrl ? setTimeout(function () { ctrl.abort(); }, API_TIMEOUT_MS) : null;
    try {
      const res = await fetch(API_BASE + path, {
        method: opts.method || 'GET',
        headers: headers,
        body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
        cache: 'no-store',
        signal: ctrl ? ctrl.signal : undefined
      });
      const data = await res.json().catch(function () { return {}; });
      return { ok: res.ok && data.ok !== false, status: res.status, data: data };
    } catch (err) {
      return { ok: false, status: 0, networkError: true, error: String(err) };
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  async function loginAsync(rawUsername, password, remember) {
    const u = normalizeUsername(rawUsername);
    const pwd = String(password || '');
    const keepLoggedIn = remember !== false;
    if (!u) return { ok: false, error: '请输入登录账号' };
    if (!pwd) return { ok: false, error: '请输入登录密码' };

    if (canUseCloudApi()) {
      const res = await apiFetch('/api/auth/login', {
        method: 'POST',
        auth: false,
        body: { username: u, password: pwd, remember: keepLoggedIn }
      });
      if (!res.networkError) {
        if (!res.ok) {
          return { ok: false, error: (res.data && res.data.error) || '账号或密码不正确', status: res.status };
        }
        clearAttempts();
        const now = Date.now();
        const session = {
          username: normalizeUsername(res.data.username || u),
          remember: keepLoggedIn,
          loginAt: now,
          expiresAt: Number(res.data.expiresAt) || (now + (keepLoggedIn ? REMEMBER_TTL_MS : SESSION_TTL_MS)),
          token: String(res.data.token || ''),
          cloud: true,
          isDefaultPassword: Boolean(res.data.isDefaultPassword)
        };
        writeSession(session);
        // 云端校验成功后同步更新本机离线兜底哈希，避免本机旧缓存密码冲突
        const overrides = readOverrides();
        overrides[session.username] = {
          hash: hashPassword(session.username, pwd),
          updatedAt: new Date().toISOString()
        };
        writeOverrides(overrides);
        return Object.assign({ ok: true }, session);
      }
    }

    // 离线或云端暂不可达时回退本地 SHA-256 校验
    const localRes = login(u, pwd, keepLoggedIn);
    if (localRes.ok) {
      localRes.cloud = false;
      localRes.fallbackOffline = true;
    }
    return localRes;
  }

  async function verifySessionAsync() {
    const s = getSession();
    if (!s || !s.cloud || !s.token || !canUseCloudApi()) return { ok: false, skipped: true };
    const res = await apiFetch('/api/auth/me', { method: 'GET' });
    if (res.networkError) return { ok: false, networkError: true };
    if (res.status === 401) {
      return { ok: false, unauthorized: true, error: (res.data && res.data.error) || '登录已过期' };
    }
    if (res.ok && res.data) {
      s.isDefaultPassword = Boolean(res.data.isDefaultPassword);
      writeSession(s);
      return { ok: true, session: s };
    }
    return { ok: false };
  }

  async function changePasswordAsync(username, currentPwd, newPwd, confirmPwd) {
    const cur = String(currentPwd || '');
    const next = String(newPwd || '');
    const confirm = String(confirmPwd || '');
    if (!cur) return { ok: false, error: '请输入当前密码' };
    if (next.length < 6 || next.length > 32 || /\s/.test(next)) {
      return { ok: false, error: '新密码需为 6~32 位字符，且不能包含空格' };
    }
    if (next === cur) return { ok: false, error: '新密码不能与当前密码相同' };
    if (next !== confirm) return { ok: false, error: '两次输入的新密码不一致' };

    const s = getSession();
    if (s && s.cloud && s.token && canUseCloudApi()) {
      const res = await apiFetch('/api/auth/change-password', {
        method: 'POST',
        body: { currentPassword: cur, newPassword: next, confirmPassword: confirm }
      });
      if (res.networkError) {
        return { ok: false, error: '当前无法连接云端服务，请联网后重试改密以确保多设备同步' };
      }
      if (!res.ok) {
        return { ok: false, error: (res.data && res.data.error) || '修改密码失败' };
      }
      // 同步更新本地离线兜底摘要，保持一致
      const u = normalizeUsername(username || s.username);
      const overrides = readOverrides();
      overrides[u] = { hash: hashPassword(u, next), updatedAt: new Date().toISOString() };
      writeOverrides(overrides);
      s.isDefaultPassword = false;
      writeSession(s);
      return { ok: true, cloud: true };
    }

    const localRes = changePassword(username, cur, next, confirm);
    if (localRes.ok) localRes.cloud = false;
    return localRes;
  }

  function resetLocalOverrides() {
    const ls = getLocalStore();
    const ss = getSessionStore();
    try { if (ls) ls.removeItem(AUTH_KEYS.PASSWORDS); } catch (_) {}
    try { if (ss) ss.removeItem(AUTH_KEYS.ATTEMPTS); } catch (_) {}
    return { ok: true };
  }

  const api = {
    API_BASE: API_BASE,
    sha256Hex: sha256Hex,
    normalizeUsername: normalizeUsername,
    hashPassword: hashPassword,
    getEffectiveHash: getEffectiveHash,
    isUsingDefaultPassword: isUsingDefaultPassword,
    getSession: getSession,
    getToken: getToken,
    isCloudMode: isCloudMode,
    canUseCloudApi: canUseCloudApi,
    apiFetch: apiFetch,
    login: login,
    loginAsync: loginAsync,
    verifySessionAsync: verifySessionAsync,
    changePassword: changePassword,
    changePasswordAsync: changePasswordAsync,
    resetLocalOverrides: resetLocalOverrides,
    logout: logout,
    scopedKey: scopedKey
  };

  root.JZHAuth = api;
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
