# Focus — a planner you and your AI agent share

**Focus** is a clean, visual day / week / month planner with a twist: it's a shared space for **you
and your AI agent**. You see everything going on at a glance; your agent (e.g. Claude) can read and
write it too — so it plans *with* you, checks things off as they're done, and nudges you at the right
moments. Installed to your phone's home screen, it becomes the surface where you and your agent talk
about your day.

Built by **Sam Firn**. This repo is the shareable "base" version — a working starting point designed
to be deployed and then reshaped to fit how *you* work.

> ⚠️ **License:** source-available for reference and **personal, non-commercial** use, with
> attribution. Not open-source — please don't resell it or pass it off as your own. See
> [`LICENSE`](LICENSE).

## What's inside

| File | What it is |
|------|-----------|
| `index.html` | The entire app — one vanilla HTML/CSS/JS file, no framework, no build step. PWA-ready (installs to a phone home screen). |
| `server.js` | Cloud backend — Express + Firestore, deploys to Google Cloud Run. The always-on version. |
| `server.local.js` | Zero-dependency local version — `node server.local.js`, saves to a local `tasks.json`. No cloud needed. |
| `START-HERE.md` | Human quick-start. |
| `FOR-YOUR-CLAUDE.md` | Hand this to your AI agent — a step-by-step deploy + connect playbook. |
| `EXTEND-IT.md` | How to bend it into *your* app (custom categories, habit streaks, **goals your agent nudges you about**, and more). |

## How it works

- **App ⇄ backend** over a tiny JSON API (`/api`), gated by a shared key so only you and your agent
  can read/write.
- **Two ways to run it:** cloud (Cloud Run + Firestore, reachable from your phone anywhere) or local
  (a single zero-dependency Node file). Same API either way, so the app is identical.
- **Agent attribution:** the app writes as you; your agent sends a header so its changes are tagged
  to it — you can see who did what.
- **Proactivity dial (0–3)** in Settings controls how much your agent chimes in.

## Quick start

1. **Local trial (60 seconds):** `node server.local.js`, open the printed URL, paste the key it
   prints.
2. **Real setup:** hand `FOR-YOUR-CLAUDE.md` to your AI agent and ask it to deploy to your own Google
   Cloud (Cloud Run + Firestore) and connect itself. Then install the URL to your phone's home
   screen.

## The idea

Most planners are a box you type into. This one assumes you have a capable assistant and gives the
two of you a shared, visual place to run your life together. It's intentionally simple so your agent
can keep customizing it for you — see `EXTEND-IT.md`.

---

© 2026 Sam Firn. All rights reserved. See [`LICENSE`](LICENSE).
