const MAX_RETRIES = 6;
const DATE_KEY_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;
const SHEET_NAME_RE = /^[\x20-\x7E]{1,100}$/;

export default {
  async fetch(request, env) {
    const origin = resolveOrigin(request, env);

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: corsHeaders(origin) });
    }

    try {
      const url = new URL(request.url);
      if (request.method === "GET") {
        return await handleGet(url, env, origin);
      }
      if (request.method === "POST") {
        return await handlePost(request, env, origin);
      }
      return jsonResponse(
        { status: "error", message: "Method not allowed", script_version: env.SCRIPT_VERSION || "r2.1.0" },
        405,
        origin
      );
    } catch (err) {
      return jsonResponse(
        { status: "error", message: String(err && err.message ? err.message : err), script_version: env.SCRIPT_VERSION || "r2.1.0" },
        400,
        origin
      );
    }
  }
};

async function handleGet(url, env, origin) {
  const version = env.SCRIPT_VERSION || "r2.1.0";
  if (url.searchParams.get("check") === "version") {
    return jsonResponse({ status: "success", api_version: 4, script_version: version }, 200, origin);
  }

  const sheet = validateSheetName(url.searchParams.get("sheet") || url.searchParams.get("contest") || "");
  const obj = await env.DOMINOES_BUCKET.get(contestKey(sheet));
  if (!obj) {
    return jsonResponse({ status: "error", message: "Sheet not found", script_version: version }, 200, origin);
  }

  const data = await obj.json();
  const names = validateNames(data.names);
  const games = Array.isArray(data.games) ? [...data.games] : [];
  games.sort((a, b) => String(a.date).localeCompare(String(b.date)));

  return jsonResponse(
    { status: "success", games, names, api_version: 4, script_version: version },
    200,
    origin
  );
}

async function handlePost(request, env, origin) {
  const version = env.SCRIPT_VERSION || "r2.1.0";
  let payload;
  try {
    payload = await request.json();
  } catch {
    return jsonResponse({ status: "error", message: "Invalid JSON body", script_version: version }, 200, origin);
  }

  const mode = payload.mode || "append";
  const requestedName = String(payload.sheet || payload.contest || "");

  if (mode === "clear") {
    return jsonResponse({ status: "error", message: "Cloud contests cannot be erased.", script_version: version }, 200, origin);
  }

  if (mode === "create") {
    const sheet = validateSheetName(requestedName);
    const names = validateNames(payload.names);
    const key = contestKey(sheet);

    const existing = await env.DOMINOES_BUCKET.head(key);
    if (existing) {
      return jsonResponse({ status: "error", message: "That sheet name is already in use.", script_version: version }, 200, origin);
    }

    const doc = {
      id: sheet,
      names,
      updatedAt: new Date().toISOString(),
      games: []
    };

    const putRes = await env.DOMINOES_BUCKET.put(key, JSON.stringify(doc), {
      onlyIf: { etagDoesNotMatch: "*" },
      httpMetadata: { contentType: "application/json; charset=utf-8" }
    });
    if (!putRes) {
      return jsonResponse({ status: "error", message: "That sheet name is already in use.", script_version: version }, 200, origin);
    }

    return jsonResponse({ status: "success", created: true, names, script_version: version }, 200, origin);
  }

  if (mode === "delete") {
    const sheet = validateSheetName(requestedName);
    const names = validateNames(payload.names);
    const targetKey = normalizeDateKey(payload.date);
    if (!targetKey) {
      return jsonResponse({ status: "error", message: "A valid date timestamp is required", script_version: version }, 200, origin);
    }

    const key = contestKey(sheet);
    for (let attempt = 0; attempt < MAX_RETRIES; attempt++) {
      const obj = await env.DOMINOES_BUCKET.get(key);
      if (!obj) {
        return jsonResponse({ status: "error", message: "Sheet not found", script_version: version }, 200, origin);
      }
      const doc = await obj.json();
      if (!namesMatch(doc.names, names)) {
        return jsonResponse({ status: "error", message: "Player names do not match this sheet", script_version: version }, 200, origin);
      }

      const before = Array.isArray(doc.games) ? doc.games : [];
      const after = before.filter((g) => normalizeDateKey(g.date) !== targetKey);
      const deleted = before.length - after.length;

      if (deleted > 0) {
        doc.games = after;
        doc.updatedAt = new Date().toISOString();
        const saved = await putWithEtag(env.DOMINOES_BUCKET, key, doc, obj.etag);
        if (!saved) continue;
      }

      return jsonResponse({ status: "success", deleted, script_version: version }, 200, origin);
    }

    return jsonResponse({ status: "error", message: "Write conflict; retry delete.", script_version: version }, 409, origin);
  }

  if (mode !== "append") {
    return jsonResponse({ status: "error", message: "Unsupported cloud operation.", script_version: version }, 200, origin);
  }

  const sheet = validateSheetName(requestedName);
  const names = validateNames(payload.names);
  const rows = Array.isArray(payload.games) ? payload.games : [payload];
  if (!rows.length) {
    return jsonResponse({ status: "error", message: "At least one score is required", script_version: version }, 200, origin);
  }

  const incoming = rows.map((game) => {
    if (!game) throw new Error("Invalid score record");
    const date = normalizeDateKey(game.date);
    const p1 = Number(game.p1_score);
    const p2 = Number(game.p2_score);
    if (!date || !Number.isFinite(p1) || !Number.isFinite(p2)) {
      throw new Error("Each score needs a valid date and two numeric scores");
    }
    const scorekeeper = String(game.scorekeeper || payload.scorekeeper || names[0]).trim() || names[0];
    return { date, p1_score: p1, p2_score: p2, scorekeeper };
  });

  const key = contestKey(sheet);
  for (let attempt = 0; attempt < MAX_RETRIES; attempt++) {
    const obj = await env.DOMINOES_BUCKET.get(key);
    if (!obj) {
      return jsonResponse({ status: "error", message: "Sheet not found", script_version: version }, 200, origin);
    }
    const doc = await obj.json();
    if (!namesMatch(doc.names, names)) {
      return jsonResponse({ status: "error", message: "Player names do not match this sheet", script_version: version }, 200, origin);
    }

    const games = Array.isArray(doc.games) ? [...doc.games] : [];
    const byDate = new Map();
    for (const g of games) {
      const k = normalizeDateKey(g.date);
      if (k) byDate.set(k, g);
    }

    let added = 0;
    let duplicates = 0;
    let conflicts = 0;

    for (const item of incoming) {
      const existing = byDate.get(item.date);
      if (existing) {
        if (Number(existing.p1_score) === item.p1_score && Number(existing.p2_score) === item.p2_score) {
          duplicates++;
        } else {
          conflicts++;
        }
      } else {
        byDate.set(item.date, item);
        games.push(item);
        added++;
      }
    }

    if (added > 0) {
      games.sort((a, b) => String(a.date).localeCompare(String(b.date)));
      doc.games = games;
      doc.updatedAt = new Date().toISOString();
      const saved = await putWithEtag(env.DOMINOES_BUCKET, key, doc, obj.etag);
      if (!saved) continue;
    }

    return jsonResponse(
      { status: "success", added, duplicates, conflicts, script_version: version },
      200,
      origin
    );
  }

  return jsonResponse({ status: "error", message: "Write conflict; retry append.", script_version: version }, 409, origin);
}

async function putWithEtag(bucket, key, doc, etag) {
  const res = await bucket.put(key, JSON.stringify(doc), {
    onlyIf: { etagMatches: etag },
    httpMetadata: { contentType: "application/json; charset=utf-8" }
  });
  return Boolean(res);
}

function contestKey(sheet) {
  return `contests/${encodeURIComponent(sheet)}.json`;
}

function validateSheetName(value) {
  const name = String(value || "");
  if (!name || name !== name.trim()) throw new Error("Enter a sheet name without leading or trailing spaces");
  if (!SHEET_NAME_RE.test(name) || /[\\/?*\[\]:]/.test(name)) {
    throw new Error("Invalid contest ID");
  }
  return name;
}

function validateNames(names) {
  if (!Array.isArray(names) || names.length !== 2) throw new Error("Both player names are required");
  const p1 = String(names[0] || "").trim();
  const p2 = String(names[1] || "").trim();
  if (!p1 || !p2) throw new Error("Both player names are required");
  return [p1, p2];
}

function namesMatch(a, b) {
  if (!Array.isArray(a) || a.length !== 2) return false;
  return String(a[0] || "").trim().toLowerCase() === b[0].toLowerCase() &&
    String(a[1] || "").trim().toLowerCase() === b[1].toLowerCase();
}

function normalizeDateKey(value) {
  const s = String(value || "").trim();
  const match = s.match(/^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2})/);
  if (!match || !DATE_KEY_RE.test(match[1])) return "";
  const parsed = Date.parse(`${match[1]}:00Z`);
  return Number.isNaN(parsed) ? "" : match[1];
}

function resolveOrigin(request, env) {
  const raw = String(env.ALLOWED_ORIGIN || "*").trim();
  if (raw === "*") return "*";

  const allowed = raw.split(/[\s,]+/).filter(Boolean);
  const reqOrigin = request.headers.get("Origin") || "";
  if (allowed.includes(reqOrigin)) return reqOrigin;
  return allowed[0] || "*";
}

function corsHeaders(origin) {
  const headers = {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Max-Age": "86400"
  };
  if (origin !== "*") headers["Vary"] = "Origin";
  return headers;
}

function jsonResponse(body, status, origin) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      ...corsHeaders(origin)
    }
  });
}