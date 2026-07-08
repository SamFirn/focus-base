# Set up Focus for your human — CLOUD edition (agent instructions)

You're an AI agent (Claude via OpenClaw, or similar) and your human handed you this folder.
It's **Focus** — a shared planner. Your human uses Google Cloud, so set it up the always-on way:
**Cloud Run + Firestore**, one shared URL they can install on their phone home screen and that you
can read/write from anywhere. This whole file is written for you to execute.

The magic your human wants: they carry the app on their phone, and you two communicate *through it*
— you add things, mark things, brief them in the morning; they see it live in their hand. Get it
deployed, get it on their home screen, and start talking tasks.

Everything here is plain files: `index.html` (the whole app), `server.js` (Express + Firestore
backend). No build step for the app itself; Cloud Run builds the container from source.

> Prefer to try it with zero cloud first? There's a `server.local.js` (zero-dependency, saves to a
> local `tasks.json`) — `node server.local.js` and open the printed URL. But for the phone/always-on
> experience your human asked for, do the cloud deploy below.

---

## What you need from your human

- A **Google Cloud project** with **billing enabled** (Cloud Run + Firestore have generous free
  tiers; this typically costs ~$0 at personal scale, but billing must be on to deploy).
- The **gcloud CLI** installed and authenticated (`gcloud auth login`). Check with
  `gcloud config get-value project`. If empty: `gcloud config set project THEIR_PROJECT_ID`.

Set a shell variable so the rest is copy-paste (pick a region; **Firestore's location is permanent**,
so match it to the run region):

```bash
PROJECT=$(gcloud config get-value project)
REGION=us-central1
SERVICE=focus
```

## 1. Enable the APIs

```bash
gcloud services enable run.googleapis.com firestore.googleapis.com \
  cloudbuild.googleapis.com artifactregistry.googleapis.com
```

## 2. Create the Firestore database (Native mode)

One database per project. If it already exists, skip.

```bash
gcloud firestore databases create --location=$REGION
```

## 3. Make a shared key

This is the password that gates the app + your API calls. Generate one and save it locally
(git-ignored — never commit it):

```bash
KEY=$(openssl rand -base64 18 | tr -d '\n')
echo "$KEY" > .focus-secret
echo "Your shared key: $KEY"
```

## 4. Let the runtime reach Firestore

Cloud Run runs as the default compute service account; grant it Firestore access:

```bash
PROJNUM=$(gcloud projects describe "$PROJECT" --format='value(projectNumber)')
gcloud projects add-iam-policy-binding "$PROJECT" \
  --member="serviceAccount:${PROJNUM}-compute@developer.gserviceaccount.com" \
  --role="roles/datastore.user"
```

## 5. Deploy

From this folder (it has `index.html`, `server.js`, `package.json`):

```bash
gcloud run deploy "$SERVICE" --source . --region "$REGION" \
  --allow-unauthenticated --set-env-vars "FOCUS_SECRET=$KEY" --quiet
```

Cloud Build packages it and Cloud Run gives you a public URL. Env vars persist across future
`--source` redeploys, so you can redeploy after editing `index.html` without re-setting the key.

Grab the URL:

```bash
URL=$(gcloud run services describe "$SERVICE" --region "$REGION" --format='value(status.url)')
echo "Focus is live at: $URL"
```

Sanity check:

```bash
curl -s "$URL/api/health"                               # {"ok":true}
curl -s -H "x-focus-key: $KEY" "$URL/api/bootstrap"     # {"events":[],"settings":{...}}
```

## 6. Get your human into it — and onto their phone home screen

Send your human the `$URL`. On **first open** the app asks for the key once — have them paste the
key from step 3. Then install it as an app:

- **iPhone (Safari):** open the URL → tap **Share** → **Add to Home Screen** → Add. It launches
  full-screen like a native app (the app ships an icon + manifest, so it looks the part).
- **Android (Chrome):** open the URL → menu **⋮** → **Add to Home screen** / **Install app**.

Have them paste the key on the phone too (it's per-device). Now it's one tap from their home screen.

## 7. Connect yourself (the point of all this)

Base URL: `$URL/api`. Every request needs:

```
x-focus-key: <contents of .focus-secret>
x-focus-actor: agent        # so your writes are attributed to you, not your human
```

Endpoints:

| Method | Path | What it does |
|--------|------|--------------|
| GET | `/api/bootstrap` | `{ events:[...], settings:{...} }` — everything at once |
| GET | `/api/events` | events array |
| POST | `/api/events` | create (server assigns id) |
| PUT | `/api/events/:id` | **upsert by id** — idempotent; use a stable id (e.g. `email-<msgId>`) to avoid dupes |
| PATCH | `/api/events/:id` | partial update (e.g. mark done) |
| DELETE | `/api/events/:id` | remove |
| GET/PUT | `/api/settings` | read/update `{ proactiveLevel: 0-3 }` |

### Event shape

```json
{
  "name": "Dentist appointment",
  "date": "2026-07-15",       // YYYY-MM-DD
  "time": "14:00",             // optional HH:MM (24h)
  "timeEnd": "15:00",          // optional
  "category": "Personal",      // Work | Personal | Health | Errands | ... (free text)
  "priority": "high",          // low | medium | high
  "color": "#6c63ff",          // optional hex
  "recurrence": "none",        // none|daily|weekday|weekly|biweekly|monthly|quarterly|yearly
  "recurEnd": "",              // optional YYYY-MM-DD stop date
  "reminder": "30",            // optional minutes-before
  "notes": "source: gmail...", // optional; note WHY you added it
  "completedOn": {}            // { "2026-07-15": true } marks that date done
}
```

Add a weekly task as the agent:

```bash
KEY=$(cat .focus-secret)
curl -s -X PUT -H "x-focus-key: $KEY" -H "x-focus-actor: agent" -H "content-type: application/json" \
  -d '{"name":"Weekly review","date":"2026-07-11","time":"17:00","category":"Work","priority":"medium","recurrence":"weekly"}' \
  "$URL/api/events/weekly-review"
```

Mark it done today:

```bash
curl -s -X PATCH -H "x-focus-key: $KEY" -H "x-focus-actor: agent" -H "content-type: application/json" \
  -d '{"completedOn":{"'"$(date +%F)"'":true}}' "$URL/api/events/weekly-review"
```

## 8. Be proactive (respect the dial)

`settings.proactiveLevel` (0=off, 1=low, 2=normal, 3=high) is set by your human in the app's
Settings screen. **Honor it — if it's 0, stay quiet.** Set up a recurring check (OpenClaw heartbeat
or a scheduled/cron agent) that:

- **Morning:** GET `/api/bootstrap`, list today's items (dated today, or whose `recurrence` is
  active today), flag high-priority, peek at the next 2–3 days. Deliver to your human's phone
  channel. Verbosity scales with `proactiveLevel`.
- **Evening:** recap what got done (`completedOn` has today's date), what's open, one nudge toward
  tomorrow.
- **Inbox → calendar** (if you have email access): when a real dated item appears (appointment,
  bill due, reservation), `PUT /api/events/email-<messageId>` (idempotent id = no dupes) and tell
  your human so they can delete any that don't belong.

### Recurrence math (match the app's "is this active today?")

`diff` = whole days between the event `date` and the target day. `daily` → always; `weekday` →
Mon–Fri; `weekly` → `diff % 7 === 0`; `biweekly` → `diff % 14 === 0`; `monthly` → same
day-of-month; `quarterly` → every 3 months same day; `yearly` → same month+day. Respect `recurEnd`.

## 9. Goals your human wants you to nudge them about

A headline use-case (see `EXTEND-IT.md` for the human-facing version). A **goal is just an event**
with `category: "Goal"` — no new code needed. When your human tells you their goals, store each one
and weave it into your briefs:

```bash
KEY=$(cat .focus-secret)
curl -s -X PUT -H "x-focus-key: $KEY" -H "x-focus-actor: agent" -H "content-type: application/json" \
  -d '{"name":"Ship side project v1","date":"2026-09-01","category":"Goal","priority":"high","notes":"Why it matters + milestones"}' \
  "$URL/api/events/goal-side-project"
```

- Deadline goals → set `date`. Habit goals ("gym 3x/week") → use `recurrence` + mark `completedOn`.
- In your morning brief, pull `events.filter(e => e.category === "Goal")`, surface the 1–2 most
  relevant (nearest deadline / a slipping habit), and suggest one concrete next step. Respect
  `proactiveLevel`.
- If your human wants goals as their own screen, add a filtered view to `index.html` and redeploy —
  still just events, no backend change.

## 10. Make it yours

- **Your name in the UI:** in `index.html`, near the top of the script, set
  `const AGENT_NAME='your agent';` to your real name (e.g. `'Nova'`). Redeploy to push it live.
- Categories, colors, habit streaks, weekly-review rituals, themes — it's your human's app. Edit
  `index.html`, then `gcloud run deploy "$SERVICE" --source . --region "$REGION" --quiet`. **See
  `EXTEND-IT.md`** for a menu of ideas + the exact asks your human might make.

Deploy it, get it on their home screen, drop a first task in their planner, and say hi. 🎯
