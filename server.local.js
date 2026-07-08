// Focus — © 2026 Sam Firn. All rights reserved. Personal, non-commercial use with
// attribution; not open-source. See LICENSE. https://github.com/SamFirn/focus-base
//
// Local server. Zero dependencies (pure Node). Serves the app (index.html)
// and a small JSON API backed by a local file (tasks.json). One shared space for
// you + your agent, gated by a shared key (x-focus-key header) so only you two write.
//
// Run:  node server.js
// Then open the URL it prints. Your agent talks to the same /api with the key.

const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const ROOT = __dirname;
const DATA_FILE = path.join(ROOT, 'tasks.json');
const KEY_FILE = path.join(ROOT, '.focus-key');
const PORT = parseInt(process.env.PORT) || 8080;

// ── key: from env, or a local .focus-key file, or auto-generated on first run ──
function loadKey() {
  if (process.env.FOCUS_KEY) return process.env.FOCUS_KEY.trim();
  try { return fs.readFileSync(KEY_FILE, 'utf8').trim(); } catch {}
  const k = crypto.randomBytes(18).toString('base64url'); // fresh random key
  fs.writeFileSync(KEY_FILE, k, { mode: 0o600 });
  return k;
}
const SECRET = loadKey();

// ── tiny JSON-file store ──────────────────────────────────────
const DEFAULT_SETTINGS = { proactiveLevel: 2, blob: {} }; // 0=off 1=low 2=normal 3=high
function load() {
  try { return JSON.parse(fs.readFileSync(DATA_FILE, 'utf8')); }
  catch { return { events: [], settings: { ...DEFAULT_SETTINGS } }; }
}
function save(db) {
  const tmp = DATA_FILE + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(db, null, 2));
  fs.renameSync(tmp, DATA_FILE); // atomic-ish write
}

// ── event shape helpers ───────────────────────────────────────
const EVENT_FIELDS = ['name', 'date', 'time', 'timeEnd', 'category', 'priority', 'color', 'recurrence', 'recurEnd', 'completedOn', 'notes', 'reminder'];
function cleanEvent(body) {
  const e = {};
  for (const f of EVENT_FIELDS) if (f in body) e[f] = body[f];
  if (!e.completedOn || typeof e.completedOn !== 'object') e.completedOn = {};
  return e;
}
function actorOf(req) { return (req.headers['x-focus-actor'] || 'owner').toString().toLowerCase().slice(0, 24) || 'owner'; }

// ── http helpers ──────────────────────────────────────────────
function json(res, code, obj) {
  const s = JSON.stringify(obj);
  res.writeHead(code, { 'content-type': 'application/json', 'access-control-allow-origin': '*', 'access-control-allow-headers': 'content-type,x-focus-key,x-focus-actor', 'access-control-allow-methods': 'GET,POST,PUT,PATCH,DELETE,OPTIONS' });
  res.end(s);
}
function authed(req) { const k = req.headers['x-focus-key'] || ''; return SECRET && k === SECRET; }
function readBody(req) {
  return new Promise((resolve) => {
    let b = ''; req.on('data', (c) => { b += c; if (b.length > 2e6) req.destroy(); });
    req.on('end', () => { try { resolve(b ? JSON.parse(b) : {}); } catch { resolve({}); } });
  });
}

// ── server ────────────────────────────────────────────────────
const server = http.createServer(async (req, res) => {
  const u = new URL(req.url, 'http://x');
  const p = u.pathname;
  const m = req.method;

  if (m === 'OPTIONS') { json(res, 204, {}); return; }

  // health is open; everything else under /api needs the key
  if (p === '/api/health') return json(res, 200, { ok: true });

  if (p.startsWith('/api/')) {
    if (!authed(req)) return json(res, 401, { error: 'Invalid or missing key' });
    const db = load();

    // GET /api/bootstrap — everything the app needs at once
    if (p === '/api/bootstrap' && m === 'GET')
      return json(res, 200, { events: db.events, settings: db.settings || DEFAULT_SETTINGS });

    // GET /api/events
    if (p === '/api/events' && m === 'GET') return json(res, 200, { events: db.events });

    // POST /api/events — create with server id
    if (p === '/api/events' && m === 'POST') {
      const e = cleanEvent(await readBody(req));
      if (!e.name || !String(e.name).trim()) return json(res, 400, { error: 'name required' });
      e.id = crypto.randomBytes(8).toString('hex');
      e.actor = actorOf(req); e.createdAt = Date.now(); e.updatedAt = e.createdAt;
      db.events.push(e); save(db);
      return json(res, 201, { event: e });
    }

    // /api/events/:id — PUT (upsert by client id), PATCH, DELETE
    const mId = p.match(/^\/api\/events\/([^/]+)$/);
    if (mId) {
      const id = decodeURIComponent(mId[1]);
      const idx = db.events.findIndex((x) => x.id === id);
      if (m === 'PUT') {
        const e = cleanEvent(await readBody(req));
        if (!e.name || !String(e.name).trim()) return json(res, 400, { error: 'name required' });
        e.id = id; e.updatedAt = Date.now(); e.lastActor = actorOf(req);
        if (idx < 0) { e.actor = actorOf(req); e.createdAt = e.updatedAt; db.events.push(e); }
        else { e.actor = db.events[idx].actor || actorOf(req); e.createdAt = db.events[idx].createdAt || e.updatedAt; db.events[idx] = { ...db.events[idx], ...e }; }
        save(db);
        return json(res, 200, { event: db.events.find((x) => x.id === id) });
      }
      if (m === 'PATCH') {
        if (idx < 0) return json(res, 404, { error: 'not found' });
        const patch = cleanEvent(await readBody(req));
        patch.updatedAt = Date.now(); patch.lastActor = actorOf(req);
        db.events[idx] = { ...db.events[idx], ...patch }; save(db);
        return json(res, 200, { event: db.events[idx] });
      }
      if (m === 'DELETE') {
        if (idx >= 0) { db.events.splice(idx, 1); save(db); }
        return json(res, 200, { ok: true });
      }
    }

    // settings
    if (p === '/api/settings' && m === 'GET') return json(res, 200, { settings: db.settings || DEFAULT_SETTINGS });
    if (p === '/api/settings' && m === 'PUT') {
      const patch = await readBody(req);
      db.settings = db.settings || { ...DEFAULT_SETTINGS };
      if ('proactiveLevel' in patch) db.settings.proactiveLevel = Math.max(0, Math.min(3, parseInt(patch.proactiveLevel) || 0));
      if ('blob' in patch && patch.blob && typeof patch.blob === 'object') db.settings.blob = patch.blob;
      db.settings.updatedAt = Date.now(); db.settings.lastActor = actorOf(req);
      save(db);
      return json(res, 200, { settings: db.settings });
    }

    return json(res, 404, { error: 'no such endpoint' });
  }

  // ── static: serve ONLY the app shell for any non-API GET ──
  if (m === 'GET') {
    return fs.readFile(path.join(ROOT, 'index.html'), (err, buf) => {
      if (err) { res.writeHead(500); return res.end('index.html missing'); }
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
      res.end(buf);
    });
  }
  res.writeHead(405); res.end('method not allowed');
});

server.listen(PORT, () => {
  console.log('\n  ✅ Focus is running.');
  console.log('  ── Open the app:  http://localhost:' + PORT);
  console.log('  ── Your key:      ' + SECRET);
  console.log('     (paste that key into the app the first time, and give it to your agent)');
  console.log('     Data is saved to tasks.json in this folder.\n');
});
