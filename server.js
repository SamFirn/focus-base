// Focus — © 2026 Sam Firn. All rights reserved. Personal, non-commercial use with
// attribution; not open-source. See LICENSE. https://github.com/SamFirn/focus-base
//
// Cloud Run service. Serves the app (index.html) + a small JSON API backed
// by Firestore. One shared space for you + your agent. Access-gated by a shared key
// (x-focus-key header) so only you two can read/write. This is the always-on version
// (reachable from your phone anywhere). For a no-cloud local trial, see server.local.js.
const express = require('express');
const path = require('path');
const { Firestore } = require('@google-cloud/firestore');

const app = express();
app.use(express.json({ limit: '2mb' }));

const db = new Firestore(); // default project + Cloud Run service-account creds
const EVENTS = db.collection('events');
const SETTINGS = db.collection('meta').doc('settings');
const SECRET = process.env.FOCUS_SECRET || '';

const DEFAULT_SETTINGS = { proactiveLevel: 2, blob: {} }; // proactiveLevel: 0=off 1=low 2=normal 3=high

// ── auth ──────────────────────────────────────────────────────
function auth(req, res, next) {
  const key = req.get('x-focus-key') || '';
  if (!SECRET || key !== SECRET) return res.status(401).json({ error: 'Invalid or missing key' });
  next();
}
// actor from header — the app writes as 'owner', your agent sends x-focus-actor: agent
function actorOf(req) { return (req.get('x-focus-actor') || 'owner').toString().toLowerCase().slice(0, 24) || 'owner'; }

// ── event shape helpers ───────────────────────────────────────
const EVENT_FIELDS = ['name', 'date', 'time', 'timeEnd', 'category', 'priority', 'color', 'recurrence', 'recurEnd', 'completedOn', 'notes', 'reminder'];
function cleanEvent(body) {
  const e = {};
  for (const f of EVENT_FIELDS) if (f in body) e[f] = body[f];
  if (!e.completedOn || typeof e.completedOn !== 'object') e.completedOn = {};
  return e;
}

// ── API ───────────────────────────────────────────────────────
app.get('/api/health', (req, res) => res.json({ ok: true }));

// everything the app needs in one call
app.get('/api/bootstrap', auth, async (req, res) => {
  const [snap, s] = await Promise.all([EVENTS.get(), SETTINGS.get()]);
  const events = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  res.json({ events, settings: s.exists ? s.data() : DEFAULT_SETTINGS });
});

app.get('/api/events', auth, async (req, res) => {
  const snap = await EVENTS.get();
  res.json({ events: snap.docs.map((d) => ({ id: d.id, ...d.data() })) });
});

app.post('/api/events', auth, async (req, res) => {
  const e = cleanEvent(req.body || {});
  if (!e.name || !String(e.name).trim()) return res.status(400).json({ error: 'name required' });
  e.actor = actorOf(req);
  e.createdAt = Date.now();
  e.updatedAt = e.createdAt;
  const ref = await EVENTS.add(e);
  res.status(201).json({ event: { id: ref.id, ...e } });
});

// upsert by client-provided id (the app generates its own ids; keeps them as doc ids)
app.put('/api/events/:id', auth, async (req, res) => {
  const e = cleanEvent(req.body || {});
  if (!e.name || !String(e.name).trim()) return res.status(400).json({ error: 'name required' });
  const ref = EVENTS.doc(req.params.id);
  const snap = await ref.get();
  e.updatedAt = Date.now();
  e.lastActor = actorOf(req);
  if (!snap.exists) { e.actor = actorOf(req); e.createdAt = e.updatedAt; }
  await ref.set(e, { merge: true });
  const after = await ref.get();
  res.json({ event: { id: after.id, ...after.data() } });
});

app.patch('/api/events/:id', auth, async (req, res) => {
  const ref = EVENTS.doc(req.params.id);
  const snap = await ref.get();
  if (!snap.exists) return res.status(404).json({ error: 'not found' });
  const patch = cleanEvent(req.body || {});
  patch.updatedAt = Date.now();
  patch.lastActor = actorOf(req);
  await ref.set(patch, { merge: true });
  const after = await ref.get();
  res.json({ event: { id: after.id, ...after.data() } });
});

app.delete('/api/events/:id', auth, async (req, res) => {
  await EVENTS.doc(req.params.id).delete();
  res.json({ ok: true });
});

// settings (incl. proactiveLevel + the app's own settings blob)
app.get('/api/settings', auth, async (req, res) => {
  const s = await SETTINGS.get();
  res.json({ settings: s.exists ? s.data() : DEFAULT_SETTINGS });
});
app.put('/api/settings', auth, async (req, res) => {
  const patch = req.body || {};
  const clean = {};
  if ('proactiveLevel' in patch) clean.proactiveLevel = Math.max(0, Math.min(3, parseInt(patch.proactiveLevel) || 0));
  if ('blob' in patch && patch.blob && typeof patch.blob === 'object') clean.blob = patch.blob;
  clean.updatedAt = Date.now();
  clean.lastActor = actorOf(req);
  await SETTINGS.set(clean, { merge: true });
  const after = await SETTINGS.get();
  res.json({ settings: after.data() });
});

// ── static app ────────────────────────────────────────────────
// Serve ONLY the app shell for any non-API GET. Never expose server.js/package.json/etc.
app.get('*', (req, res) => res.sendFile(path.join(__dirname, 'index.html')));

const PORT = process.env.PORT || 8080;
app.listen(PORT, () => console.log('Focus listening on ' + PORT));
