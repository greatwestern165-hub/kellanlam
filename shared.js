// =========================================================================
// Simple Chat — Shared Config, Crypto, Storage & Firebase Helpers
// Used by login.html, index.html, and admin.html
// =========================================================================
(function (global) {
  "use strict";

  // OPTIONAL: Paste your Firebase config below to enable REAL multi-user
  // server-enforced login (Firebase Auth Email/Password + Realtime Database).
  // Leave blank to use built-in Local Accounts (salted SHA-256 + localStorage).
  const FIREBASE_CONFIG = {
    apiKey: "",
    authDomain: "",
    databaseURL: "",
    projectId: "",
    storageBucket: "",
    messagingSenderId: "",
    appId: ""
  };

  const FIREBASE_SDK_VERSION = "13.5.1";
  const FIREBASE_EMAIL_DOMAIN = "simplechat.example";
  const ADMIN_USERNAME_KEY = "admin";
  const STORAGE_DATA_KEY = "sc_data_v2";
  const LEGACY_DATA_KEY = "sc_data_v1";
  const SESSION_KEY = "sc_session_v2";
  const THEME_KEY = "sc_theme";
  const CHANNEL_NAME = "simple-html-chat-auth-v1";
  const HASH_ITERATIONS = 2000;
  const MAX_MESSAGES_PER_ROOM = 300;
  const MAX_ROOMS = 50;
  const MAX_FAILED_ATTEMPTS = 5;
  const LOCKOUT_MS = 10000;
  const RESERVED_KEYS = new Set(["__proto__", "constructor", "prototype"]);
  const COLORS = ["#4f46e5", "#0ea5e9", "#10b981", "#f59e0b", "#ef4444", "#ec4899", "#8b5cf6", "#14b8a6"];
  const EMOJIS = ["😀", "😂", "😍", "🥳", "👍", "🙏", "🎉", "🔥", "❤️", "👀", "✨", "🤔", "😎", "👋", "✅", "🚀", "☕", "💡"];

  // Pre-seeded admin account (username: admin, salted SHA-256 hash only)
  const DEFAULT_ADMIN_SEED = Object.freeze({
    id: "u-admin",
    username: "admin",
    color: "#ef4444",
    salt: "f60746d20ae2b505ca43d30962192664",
    hash: "2e43395e66ccf713947f7ae4f2191704f2add1b84fac1b99d67c81311f74e02e",
    iterations: 2000,
    role: "admin",
    disabled: false,
    muted: false,
    allowedRooms: null,
    createdAt: 0,
    updatedAt: 0
  });

  // Default seed data (replace this block with "Copy Seed JSON" from admin.html to update defaults)
  const INITIAL_SEED_DATA = {
  "version": 2,
  "savedAt": 0,
  "users": {
    "admin": {
      "id": "u-admin",
      "username": "admin",
      "color": "#ef4444",
      "salt": "f60746d20ae2b505ca43d30962192664",
      "hash": "2e43395e66ccf713947f7ae4f2191704f2add1b84fac1b99d67c81311f74e02e",
      "iterations": 2000,
      "role": "admin",
      "disabled": false,
      "muted": false,
      "allowedRooms": null,
      "createdAt": 0,
      "updatedAt": 0
    }
  },
  "rooms": [
    "general",
    "random",
    "help"
  ],
  "messages": {
    "general": [
      {
        "id": "welcome-general",
        "sid": "system-bot",
        "user": "Host",
        "color": "#10b981",
        "text": "Welcome! Only signed-in accounts can view or send messages. Only the admin account can manage accounts, create/delete chat rooms, or delete messages.",
        "ts": 0
      }
    ],
    "random": [
      {
        "id": "welcome-random",
        "sid": "system-bot",
        "user": "Host",
        "color": "#0ea5e9",
        "text": "Welcome to #random! Drop anything fun here.",
        "ts": 0
      }
    ],
    "help": [
      {
        "id": "welcome-help",
        "sid": "system-bot",
        "user": "Host",
        "color": "#f59e0b",
        "text": "Tip: On static hosting or a local server, browser storage stays shared across login.html, index.html, and admin.html. Admin can use Backup (.json) to export/restore data, or paste Firebase config into shared.js for server-enforced multi-user security.",
        "ts": 0
      }
    ]
  }
};

  const isConfiguredField = (v) => typeof v === "string" && v.trim() !== "" && !v.includes("YOUR_");
  const hasFirebaseConfig = Boolean(
    isConfiguredField(FIREBASE_CONFIG.apiKey) &&
    isConfiguredField(FIREBASE_CONFIG.databaseURL) &&
    isConfiguredField(FIREBASE_CONFIG.authDomain) &&
    isConfiguredField(FIREBASE_CONFIG.projectId)
  );

  // Safe storage helpers (handles restricted iframes)
  function checkStore(store) {
    try {
      const k = "__sc_test__";
      store.setItem(k, "1");
      store.removeItem(k);
      return true;
    } catch {
      return false;
    }
  }

  const storageOk = typeof localStorage !== "undefined" && checkStore(localStorage);
  const sessionOk = typeof sessionStorage !== "undefined" && checkStore(sessionStorage);

  function storageGet(key) {
    if (!storageOk) return null;
    try { return localStorage.getItem(key); } catch { return null; }
  }
  function storageSet(key, val) {
    if (!storageOk) return false;
    try { localStorage.setItem(key, val); return true; } catch { return false; }
  }
  function storageRemove(key) {
    if (!storageOk) return;
    try { localStorage.removeItem(key); } catch { /* ignore */ }
  }
  function sessionGet(key) {
    if (!sessionOk) return null;
    try { return sessionStorage.getItem(key); } catch { return null; }
  }
  function sessionSet(key, val) {
    if (!sessionOk) return false;
    try { sessionStorage.setItem(key, val); return true; } catch { return false; }
  }
  function sessionRemove(key) {
    if (!sessionOk) return;
    try { sessionStorage.removeItem(key); } catch { /* ignore */ }
  }

  // Pure-JS SHA-256 (works identically on https://, http://, file://, and iframes)
  const SHA256_H = [
    0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
    0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19
  ];
  const SHA256_K = [
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
  ];

  function utf8Bytes(str) {
    if (typeof TextEncoder !== "undefined") {
      return new TextEncoder().encode(str);
    }
    const enc = unescape(encodeURIComponent(str));
    const out = new Uint8Array(enc.length);
    for (let i = 0; i < enc.length; i++) out[i] = enc.charCodeAt(i);
    return out;
  }

  function rrot(x, n) {
    return (x >>> n) | (x << (32 - n));
  }

  function sha256Hex(str) {
    const input = utf8Bytes(str);
    const len = input.length;
    const paddedLen = Math.ceil((len + 9) / 64) * 64;
    const b = new Uint8Array(paddedLen);
    b.set(input);
    b[len] = 0x80;
    const hi = Math.floor(len / 0x20000000);
    const lo = (len << 3) >>> 0;
    const dv = new DataView(b.buffer);
    dv.setUint32(paddedLen - 8, hi, false);
    dv.setUint32(paddedLen - 4, lo, false);

    const h = SHA256_H.slice();
    const w = new Int32Array(64);

    for (let offset = 0; offset < paddedLen; offset += 64) {
      for (let i = 0; i < 16; i++) {
        w[i] = dv.getUint32(offset + i * 4, false);
      }
      for (let i = 16; i < 64; i++) {
        const s0 = rrot(w[i - 15], 7) ^ rrot(w[i - 15], 18) ^ (w[i - 15] >>> 3);
        const s1 = rrot(w[i - 2], 17) ^ rrot(w[i - 2], 19) ^ (w[i - 2] >>> 10);
        w[i] = (w[i - 16] + s0 + w[i - 7] + s1) | 0;
      }

      let a = h[0], b0 = h[1], c = h[2], d = h[3];
      let e = h[4], f = h[5], g = h[6], h0 = h[7];

      for (let i = 0; i < 64; i++) {
        const S1 = rrot(e, 6) ^ rrot(e, 11) ^ rrot(e, 25);
        const ch = (e & f) ^ (~e & g);
        const temp1 = (h0 + S1 + ch + SHA256_K[i] + w[i]) | 0;
        const S0 = rrot(a, 2) ^ rrot(a, 13) ^ rrot(a, 22);
        const maj = (a & b0) ^ (a & c) ^ (b0 & c);
        const temp2 = (S0 + maj) | 0;

        h0 = g;
        g = f;
        f = e;
        e = (d + temp1) | 0;
        d = c;
        c = b0;
        b0 = a;
        a = (temp1 + temp2) | 0;
      }

      h[0] = (h[0] + a) | 0;
      h[1] = (h[1] + b0) | 0;
      h[2] = (h[2] + c) | 0;
      h[3] = (h[3] + d) | 0;
      h[4] = (h[4] + e) | 0;
      h[5] = (h[5] + f) | 0;
      h[6] = (h[6] + g) | 0;
      h[7] = (h[7] + h0) | 0;
    }

    return h.map((x) => (x >>> 0).toString(16).padStart(8, "0")).join("");
  }

  function randomHex(byteLen) {
    const bytes = new Uint8Array(byteLen);
    if (typeof crypto !== "undefined" && crypto.getRandomValues) {
      crypto.getRandomValues(bytes);
    } else {
      for (let i = 0; i < byteLen; i++) bytes[i] = Math.floor(Math.random() * 256);
    }
    return Array.from(bytes).map((b) => b.toString(16).padStart(2, "0")).join("");
  }

  function hashPassword(password, saltHex, iterations = HASH_ITERATIONS) {
    const rounds = Math.max(1, Math.min(20000, Number(iterations) || HASH_ITERATIONS));
    let h = sha256Hex(saltHex + ":" + password);
    for (let i = 1; i < rounds; i++) {
      h = sha256Hex(h + ":" + saltHex + ":" + password);
    }
    return h;
  }

  function constantTimeEqual(a, b) {
    if (typeof a !== "string" || typeof b !== "string" || a.length !== b.length) return false;
    let diff = 0;
    for (let i = 0; i < a.length; i++) {
      diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
    }
    return diff === 0;
  }

  // Validation & Sanitization
  function sanitizeRoom(raw) {
    const clean = String(raw || "")
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9_-]/g, "-")
      .replace(/-+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 24);
    if (!clean || RESERVED_KEYS.has(clean)) return "";
    return clean;
  }

  function sanitizeAllowedRooms(val) {
    if (!Array.isArray(val)) return null;
    const out = [];
    val.forEach((r) => {
      const clean = sanitizeRoom(r);
      if (clean && !out.includes(clean)) out.push(clean);
    });
    return out;
  }

  function validateUsername(raw) {
    const display = String(raw || "")
      .replace(/[\u200B-\u200D\uFEFF]/g, "")
      .replace(/\u00A0/g, " ")
      .trim();
    if (!/^[a-zA-Z0-9_-]{3,20}$/.test(display)) {
      return { ok: false, error: "Username must be 3–20 characters (letters, numbers, _ or -)." };
    }
    const key = display.toLowerCase();
    if (RESERVED_KEYS.has(key)) {
      return { ok: false, error: "That username is reserved." };
    }
    return { ok: true, display, key };
  }

  function safeColor(c) {
    return typeof c === "string" && /^#[0-9a-fA-F]{6}$/.test(c) ? c : "#4f46e5";
  }

  function sanitizeMessage(m) {
    if (!m || typeof m !== "object" || typeof m.text !== "string") return null;
    const text = m.text.trim().slice(0, 500);
    if (!text) return null;
    return {
      id: (typeof m.id === "string" && m.id.trim() ? m.id.trim() : Date.now() + "-" + randomHex(4)).slice(0, 64),
      sid: (typeof m.sid === "string" && m.sid.trim() ? m.sid.trim() : "guest").slice(0, 40),
      user: (typeof m.user === "string" && m.user.trim() ? m.user.trim() : "User").slice(0, 20),
      color: safeColor(m.color),
      text,
      ts: typeof m.ts === "number" && Number.isFinite(m.ts) && m.ts >= 0 ? m.ts : Date.now(),
      role: String(m.user || "").toLowerCase() === ADMIN_USERNAME_KEY ? "admin" : "user"
    };
  }

  function sanitizeUserRecord(rawKey, u) {
    if (!u || typeof u !== "object") return null;
    const check = validateUsername(u.username || rawKey);
    if (!check.ok) return null;
    if (typeof u.salt !== "string" || typeof u.hash !== "string") return null;
    const salt = u.salt.trim().toLowerCase();
    const hash = u.hash.trim().toLowerCase();
    if (!/^[0-9a-f]{16,128}$/.test(salt) || !/^[0-9a-f]{64}$/.test(hash)) return null;
    const createdAt = typeof u.createdAt === "number" && Number.isFinite(u.createdAt) ? u.createdAt : 0;
    const updatedAt = typeof u.updatedAt === "number" && Number.isFinite(u.updatedAt) ? u.updatedAt : createdAt;
    const parsedIter = Number(u.iterations);
    const iterations = Number.isFinite(parsedIter) && parsedIter >= 1
      ? Math.min(20000, Math.round(parsedIter))
      : HASH_ITERATIONS;
    const isBuiltinAdmin = check.key === ADMIN_USERNAME_KEY;
    return {
      key: check.key,
      exactKeyMatch: check.key === String(rawKey || "").trim().toLowerCase(),
      record: {
        id: (typeof u.id === "string" && u.id.trim() ? u.id.trim() : (isBuiltinAdmin ? "u-admin" : "u-" + randomHex(6))).slice(0, 40),
        username: isBuiltinAdmin ? "admin" : check.display,
        color: safeColor(u.color),
        salt,
        hash,
        iterations,
        // Strictly enforce: ONLY username "admin" holds admin privileges
        role: isBuiltinAdmin ? "admin" : "user",
        disabled: isBuiltinAdmin ? false : Boolean(u.disabled),
        muted: isBuiltinAdmin ? false : Boolean(u.muted),
        allowedRooms: isBuiltinAdmin ? null : sanitizeAllowedRooms(u.allowedRooms),
        createdAt: createdAt || 0,
        updatedAt
      }
    };
  }

  function ensureAdminAccount(usersMap) {
    if (!usersMap || typeof usersMap !== "object") return usersMap;
    if (!Object.prototype.hasOwnProperty.call(usersMap, ADMIN_USERNAME_KEY)) {
      usersMap[ADMIN_USERNAME_KEY] = { ...DEFAULT_ADMIN_SEED };
    } else {
      const a = usersMap[ADMIN_USERNAME_KEY];
      a.username = "admin";
      a.role = "admin";
      a.disabled = false;
      a.muted = false;
      a.allowedRooms = null;
    }
    Object.keys(usersMap).forEach((k) => {
      if (k !== ADMIN_USERNAME_KEY && usersMap[k]) {
        usersMap[k].role = "user";
      }
    });
    return usersMap;
  }

  function normalizeData(raw) {
    const users = {};
    const exactKeys = new Set();
    const rooms = [];
    const messages = {};

    const addRoom = (r) => {
      const clean = sanitizeRoom(r);
      if (clean && !rooms.includes(clean) && rooms.length < MAX_ROOMS) {
        rooms.push(clean);
        messages[clean] = [];
      }
    };

    if (raw && typeof raw === "object") {
      if (raw.users && typeof raw.users === "object") {
        Object.keys(raw.users).forEach((k) => {
          const rawKey = k.toLowerCase().trim();
          if (RESERVED_KEYS.has(rawKey)) return;
          const parsed = sanitizeUserRecord(rawKey, raw.users[k]);
          if (!parsed) {
            console.warn("Skipped invalid saved user entry:", rawKey);
            return;
          }
          if (RESERVED_KEYS.has(parsed.key)) return;
          if (!Object.prototype.hasOwnProperty.call(users, parsed.key) || (parsed.exactKeyMatch && !exactKeys.has(parsed.key))) {
            users[parsed.key] = parsed.record;
            if (parsed.exactKeyMatch) exactKeys.add(parsed.key);
          }
        });
      }
      if (Array.isArray(raw.rooms)) raw.rooms.forEach(addRoom);
      if (raw.messages && typeof raw.messages === "object") {
        Object.keys(raw.messages).forEach((k) => {
          const clean = sanitizeRoom(k);
          if (!clean) return;
          if (!rooms.includes(clean) && rooms.length < MAX_ROOMS) addRoom(clean);
          if (!Array.isArray(raw.messages[k])) return;
          const seen = new Set();
          const cleaned = [];
          raw.messages[k].forEach((entry) => {
            const msg = sanitizeMessage(entry);
            if (msg && !seen.has(msg.id)) {
              seen.add(msg.id);
              cleaned.push(msg);
            }
          });
          messages[clean] = cleaned.slice(-MAX_MESSAGES_PER_ROOM);
        });
      }
    }

    rooms.forEach((r) => { if (!messages[r]) messages[r] = []; });

    return {
      version: 2,
      savedAt: raw && typeof raw.savedAt === "number" && Number.isFinite(raw.savedAt) ? raw.savedAt : 0,
      users,
      rooms,
      messages
    };
  }

  function mergeUserMaps(baseUsers, incomingUsers, baseSavedAt = 0, incomingSavedAt = 0, requireStrictlyNewer = false) {
    const merged = { ...baseUsers };
    let addedUsers = 0;
    let updatedUsers = 0;

    Object.keys(incomingUsers).forEach((key) => {
      if (RESERVED_KEYS.has(key)) return;
      const inc = incomingUsers[key];
      if (!Object.prototype.hasOwnProperty.call(merged, key)) {
        merged[key] = inc;
        addedUsers++;
        return;
      }
      const cur = merged[key];
      const incTs = Number(inc.updatedAt) || 0;
      const curTs = Number(cur.updatedAt) || 0;

      let shouldReplace = false;
      if (incTs || curTs) {
        shouldReplace = incTs > curTs;
      } else if (!requireStrictlyNewer && incomingSavedAt > baseSavedAt) {
        shouldReplace = true;
      }

      if (shouldReplace) {
        merged[key] = inc;
        updatedUsers++;
      }
    });

    return { merged: ensureAdminAccount(merged), addedUsers, updatedUsers };
  }

  function mergeDataSources(primary, secondary) {
    const userMerge = mergeUserMaps(primary.users, secondary.users, primary.savedAt, secondary.savedAt, false);
    const rooms = [...primary.rooms];
    const messages = {};

    rooms.forEach((r) => { messages[r] = [...(primary.messages[r] || [])]; });

    secondary.rooms.forEach((room) => {
      if (!rooms.includes(room) && rooms.length < MAX_ROOMS) {
        rooms.push(room);
      }
      if (!messages[room]) messages[room] = [];
      const existingIds = new Set(messages[room].map((m) => m.id));
      (secondary.messages[room] || []).forEach((m) => {
        if (!existingIds.has(m.id)) {
          messages[room].push(m);
          existingIds.add(m.id);
        }
      });
      messages[room].sort((a, b) => (a.ts || 0) - (b.ts || 0));
      if (messages[room].length > MAX_MESSAGES_PER_ROOM) {
        messages[room] = messages[room].slice(-MAX_MESSAGES_PER_ROOM);
      }
    });

    return {
      version: 2,
      savedAt: Math.max(primary.savedAt || 0, secondary.savedAt || 0),
      users: ensureAdminAccount(userMerge.merged),
      rooms,
      messages
    };
  }

  function readSeedData() {
    return normalizeData(INITIAL_SEED_DATA);
  }

  function readStoredData() {
    const v2 = storageGet(STORAGE_DATA_KEY);
    if (v2) {
      try { return normalizeData(JSON.parse(v2)); } catch { /* fall through */ }
    }
    const v1 = storageGet(LEGACY_DATA_KEY);
    if (v1) {
      try { return normalizeData(JSON.parse(v1)); } catch { /* ignore */ }
    }
    return null;
  }

  function loadLocalData() {
    const embedded = readSeedData();
    const stored = readStoredData();
    let chosen;
    if (!stored) {
      chosen = embedded;
    } else if (stored.savedAt > embedded.savedAt) {
      // Trust newer localStorage state so admin deletions persist across reloads & pages
      chosen = stored;
    } else if (embedded.savedAt > stored.savedAt) {
      chosen = embedded;
    } else {
      chosen = mergeDataSources(stored, embedded);
    }
    ensureAdminAccount(chosen.users);
    return chosen;
  }

  function buildPayload(users, rooms, messages, savedAt = Date.now()) {
    ensureAdminAccount(users);
    return {
      version: 2,
      savedAt,
      users,
      rooms,
      messages
    };
  }

  function saveLocalData(users, rooms, messages) {
    const now = Date.now();
    const ok = storageSet(STORAGE_DATA_KEY, JSON.stringify(buildPayload(users, rooms, messages, now)));
    return { ok, savedAt: now };
  }

  function mergeImportedIntoLocal(currentData, rawIncoming) {
    const incoming = normalizeData(rawIncoming);
    const userMerge = mergeUserMaps(currentData.users, incoming.users, 0, incoming.savedAt, true);
    const users = ensureAdminAccount(userMerge.merged);
    const rooms = [...currentData.rooms];
    const messages = {};
    rooms.forEach((r) => { messages[r] = [...(currentData.messages[r] || [])]; });

    let addedMsgs = 0;
    incoming.rooms.forEach((room) => {
      if (!rooms.includes(room) && rooms.length < MAX_ROOMS) {
        rooms.push(room);
      }
      if (!messages[room]) messages[room] = [];
      const existingIds = new Set(messages[room].map((m) => m.id));
      (incoming.messages[room] || []).forEach((m) => {
        if (!existingIds.has(m.id)) {
          messages[room].push(m);
          existingIds.add(m.id);
          addedMsgs++;
        }
      });
      messages[room].sort((a, b) => (a.ts || 0) - (b.ts || 0));
      if (messages[room].length > MAX_MESSAGES_PER_ROOM) {
        messages[room] = messages[room].slice(-MAX_MESSAGES_PER_ROOM);
      }
    });

    const saved = saveLocalData(users, rooms, messages);
    return {
      data: { version: 2, savedAt: saved.savedAt, users, rooms, messages },
      ok: saved.ok,
      addedMsgs,
      addedUsers: userMerge.addedUsers,
      updatedUsers: userMerge.updatedUsers
    };
  }

  // Session helpers
  function saveSession(usernameKey, remember) {
    storageRemove(SESSION_KEY);
    sessionRemove(SESSION_KEY);
    const val = JSON.stringify({ usernameKey, ts: Date.now() });
    if (remember) {
      storageSet(SESSION_KEY, val);
    } else {
      sessionSet(SESSION_KEY, val);
    }
  }

  function clearSession() {
    storageRemove(SESSION_KEY);
    sessionRemove(SESSION_KEY);
  }

  function toSessionUser(key, rec) {
    const isAdm = key === ADMIN_USERNAME_KEY;
    return {
      id: rec.id,
      username: isAdm ? "admin" : rec.username,
      usernameKey: key,
      color: rec.color,
      role: isAdm ? "admin" : "user",
      disabled: isAdm ? false : Boolean(rec.disabled),
      muted: isAdm ? false : Boolean(rec.muted),
      allowedRooms: isAdm ? null : sanitizeAllowedRooms(rec.allowedRooms)
    };
  }

  function loadSavedLocalSession(usersMap) {
    const raw = sessionGet(SESSION_KEY) || storageGet(SESSION_KEY);
    if (!raw) return null;
    try {
      const parsed = JSON.parse(raw);
      const key = typeof parsed.usernameKey === "string" ? parsed.usernameKey.toLowerCase() : "";
      if (!key || RESERVED_KEYS.has(key) || !Object.prototype.hasOwnProperty.call(usersMap, key)) {
        return null;
      }
      const rec = usersMap[key];
      if (key !== ADMIN_USERNAME_KEY && rec.disabled) {
        clearSession();
        return null;
      }
      return toSessionUser(key, rec);
    } catch {
      return null;
    }
  }

  function isAdminUser(user) {
    if (!user) return false;
    const key = String(user.usernameKey || user.username || "").toLowerCase();
    return key === ADMIN_USERNAME_KEY && user.role === "admin";
  }

  function getVisibleRoomsForUser(user, allRooms) {
    if (!user) return [];
    if (isAdminUser(user)) return [...allRooms];
    if (Array.isArray(user.allowedRooms)) {
      return allRooms.filter((r) => user.allowedRooms.includes(r));
    }
    return [...allRooms];
  }

  function userCanAccessRoom(user, room, allRooms) {
    if (!user || !room || !allRooms.includes(room)) return false;
    if (isAdminUser(user)) return true;
    if (Array.isArray(user.allowedRooms)) return user.allowedRooms.includes(room);
    return true;
  }

  // UI & Utility helpers
  function getTheme() {
    return storageGet(THEME_KEY) === "dark" ? "dark" : "light";
  }

  function applyTheme(theme, buttons = []) {
    const clean = theme === "dark" ? "dark" : "light";
    document.documentElement.setAttribute("data-theme", clean);
    const icon = clean === "dark" ? "☀️" : "🌙";
    buttons.forEach((btn) => { if (btn) btn.textContent = icon; });
    storageSet(THEME_KEY, clean);
    return clean;
  }

  function showAlert(el, type, text) {
    if (!el) return;
    if (!text) {
      el.className = "auth-alert hidden";
      el.textContent = "";
      return;
    }
    el.className = "auth-alert " + type;
    el.textContent = text;
  }

  function initials(name) {
    const ch = Array.from((name || "?").trim())[0];
    return ch ? ch.toUpperCase() : "?";
  }

  function formatTime(ts) {
    const num = Number(ts);
    if (!num || !Number.isFinite(num) || num <= 0) return "";
    return new Date(num).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  }

  function formatDateTime(ts) {
    const num = Number(ts);
    if (!num || !Number.isFinite(num) || num <= 0) return "";
    return new Date(num).toLocaleString([], { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
  }

  function renderColorSwatches(container, selectedColor, onPick) {
    if (!container) return;
    container.innerHTML = "";
    COLORS.forEach((hex) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "swatch" + (hex === selectedColor ? " selected" : "");
      btn.style.background = hex;
      btn.setAttribute("aria-label", "Select color " + hex);
      btn.addEventListener("click", () => {
        onPick(hex);
        renderColorSwatches(container, hex, onPick);
      });
      container.appendChild(btn);
    });
  }

  function wirePwToggle(btn, input) {
    if (!btn || !input) return;
    btn.addEventListener("click", () => {
      const show = input.type === "password";
      input.type = show ? "text" : "password";
      btn.textContent = show ? "Hide" : "Show";
      btn.setAttribute("aria-pressed", String(show));
    });
  }

  function wireCapsWarning(input, warnEl) {
    if (!input || !warnEl) return;
    const update = (e) => {
      if (!e || typeof e.getModifierState !== "function") return;
      warnEl.classList.toggle("hidden", !e.getModifierState("CapsLock"));
    };
    input.addEventListener("keydown", update);
    input.addEventListener("keyup", update);
    input.addEventListener("blur", () => warnEl.classList.add("hidden"));
  }

  function wireEnterSubmit(inputs, handler) {
    inputs.forEach((inp) => {
      if (!inp) return;
      inp.addEventListener("keydown", (e) => {
        if (e.key === "Enter" && !e.isComposing) {
          e.preventDefault();
          handler();
        }
      });
    });
  }

  function downloadBlob(content, filename, mimeType) {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function getQueryParam(name) {
    try {
      return new URLSearchParams(window.location.search).get(name) || "";
    } catch {
      return "";
    }
  }

  function clearQueryParams() {
    try {
      if (window.history && window.history.replaceState && window.location.search) {
        window.history.replaceState({}, document.title, window.location.pathname);
      }
    } catch { /* ignore */ }
  }

  function redirect(url) {
    window.location.replace(url);
  }

  function createChannel(onMessage) {
    let bc = null;
    try {
      bc = new BroadcastChannel(CHANNEL_NAME);
      if (onMessage) bc.onmessage = onMessage;
    } catch {
      bc = null;
    }
    return {
      post(payload) {
        if (!bc) return;
        try { bc.postMessage(payload); } catch { /* ignore */ }
      },
      close() {
        if (!bc) return;
        try { bc.close(); } catch { /* ignore */ }
      }
    };
  }

  function mapFirebaseAuthError(err) {
    const code = (err && err.code) || "";
    switch (code) {
      case "auth/user-not-found":
      case "auth/wrong-password":
      case "auth/invalid-credential":
      case "auth/invalid-login-credentials":
        return "Invalid username or password.";
      case "auth/invalid-email":
        return "Invalid username format.";
      case "auth/user-disabled":
        return "This account has been disabled.";
      case "auth/email-already-in-use":
        return "That username is already taken.";
      case "auth/weak-password":
        return "Password must be at least 6 characters.";
      case "auth/too-many-requests":
        return "Too many attempts. Please wait a moment and try again.";
      case "auth/operation-not-allowed":
      case "auth/configuration-not-found":
        return "Enable Email/Password sign-in in Firebase Console > Authentication.";
      case "auth/network-request-failed":
        return "Network error. Check your internet connection.";
      case "auth/internal-error":
        return "Server error. Please try again.";
      default:
        return (err && err.message) ? err.message : "Authentication failed.";
    }
  }

  function loadScript(src) {
    return new Promise((resolve, reject) => {
      const s = document.createElement("script");
      s.src = src;
      s.onload = resolve;
      s.onerror = reject;
      document.head.appendChild(s);
    });
  }

  async function initFirebaseSdk() {
    if (typeof global.firebase === "undefined") {
      await loadScript(`https://www.gstatic.com/firebasejs/${FIREBASE_SDK_VERSION}/firebase-app-compat.js`);
      await loadScript(`https://www.gstatic.com/firebasejs/${FIREBASE_SDK_VERSION}/firebase-auth-compat.js`);
      await loadScript(`https://www.gstatic.com/firebasejs/${FIREBASE_SDK_VERSION}/firebase-database-compat.js`);
    }
    if (!global.firebase.apps.length) {
      global.firebase.initializeApp(FIREBASE_CONFIG);
    }
    return {
      firebase: global.firebase,
      auth: global.firebase.auth(),
      db: global.firebase.database()
    };
  }

  async function fetchLiveUserProfile(db, fbUser) {
    const fallbackName = fbUser.displayName || (fbUser.email || "").split("@")[0] || "User";
    const fallbackKey = fallbackName.toLowerCase();
    const userProfile = {
      id: fbUser.uid,
      username: fallbackKey === ADMIN_USERNAME_KEY ? "admin" : fallbackName,
      usernameKey: fallbackKey,
      color: COLORS[0],
      role: fallbackKey === ADMIN_USERNAME_KEY ? "admin" : "user",
      disabled: false,
      muted: false,
      allowedRooms: null,
      email: fbUser.email || ""
    };
    try {
      const snap = await db.ref("users/" + fbUser.uid).once("value");
      const data = snap.val();
      if (data && typeof data.username === "string") {
        const uname = data.username.slice(0, 20);
        const ukey = uname.toLowerCase();
        const isAdm = ukey === ADMIN_USERNAME_KEY;
        userProfile.username = isAdm ? "admin" : uname;
        userProfile.usernameKey = ukey;
        userProfile.color = safeColor(data.color);
        userProfile.role = isAdm ? "admin" : "user";
        userProfile.disabled = isAdm ? false : Boolean(data.disabled);
        userProfile.muted = isAdm ? false : Boolean(data.muted);
        userProfile.allowedRooms = isAdm ? null : sanitizeAllowedRooms(data.allowedRooms);
      }
    } catch { /* fallback to auth profile */ }
    return userProfile;
  }

  // Apply saved theme immediately to avoid light/dark flash
  document.documentElement.setAttribute("data-theme", getTheme());

  global.SimpleChat = {
    FIREBASE_CONFIG,
    FIREBASE_SDK_VERSION,
    FIREBASE_EMAIL_DOMAIN,
    ADMIN_USERNAME_KEY,
    STORAGE_DATA_KEY,
    LEGACY_DATA_KEY,
    SESSION_KEY,
    HASH_ITERATIONS,
    MAX_MESSAGES_PER_ROOM,
    MAX_ROOMS,
    MAX_FAILED_ATTEMPTS,
    LOCKOUT_MS,
    RESERVED_KEYS,
    COLORS,
    EMOJIS,
    DEFAULT_ADMIN_SEED,
    INITIAL_SEED_DATA,
    hasFirebaseConfig,
    storageOk,
    sessionOk,
    storageGet,
    storageSet,
    storageRemove,
    sessionGet,
    sessionSet,
    sessionRemove,
    sha256Hex,
    randomHex,
    hashPassword,
    constantTimeEqual,
    sanitizeRoom,
    sanitizeAllowedRooms,
    validateUsername,
    safeColor,
    sanitizeMessage,
    sanitizeUserRecord,
    ensureAdminAccount,
    normalizeData,
    mergeUserMaps,
    mergeDataSources,
    readSeedData,
    readStoredData,
    loadLocalData,
    buildPayload,
    saveLocalData,
    mergeImportedIntoLocal,
    saveSession,
    clearSession,
    toSessionUser,
    loadSavedLocalSession,
    isAdminUser,
    getVisibleRoomsForUser,
    userCanAccessRoom,
    getTheme,
    applyTheme,
    showAlert,
    initials,
    formatTime,
    formatDateTime,
    renderColorSwatches,
    wirePwToggle,
    wireCapsWarning,
    wireEnterSubmit,
    downloadBlob,
    getQueryParam,
    clearQueryParams,
    redirect,
    createChannel,
    mapFirebaseAuthError,
    initFirebaseSdk,
    fetchLiveUserProfile
  };
})(window);
