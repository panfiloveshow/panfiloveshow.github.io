export const MAX_BODY_BYTES = 64 * 1024;
const RATE_LIMIT_WINDOW_MS = 60_000;
const MAX_RATE_LIMIT_BUCKETS = 2000;
const rateLimitBuckets = new Map();

export function setCorsHeaders(res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, GET, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Accept, Authorization, MCP-Protocol-Version, Mcp-Session-Id');
  res.setHeader('Access-Control-Expose-Headers', 'MCP-Protocol-Version, Mcp-Session-Id, WWW-Authenticate');
}

export function getClientIp(req) {
  const realIp = req.headers['x-real-ip'];
  if (typeof realIp === 'string' && realIp.trim()) return realIp.trim();
  return req.socket?.remoteAddress || 'local';
}

export function checkRateLimit(bucketKey, limitPerMinute = 60) {
  const now = Date.now();
  if (rateLimitBuckets.size >= MAX_RATE_LIMIT_BUCKETS) {
    for (const [key, entry] of rateLimitBuckets) {
      if (now - entry.windowStart > RATE_LIMIT_WINDOW_MS) {
        rateLimitBuckets.delete(key);
      }
    }
    while (rateLimitBuckets.size >= MAX_RATE_LIMIT_BUCKETS) {
      const oldestKey = rateLimitBuckets.keys().next().value;
      if (oldestKey === undefined) break;
      rateLimitBuckets.delete(oldestKey);
    }
  }
  const key = bucketKey || 'local';
  const entry = rateLimitBuckets.get(key);
  if (!entry || now - entry.windowStart > RATE_LIMIT_WINDOW_MS) {
    rateLimitBuckets.set(key, { windowStart: now, count: 1 });
    return true;
  }
  entry.count += 1;
  return entry.count <= limitPerMinute;
}

export function sendJson(res, statusCode, payload, extraHeaders = {}, headOnly = false) {
  if (res.writableEnded) return;
  const body = Buffer.from(`${JSON.stringify(payload)}\n`, 'utf8');
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Content-Length', body.length);
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  for (const [key, value] of Object.entries(extraHeaders)) {
    res.setHeader(key, value);
  }
  res.end(headOnly ? undefined : body);
}

export function readRequestBody(req, maxBytes = MAX_BODY_BYTES) {
  return new Promise((resolvePromise, rejectPromise) => {
    const chunks = [];
    let total = 0;
    let settled = false;
    const hardLimit = maxBytes * 2;
    const finishError = (err) => {
      if (settled) return;
      settled = true;
      chunks.length = 0;
      rejectPromise(err);
    };
    req.on('data', (chunk) => {
      total += chunk.length;
      if (total > maxBytes) {
        finishError(Object.assign(new Error('Payload too large'), { statusCode: 413 }));
        if (total > hardLimit) {
          req.destroy();
        }
        return;
      }
      if (!settled) chunks.push(chunk);
    });
    req.on('end', () => {
      if (!settled) {
        settled = true;
        resolvePromise(Buffer.concat(chunks).toString('utf8'));
      }
    });
    req.on('aborted', () => finishError(Object.assign(new Error('Request aborted'), { statusCode: 400 })));
    req.on('error', finishError);
  });
}

export function parseBodyParams(rawBody, contentType = '') {
  const trimmed = rawBody.trim();
  if (!trimmed) return {};
  if (contentType.includes('application/x-www-form-urlencoded')) {
    return Object.fromEntries(new URLSearchParams(trimmed).entries());
  }
  return JSON.parse(trimmed);
}
