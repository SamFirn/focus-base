# Make it yours — extending Focus

Focus is a **base**, not a finished product. It's one `index.html` (the whole app) and one
`server.js` (the backend) — no framework, no build step — precisely so you can bend it around how
*you* work. The way you do that is: **tell your Claude what you want, and it edits the app.**

This file is written for both of you — a human-readable menu of ideas, plus enough detail that your
Claude can implement any of them. For each one there's a plain-English thing you can say to your
Claude to make it happen.

---

## ⭐ Goals your agent nudges you about

This is the one Sam wanted to highlight. The idea: you tell your agent the goals that actually
matter to you ("ship the side project," "gym 3x/week," "call mom every Sunday"), and it keeps them
in front of you — weaving a gentle nudge into your morning brief, celebrating progress, flagging the
ones you've been ignoring.

**The elegant part: this needs zero new code to start.** A goal is just an event with a `Goal`
category. Your agent already reads every event via `/api/bootstrap`, so it can track and nudge on
goals immediately.

**Say to your Claude:** *"Add my goals to Focus and start nudging me about them in your morning
brief. My goals are: [list them]. Check in on the recurring ones and tell me when I'm slipping."*

Under the hood your Claude would:

- Store each goal as an event with `category: "Goal"`, a target `date` (deadline) or a `recurrence`
  (for habit-style goals like "gym 3x/week"), and the details in `notes`. Example:
  ```bash
  KEY=$(cat .focus-secret)
  curl -s -X PUT -H "x-focus-key: $KEY" -H "x-focus-actor: agent" -H "content-type: application/json" \
    -d '{"name":"Ship side project v1","date":"2026-09-01","category":"Goal","priority":"high","notes":"Why it matters: portfolio piece. Milestones: auth → deploy → launch."}' \
    "$URL/api/events/goal-side-project"
  ```
- In its **morning brief**, pull `events.filter(e => e.category === "Goal")`, mention the 1–2 most
  relevant (nearest deadline, or a habit that's been missed), and suggest one concrete next step.
- Mark progress with `PATCH` on `completedOn` for recurring goals so streaks show in the app.

**Want it more first-class?** Tell your Claude *"give goals their own screen in the app."* It can add
a Goals view to `index.html` (filter by the `Goal` category, show progress bars, a streak count) and
redeploy — no backend change needed, since goals are just events.

---

## Other ready-to-run ideas

Each is a one-sentence ask to your Claude. They're all doable because the data model is open and the
app is a single file.

- **Habit streaks** — *"Add a habit tracker with streak counts."* (Recurring events already store
  per-day completion in `completedOn`; your Claude can surface streaks.)
- **Weekly review ritual** — *"Every Sunday evening, walk me through last week and help me plan next
  week."* (A scheduled agent run that reads the week and drafts a plan.)
- **Your categories & colors** — *"Change the categories to Work / Music / Family / Fitness and make
  Fitness green."*
- **Focus-time blocking** — *"When my day has gaps, suggest a block to work on my top goal."*
- **Inbox → calendar** — *"Watch my email and add real appointments/bills to Focus automatically."*
- **Smart nudges, your style** — *"Nudge me like a hype coach, not a nag,"* or *"only ping me about
  high-priority stuff before noon."* (Tune tone + the `proactiveLevel` behavior.)
- **A different look** — *"Make the theme match my aesthetic"* — fonts, accent color, layout. It's
  all CSS in the one file.

## How your Claude changes things (the mechanics)

- **App/UI changes:** edit `index.html`, then redeploy: `gcloud run deploy focus --source . --region
  us-central1 --quiet`. No build step; changes go live in a couple minutes.
- **Behavior/nudging changes:** those live in *your agent's* setup (its heartbeat/scheduled runs and
  instructions), not the app — so your Claude just adjusts how and when it reads Focus and messages
  you. Nothing to redeploy.
- **New data fields:** the API stores a fixed set of event fields (see `FOR-YOUR-CLAUDE.md`). For
  most ideas the existing fields + `category` + `notes` are plenty. If you want brand-new fields,
  your Claude can extend `server.js`'s `EVENT_FIELDS` and redeploy.

## The spirit of it

Don't treat this as software you have to accept as-is. Treat it as a **conversation with your agent
about how you want your life organized** — and the app is just the surface that conversation happens
on. The more you tell your Claude how you actually work, the more this becomes uniquely yours.

Have fun with it. 🛠️
