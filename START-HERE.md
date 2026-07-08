# Focus — a planner you and your AI agent share

Hey 👋 — this is a little thing built by Sam Firn (with his AI agent). It's yours to set up and make
your own. Here's the idea, then how to get it running.

## The idea

Most planners are a place *you* type things into. This one is different: it's a shared space for
**you and your AI agent**. You get a clean, visual day / week / month view of everything going on —
and your agent (your Claude) can see it and write to it too. So it plans *with* you: it drops in the
things it finds, checks stuff off as it's done, and nudges you at the right moments.

The magic really lands on your **phone**. Install it to your home screen and it becomes the surface
where you and your agent talk about your life: it adds the dentist appointment it spotted in your
email, briefs you each morning on what's ahead, and reminds you about the goals you told it matter.
You just see your week — in your hand — and tap.

That's the whole pitch: **a visual planner that a helpful agent runs alongside you.**

## This is a *base* — the point is to make it yours

What's in this zip is a clean, working starting point. It's deliberately simple and 100% plain files
so **your Claude can reshape it around how *you* actually work.** Want a habit-streak tracker? A
weekly-review ritual? Your own categories and colors? **Goals your agent checks in on and nudges you
about?** Just tell your Claude — it can edit the app and redeploy in minutes. See `EXTEND-IT.md` for
ready-to-run ideas (and the exact things to say to your Claude to make them happen).

## Set it up (let your Claude drive)

You're on GCP with Claude + OpenClaw, so you can have the exact always-on, on-your-phone setup in a
few minutes:

1. **Unzip this folder** somewhere on your machine.
2. **Hand `FOR-YOUR-CLAUDE.md` to your Claude** and say: *"Set this up for me on my GCP project,
   exactly like this — deploy it to Cloud Run + Firestore and give me the URL."* That file is a
   step-by-step it can execute: enable the APIs, create the database, generate your private key,
   deploy, and hand you back a live link.
3. **Open the link, paste the key once** (your Claude gives it to you), and add a task.
4. **Put it on your home screen:**
   - **iPhone (Safari):** Share → **Add to Home Screen**.
   - **Android (Chrome):** menu ⋮ → **Add to Home screen / Install app**.
   It opens full-screen like a real app.
5. **Tell your Claude to connect + go proactive** — morning look-ahead, evening recap, pulling dated
   stuff from your email onto the calendar, nudging you on your goals. There's a dial in Settings
   (0–3) for how much it chimes in, so you control the volume.

Your data lives in *your* Firestore, gated by *your* key. Nobody else can see it.

## Just want to kick the tires first?

There's a `server.local.js` too — `node server.local.js`, open the printed URL, no cloud needed. A
60-second look before your Claude does the real cloud deploy.

## The files

- `index.html` — the entire app (one file).
- `server.js` — the cloud backend (Cloud Run + Firestore).
- `server.local.js` — optional zero-setup local version.
- `FOR-YOUR-CLAUDE.md` — hand this to your Claude; it's the deploy + connect playbook.
- `EXTEND-IT.md` — the fun part: how to bend this into *your* app, with goals-and-nudges spelled out.

Hope you dig it — genuinely want your honest feedback. 🙏

— Sam ✨
