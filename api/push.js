import { createHash, createPrivateKey, sign, timingSafeEqual } from 'node:crypto';

/**
 * Tägliche Lern-Erinnerung per Web Push (wie bei Tagwerk).
 * - GET                      → öffentlicher VAPID-Schlüssel (braucht der Browser zum Anmelden)
 * - GET mit Cron-Token       → leerer Push an jedes Gerät, dessen gewählte Stunde jetzt ist
 *                              und an dessen heutigem Tag Wörter fällig sind
 * - POST subscribe / unsubscribe / test
 * Gespeichert pro Gerät: Push-Adresse, Zeitzone, Stunde und die Tage mit fälligen Wörtern.
 * Keine Vokabeln erreichen den Server; den Text baut der Service Worker auf dem Gerät.
 *
 * Umgebungsvariablen: VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, CRON_SECRET,
 * KV_REST_API_URL + KV_REST_API_TOKEN (oder UPSTASH_REDIS_REST_URL + _TOKEN)
 */
const SUBS = 'dodo:push:subs';
const MAX_SUBS = 50;
const PUSH_HOSTS = [/\.push\.apple\.com$/, /^fcm\.googleapis\.com$/, /^android\.googleapis\.com$/, /(^|\.)push\.services\.mozilla\.com$/, /\.notify\.windows\.com$/];

const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
const error = (status, message, code) => json({ error: message, code }, status);
const b64u = (buf) => Buffer.from(buf).toString('base64url');
const idFor = (endpoint) => createHash('sha256').update(`dodo-push|${endpoint}`).digest('hex').slice(0, 32);

function isPushEndpoint(raw) {
  if (typeof raw !== 'string' || raw.length > 1000) return false;
  try {
    const u = new URL(raw);
    return u.protocol === 'https:' && PUSH_HOSTS.some((re) => re.test(u.hostname));
  } catch { return false; }
}

function vapidKeys() {
  const publicKey = process.env.VAPID_PUBLIC_KEY, privateKey = process.env.VAPID_PRIVATE_KEY;
  return publicKey && privateKey ? { publicKey, privateKey } : null;
}

function kvConfig() {
  const url = process.env.KV_REST_API_URL ?? process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.KV_REST_API_TOKEN ?? process.env.UPSTASH_REDIS_REST_TOKEN;
  return url && token ? { url, token } : null;
}

async function kv(command) {
  const cfg = kvConfig();
  const res = await fetch(cfg.url, {
    method: 'POST',
    headers: { authorization: `Bearer ${cfg.token}`, 'content-type': 'application/json' },
    body: JSON.stringify(command),
  });
  const data = await res.json();
  if (!res.ok || data.error) throw new Error(data.error ?? `KV HTTP ${res.status}`);
  return data.result;
}

function vapidAuthorization(endpoint, keys, host) {
  const pub = Buffer.from(keys.publicKey, 'base64url');
  const key = createPrivateKey({
    key: { kty: 'EC', crv: 'P-256', d: keys.privateKey, x: b64u(pub.subarray(1, 33)), y: b64u(pub.subarray(33, 65)) },
    format: 'jwk',
  });
  const header = b64u(JSON.stringify({ typ: 'JWT', alg: 'ES256' }));
  const claims = b64u(JSON.stringify({ aud: new URL(endpoint).origin, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: `https://${host}` }));
  const signature = sign('sha256', Buffer.from(`${header}.${claims}`), { key, dsaEncoding: 'ieee-p1363' });
  return `vapid t=${header}.${claims}.${b64u(signature)}, k=${keys.publicKey}`;
}

async function sendPush(endpoint, keys, host) {
  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { authorization: vapidAuthorization(endpoint, keys, host), ttl: '3600', urgency: 'normal', 'content-length': '0' },
  });
  return res.status;
}

function localClock(tz, now = new Date()) {
  let zone = tz;
  try { new Intl.DateTimeFormat('en', { timeZone: zone }); } catch { zone = 'Europe/Berlin'; }
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23' })
    .formatToParts(now).map((x) => [x.type, x.value]));
  return { hour: Number(p.hour), date: `${p.year}-${p.month}-${p.day}` };
}

function isCron(req) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const a = createHash('sha256').update(req.headers.get('authorization') ?? '').digest();
  const b = createHash('sha256').update(`Bearer ${secret}`).digest();
  return timingSafeEqual(a, b);
}

async function rateLimited(req) {
  const ip = (req.headers.get('x-forwarded-for') ?? 'unknown').split(',')[0].trim();
  const key = `dodo:rl:${createHash('sha256').update(ip).digest('hex').slice(0, 16)}:${Math.floor(Date.now() / 600000)}`;
  try {
    const n = await kv(['INCR', key]);
    if (n === 1) await kv(['EXPIRE', key, 600]);
    return n > 40;
  } catch { return false; }
}

async function loadSubs() {
  const flat = (await kv(['HGETALL', SUBS])) ?? [];
  const out = [];
  for (let i = 0; i + 1 < flat.length; i += 2) {
    try {
      const s = JSON.parse(flat[i + 1]);
      if (isPushEndpoint(s.endpoint)) out.push({ ...s, id: flat[i] });
    } catch { /* kaputten Eintrag überspringen */ }
  }
  return out;
}

async function deliver(id, endpoint, keys, host) {
  const status = await sendPush(endpoint, keys, host);
  if (status === 404 || status === 410) await kv(['HDEL', SUBS, id]); // Gerät hat sich abgemeldet
  return status;
}

export async function GET(req) {
  const keys = vapidKeys();
  if (!keys || !kvConfig()) return error(503, 'Push ist auf dem Server noch nicht eingerichtet.', 'not_configured');
  if (!isCron(req)) return json({ publicKey: keys.publicKey });
  const host = new URL(req.url).host;
  let due = 0, sent = 0;
  for (const s of await loadSubs()) {
    const { hour, date } = localClock(s.tz);
    if (hour !== s.hour || !(s.days || []).includes(date)) continue;
    due++;
    // Höchstens eine Erinnerung pro Gerät und Tag, auch wenn ein Cron doppelt läuft
    if (!(await kv(['SET', `dodo:push:sent:${s.id}:${date}`, '1', 'NX', 'EX', 2 * 86400]))) continue;
    try { if ((await deliver(s.id, s.endpoint, keys, host)) < 300) sent++; } catch { /* morgen wieder */ }
  }
  return json({ ok: true, due, sent });
}

export async function POST(req) {
  const keys = vapidKeys();
  if (!keys || !kvConfig()) return error(503, 'Push ist auf dem Server noch nicht eingerichtet.', 'not_configured');
  if (await rateLimited(req)) return error(429, 'Zu viele Anfragen. Versuch es gleich noch mal.', 'rate_limited');
  let body;
  try {
    const text = await req.text();
    if (text.length > 4000) return error(413, 'Anfrage zu groß.', 'too_large');
    body = JSON.parse(text);
  } catch { return error(400, 'Ungültige Anfrage.', 'bad_request'); }
  if (!isPushEndpoint(body.endpoint)) return error(400, 'Dieser Browser nutzt einen unbekannten Push-Dienst.', 'bad_request');
  const id = idFor(body.endpoint);
  try {
    if (body.op === 'subscribe') {
      const hour = Number(body.hour);
      if (!Number.isInteger(hour) || hour < 0 || hour > 23) return error(400, 'Ungültige Uhrzeit.', 'bad_request');
      const tz = typeof body.tz === 'string' && body.tz.length < 64 ? body.tz : 'Europe/Berlin';
      const days = Array.isArray(body.days) ? body.days.filter((d) => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d)).slice(0, 40) : [];
      if (!(await kv(['HEXISTS', SUBS, id])) && (await kv(['HLEN', SUBS])) >= MAX_SUBS) return error(409, 'Zu viele Geräte angemeldet.', 'too_many');
      await kv(['HSET', SUBS, id, JSON.stringify({ endpoint: body.endpoint, tz, hour, days })]);
      return json({ ok: true });
    }
    if (body.op === 'unsubscribe') {
      await kv(['HDEL', SUBS, id]);
      return json({ ok: true });
    }
    if (body.op === 'test') {
      if (!(await kv(['HEXISTS', SUBS, id]))) return error(400, 'Dieses Gerät ist nicht angemeldet.', 'not_subscribed');
      const status = await deliver(id, body.endpoint, keys, new URL(req.url).host);
      if (status >= 300) return error(502, `Der Push-Dienst hat abgelehnt (${status}).`, 'push_failed');
      return json({ ok: true });
    }
    return error(400, 'Unbekannte Aktion.', 'bad_request');
  } catch {
    return error(502, 'Der Speicher ist gerade nicht erreichbar.', 'upstream_error');
  }
}
