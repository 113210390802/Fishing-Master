import { verifyPlatformAuth } from "./auth.js";

/**
 * 7 Regional Red Boss fish definitions & strict server-side weight bounds (wMax * 1.5).
 */
const BOSS_SPECS = {
  sakura_king: { name: "幻之樱鳟王",   loc: "shimanto", wMin: 4.5,   wMax: 12.5,  cap: 18.75 },
  mekong_cat:  { name: "湄公河巨鲶",   loc: "mekong",   wMin: 45.0,  wMax: 290.0, cap: 435.0 },
  pirarucu:    { name: "巨骨舌鱼·海象", loc: "amazon",   wMin: 42.0,  wMax: 220.0, cap: 330.0 },
  dinofish:    { name: "尼斯湖怪鱼",   loc: "lochness", wMin: 60.0,  wMax: 350.0, cap: 525.0 },
  greatwhite:  { name: "噬人白鲨王",   loc: "hawaii",   wMin: 180.0, wMax: 950.0, cap: 1425.0 },
  coelacanth:  { name: "活化石腔棘鱼", loc: "capetown", wMin: 25.0,  wMax: 98.0,  cap: 147.0 },
  fiendfish:   { name: "深渊魔神鱼",   loc: "ryugu",    wMin: 120.0, wMax: 666.0, cap: 999.0 },
};

const MAX_SAVE_BYTES = 128 * 1024; // 128 KiB safety cap

function corsHeaders(request, env) {
  const allowedOrigin = new URL(env?.TRUSTED_ISSUER || "https://linux.do").origin;
  const reqOrigin = request?.headers?.get("Origin");
  const origin = reqOrigin === allowedOrigin ? reqOrigin : allowedOrigin;
  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Methods": "GET, PUT, OPTIONS",
    "Access-Control-Allow-Headers": "Authorization, Content-Type",
    "Access-Control-Max-Age": "86400",
    "Vary": "Origin",
  };
}

function jsonResponse(data, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      ...extraHeaders,
    },
  });
}

function cleanText(value, maxLen = 40) {
  if (typeof value !== "string") return "";
  return value.replace(/[\u0000-\u001f\u007f]/g, "").trim().slice(0, maxLen);
}

function cleanAvatar(value) {
  if (typeof value !== "string") return "";
  const s = value.trim().slice(0, 260);
  if (/^https:\/\/[^\s"'<>]+$/i.test(s)) return s;
  return "";
}

function resolveProfile(auth, clientProfile) {
  const username = cleanText(auth.username || clientProfile?.username || "", 32);
  const displayName = cleanText(auth.name || clientProfile?.name || username || ("钓手#" + auth.sub), 36);
  const avatarUrl = cleanAvatar(clientProfile?.avatarUrl || "");
  return { username, displayName, avatarUrl };
}

function validateSaveObject(save) {
  if (!save || typeof save !== "object" || Array.isArray(save)) {
    throw Object.assign(new Error("Invalid save payload"), { status: 400 });
  }
  const serialized = JSON.stringify(save);
  if (serialized.length > MAX_SAVE_BYTES) {
    throw Object.assign(new Error("Save payload too large"), { status: 413 });
  }
  return serialized;
}

function extractValidBossRecords(save) {
  const records = [];
  const fishMap = save?.fish;
  if (!fishMap || typeof fishMap !== "object") return records;
  for (const [bossId, spec] of Object.entries(BOSS_SPECS)) {
    const rec = fishMap[bossId];
    if (!rec || typeof rec !== "object") continue;
    const n = Number(rec.n);
    const maxW = Number(rec.maxW);
    if (!Number.isFinite(n) || n < 1 || !Number.isFinite(maxW)) continue;
    // Clamp / reject out-of-range weights (legitimate game caps at wMax * 1.5)
    if (maxW < spec.wMin * 0.5 || maxW > spec.cap + 0.05) continue;
    records.push({
      bossId,
      maxWeight: Math.round(Math.min(spec.cap, maxW) * 100) / 100,
      catches: Math.min(999999, Math.floor(n)),
    });
  }
  return records;
}

async function handleGetSave(auth, env, headers) {
  const row = await env.DB.prepare(
    "SELECT save_json, updated_at, username, display_name FROM cloud_saves WHERE user_key = ?"
  ).bind(auth.userKey).first();

  if (!row) {
    return jsonResponse({ exists: false, save: null, updatedAt: 0 }, 200, headers);
  }
  let save = null;
  try {
    save = JSON.parse(row.save_json);
  } catch (_) {
    return jsonResponse({ exists: false, save: null, updatedAt: 0 }, 200, headers);
  }
  return jsonResponse({
    exists: true,
    save,
    updatedAt: row.updated_at,
    user: { username: row.username, displayName: row.display_name },
  }, 200, headers);
}

async function handlePutSave(request, auth, env, headers) {
  let body;
  try {
    body = await request.json();
  } catch (_) {
    throw Object.assign(new Error("Invalid JSON body"), { status: 400 });
  }
  const serialized = validateSaveObject(body?.save);
  const profile = resolveProfile(auth, body?.profile);
  const now = Date.now();

  const statements = [
    env.DB.prepare(
      `INSERT INTO cloud_saves (user_key, username, display_name, avatar_url, save_json, updated_at)
       VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT(user_key) DO UPDATE SET
         username = CASE WHEN excluded.username != '' THEN excluded.username ELSE cloud_saves.username END,
         display_name = CASE WHEN excluded.display_name != '' THEN excluded.display_name ELSE cloud_saves.display_name END,
         avatar_url = CASE WHEN excluded.avatar_url != '' THEN excluded.avatar_url ELSE cloud_saves.avatar_url END,
         save_json = excluded.save_json,
         updated_at = excluded.updated_at`
    ).bind(auth.userKey, profile.username, profile.displayName, profile.avatarUrl, serialized, now),
  ];

  // Sync valid Red Boss fish records into boss_records (only ever moves record upward)
  const bossRecords = extractValidBossRecords(body.save);
  for (const rec of bossRecords) {
    statements.push(
      env.DB.prepare(
        `INSERT INTO boss_records (user_key, boss_id, max_weight, catches, username, display_name, avatar_url, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(user_key, boss_id) DO UPDATE SET
           max_weight = MAX(boss_records.max_weight, excluded.max_weight),
           catches = MAX(boss_records.catches, excluded.catches),
           username = CASE WHEN excluded.username != '' THEN excluded.username ELSE boss_records.username END,
           display_name = CASE WHEN excluded.display_name != '' THEN excluded.display_name ELSE boss_records.display_name END,
           avatar_url = CASE WHEN excluded.avatar_url != '' THEN excluded.avatar_url ELSE boss_records.avatar_url END,
           updated_at = CASE WHEN excluded.max_weight > boss_records.max_weight THEN excluded.updated_at ELSE boss_records.updated_at END`
      ).bind(
        auth.userKey, rec.bossId, rec.maxWeight, rec.catches,
        profile.username, profile.displayName, profile.avatarUrl, now
      )
    );
  }

  await env.DB.batch(statements);
  return jsonResponse({ ok: true, updatedAt: now, bossCount: bossRecords.length }, 200, headers);
}

async function handleBossLeaderboard(url, auth, env, headers) {
  const bossParam = url.searchParams.get("boss") || "all";
  const isSpecific = bossParam !== "all" && Object.prototype.hasOwnProperty.call(BOSS_SPECS, bossParam);
  const boss = isSpecific ? bossParam : "all";
  const limit = Math.max(1, Math.min(50, Number(url.searchParams.get("limit")) || 50));
  const issuer = String(env.TRUSTED_ISSUER || "https://linux.do").trim().replace(/\/+$/, "");
  const channel = auth?.channel === "sandbox" ? "sandbox" : "production";
  const keyLike = issuer + "::" + channel + "::%";

  let rows, me = null;

  if (isSpecific) {
    const listRes = await env.DB.prepare(
      `SELECT user_key, boss_id, max_weight, catches, username, display_name, avatar_url, updated_at
       FROM boss_records
       WHERE boss_id = ? AND user_key LIKE ?
       ORDER BY max_weight DESC, updated_at ASC
       LIMIT ?`
    ).bind(boss, keyLike, limit).all();
    rows = listRes.results || [];

    if (auth) {
      const myRow = await env.DB.prepare(
        `SELECT boss_id, max_weight, catches, username, display_name, avatar_url, updated_at
         FROM boss_records
         WHERE user_key = ? AND boss_id = ?`
      ).bind(auth.userKey, boss).first();
      if (myRow) {
        const rankRow = await env.DB.prepare(
          `SELECT COUNT(*) AS ahead FROM boss_records
           WHERE boss_id = ? AND user_key LIKE ? AND (max_weight > ? OR (max_weight = ? AND updated_at < ?))`
        ).bind(boss, keyLike, myRow.max_weight, myRow.max_weight, myRow.updated_at).first();
        me = {
          rank: (rankRow?.ahead || 0) + 1,
          bossId: myRow.boss_id,
          maxWeight: myRow.max_weight,
          catches: myRow.catches,
          username: myRow.username,
          displayName: myRow.display_name,
          updatedAt: myRow.updated_at,
        };
      }
    }
  } else {
    // Overall: each player's single heaviest Red Boss fish across all 7 Bosses
    const listRes = await env.DB.prepare(
      `WITH ranked AS (
         SELECT user_key, boss_id, max_weight, catches, username, display_name, avatar_url, updated_at,
                ROW_NUMBER() OVER (PARTITION BY user_key ORDER BY max_weight DESC, updated_at ASC) AS rn
         FROM boss_records
         WHERE user_key LIKE ?
       )
       SELECT user_key, boss_id, max_weight, catches, username, display_name, avatar_url, updated_at
       FROM ranked
       WHERE rn = 1
       ORDER BY max_weight DESC, updated_at ASC
       LIMIT ?`
    ).bind(keyLike, limit).all();
    rows = listRes.results || [];

    if (auth) {
      const myBest = await env.DB.prepare(
        `SELECT boss_id, max_weight, catches, username, display_name, avatar_url, updated_at
         FROM boss_records
         WHERE user_key = ?
         ORDER BY max_weight DESC, updated_at ASC
         LIMIT 1`
      ).bind(auth.userKey).first();
      if (myBest) {
        const rankRow = await env.DB.prepare(
          `WITH per_user AS (
             SELECT user_key, MAX(max_weight) AS best_w, MIN(updated_at) AS best_t
             FROM boss_records
             WHERE user_key LIKE ?
             GROUP BY user_key
           )
           SELECT COUNT(*) AS ahead FROM per_user
           WHERE best_w > ? OR (best_w = ? AND best_t < ?)`
        ).bind(keyLike, myBest.max_weight, myBest.max_weight, myBest.updated_at).first();
        me = {
          rank: (rankRow?.ahead || 0) + 1,
          bossId: myBest.boss_id,
          maxWeight: myBest.max_weight,
          catches: myBest.catches,
          username: myBest.username,
          displayName: myBest.display_name,
          updatedAt: myBest.updated_at,
        };
      }
    }
  }

  const entries = rows.map((r, i) => ({
    rank: i + 1,
    bossId: r.boss_id,
    maxWeight: r.max_weight,
    catches: r.catches,
    username: r.username,
    displayName: r.display_name || r.username || "匿名钓手",
    avatarUrl: r.avatar_url || "",
    updatedAt: r.updated_at,
    isMe: !!(auth && r.user_key === auth.userKey),
  }));

  return jsonResponse({ boss, channel, entries, me }, 200, headers);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, "") || "/";
    const headers = corsHeaders(request, env);

    // Handle browser CORS preflight without requiring JWT
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers });
    }

    try {
      if (request.method === "GET" && path === "/api/health") {
        return jsonResponse({ ok: true, service: "fishing-master-api" }, 200, headers);
      }

      if (path === "/api/save") {
        const auth = await verifyPlatformAuth(request, env);
        if (!auth) return jsonResponse({ error: "Authentication required" }, 401, headers);
        if (request.method === "GET") return await handleGetSave(auth, env, headers);
        if (request.method === "PUT") return await handlePutSave(request, auth, env, headers);
        return jsonResponse({ error: "Method not allowed" }, 405, headers);
      }

      if (request.method === "GET" && path === "/api/leaderboard/boss") {
        const auth = await verifyPlatformAuth(request, env);
        return await handleBossLeaderboard(url, auth, env, headers);
      }

      return jsonResponse({ error: "Not found" }, 404, headers);
    } catch (err) {
      const status = err?.status || 500;
      const message = status >= 500 ? "Internal server error" : (err?.message || "Request error");
      if (status >= 500) console.error("Worker error:", err);
      return jsonResponse({ error: message }, status, headers);
    }
  },
};
