/**
 * Platform JWT (ES256 / JWKS) verification for Discourse / Linux.do Mini Apps.
 * Uses standard Web Crypto API — zero external runtime dependencies.
 */

const jwksCache = new Map(); // issuer -> { keys: Map<kid, CryptoKey>, fetchedAt: number }
const JWKS_TTL_MS = 10 * 60 * 1000;
const CLOCK_SKEW_SEC = 30;

function base64UrlToBytes(input) {
  const padded = input.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - (input.length % 4)) % 4);
  const bin = atob(padded);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

function decodeJsonSegment(segment) {
  const bytes = base64UrlToBytes(segment);
  return JSON.parse(new TextDecoder().decode(bytes));
}

function normalizeIssuer(url) {
  return String(url || "").trim().replace(/\/+$/, "");
}

async function loadJwks(issuer, forceRefresh = false) {
  const cached = jwksCache.get(issuer);
  const now = Date.now();
  if (!forceRefresh && cached && now - cached.fetchedAt < JWKS_TTL_MS) {
    return cached.keys;
  }
  const jwksUrl = issuer + "/mini-app-api/jwks";
  const res = await fetch(jwksUrl, { headers: { Accept: "application/json" } });
  if (!res.ok) throw new Error("Failed to fetch JWKS: HTTP " + res.status);
  const data = await res.json();
  if (!data || !Array.isArray(data.keys)) throw new Error("Invalid JWKS response");

  const keyMap = new Map();
  for (const jwk of data.keys) {
    if (jwk.kty !== "EC" || jwk.crv !== "P-256") continue;
    try {
      const cryptoKey = await crypto.subtle.importKey(
        "jwk",
        jwk,
        { name: "ECDSA", namedCurve: "P-256" },
        false,
        ["verify"]
      );
      keyMap.set(jwk.kid || "__default__", cryptoKey);
    } catch (_) {
      // Skip unsupported keys
    }
  }
  jwksCache.set(issuer, { keys: keyMap, fetchedAt: now });
  return keyMap;
}

function audMatches(audClaim, expectedAud) {
  if (!expectedAud) return true;
  if (typeof audClaim === "string") return audClaim === expectedAud;
  if (Array.isArray(audClaim)) return audClaim.includes(expectedAud);
  return false;
}

/**
 * Verify `Authorization: Bearer <jwt>` against TRUSTED_ISSUER's JWKS.
 * Returns null if no Authorization header is present.
 * Throws an Error with `.status = 401` if a token is present but invalid.
 */
export async function verifyPlatformAuth(request, env) {
  const authHeader = request.headers.get("Authorization") || "";
  if (!authHeader) return null;
  const match = /^Bearer\s+([A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+)$/.exec(authHeader.trim());
  if (!match) throw Object.assign(new Error("Malformed Bearer token"), { status: 401 });

  const token = match[1];
  const [headerSeg, payloadSeg, sigSeg] = token.split(".");
  let header, payload;
  try {
    header = decodeJsonSegment(headerSeg);
    payload = decodeJsonSegment(payloadSeg);
  } catch (_) {
    throw Object.assign(new Error("Invalid JWT encoding"), { status: 401 });
  }

  if (header.alg !== "ES256") {
    throw Object.assign(new Error("Unsupported JWT alg"), { status: 401 });
  }

  const trustedIssuer = normalizeIssuer(env.TRUSTED_ISSUER || "https://linux.do");
  const tokenIssuer = normalizeIssuer(payload.iss);
  if (!tokenIssuer || tokenIssuer !== trustedIssuer) {
    throw Object.assign(new Error("JWT issuer mismatch"), { status: 401 });
  }

  const expectedAud = normalizeIssuer(env.EXPECTED_AUD || new URL(request.url).origin);
  if (expectedAud && payload.aud !== undefined && !audMatches(payload.aud, expectedAud)) {
    throw Object.assign(new Error("JWT audience mismatch"), { status: 401 });
  }

  const expectedAppId = String(env.EXPECTED_APP_ID || "").trim();
  if (expectedAppId && payload.app_id !== undefined && payload.app_id !== expectedAppId) {
    throw Object.assign(new Error("JWT app_id mismatch"), { status: 401 });
  }

  if (payload.htm && payload.htm !== request.method) {
    throw Object.assign(new Error("JWT method mismatch"), { status: 401 });
  }

  const channel = payload.channel === "sandbox" ? "sandbox" : "production";

  const nowSec = Math.floor(Date.now() / 1000);
  if (typeof payload.exp === "number" && nowSec > payload.exp + CLOCK_SKEW_SEC) {
    throw Object.assign(new Error("JWT expired"), { status: 401 });
  }
  if (typeof payload.nbf === "number" && nowSec + CLOCK_SKEW_SEC < payload.nbf) {
    throw Object.assign(new Error("JWT not active yet"), { status: 401 });
  }
  if (!payload.sub) {
    throw Object.assign(new Error("JWT missing sub"), { status: 401 });
  }

  const signingInput = new TextEncoder().encode(headerSeg + "." + payloadSeg);
  const signature = base64UrlToBytes(sigSeg);
  const kid = header.kid || "__default__";

  let keys = await loadJwks(trustedIssuer, false);
  let key = keys.get(kid) || (keys.size === 1 ? keys.values().next().value : null);
  if (!key) {
    keys = await loadJwks(trustedIssuer, true);
    key = keys.get(kid) || (keys.size === 1 ? keys.values().next().value : null);
  }
  if (!key) {
    throw Object.assign(new Error("Signing key not found in JWKS"), { status: 401 });
  }

  const valid = await crypto.subtle.verify(
    { name: "ECDSA", hash: "SHA-256" },
    key,
    signature,
    signingInput
  );
  if (!valid) {
    throw Object.assign(new Error("Invalid JWT signature"), { status: 401 });
  }

  const sub = String(payload.sub);
  return {
    userKey: trustedIssuer + "::" + channel + "::" + sub,
    keyPrefix: trustedIssuer + "::" + channel + "::",
    channel,
    iss: trustedIssuer,
    sub,
    username: typeof payload.username === "string" ? payload.username : "",
    name: typeof payload.name === "string" ? payload.name : "",
    trustLevel: typeof payload.trust_level === "number" ? payload.trust_level : null,
  };
}
