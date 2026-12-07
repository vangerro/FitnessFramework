# FitnessFramework — Product vision

**Single source of truth** for what we build and why. Update this document when product scope or behavior changes; implementation should follow it.

## Mission

Making the world a fitter place.

## Business model

**B2B** — we sell to fitness trainers. Trainers pay for tools that make client management easier; their clients use the app to track progress trainers can review.

## Pain point

Trainers juggle many clients across spreadsheets, messages, and ad-hoc notes. It is hard to see who is progressing, who stalled, and how to adapt programming. We centralize client tracking and give trainers a clear visual overview so they spend less time chasing data and more time coaching.

## Personas

| Persona | Description |
|---------|-------------|
| **Client** | Tracks own workouts, weight, and circumference, including weight and circumference from an iPhone home screen, and weight from a FitFort scale on the Tracking page. May connect to one or more trainers. |
| **Trainer** | Enables a public username, accepts client connection requests, reviews linked clients’ data. |
| **Dual** | Trainers use the same **Tracking** and **Plans** tabs as clients, and a **Clients** tab to review linked people. |

## Core loop

1. Client logs weight and circumference on the Tracking tab, and keeps a training plan on the Plans tab. A plan is a list of days. Each day has exercises with target sets, reps, and weight. Tapping a day logs the weights actually lifted. The Plans tab’s This week section groups this week’s sessions by plan day. Each day lists its exercises. Day Edit and Delete change the whole session. Exercise Edit and Delete change only that exercise, and deleting the last exercise removes the session. Each exercise shows this week’s volume, session count, volume change against last week, and last week’s volume. Tapping the exercise shows every tracked set, read-only. Weight and circumference entries, and logged sessions under a plan day, also have Edit and Delete, and Edit opens under that entry.
2. Trainer reviews progress on a dedicated dashboard (charts and summaries).
3. Trainer adapts programming and coaching based on trends.

A FitFort scale weigh-in on the Tracking page is saved into that user's weight log while they are standing on the scale.

## Connection model

- Trainer chooses a unique **public username** during **registration** (trainer role). Trainer mode cannot be enabled later from settings.
- **Only clients** (users without a trainer profile) can send connection requests to trainers.
- Client finds the trainer by username and sends a **connection request**.
- Trainer **accepts** or **rejects**; only **active** links grant data access.
- Either party can **revoke** an active link.

## MVP scope

### Implemented

- [x] Product vision document and Cursor rule
- [ ] Trainer profile (`trainer_username`, optional `display_name`)
- [ ] Connection requests (pending → active / rejected / revoked)
- [ ] Trainer read-only access: client weight, measurements, workouts (including tracked session weights)
- [ ] Client UI: connect to trainer by username
- [ ] Trainer UI: request inbox, client list, per-client detail with charts
- [x] iPhone home-screen logging for weight and circumference
- [x] Tracking tab: weight and circumference on one screen
- [x] Plans tab: days with target sets, session logging (edit/delete), and a weekly comparison
- [x] Trainers use the same Tracking and Plans tabs, plus Clients
- [x] FitFort scale: Tracking page saves a Bluetooth weigh-in into the user's weight log

### iPhone home screen

Clients log **weight (kg)** and **circumference** from the same website, added to an iPhone home screen (Safari → Share → Add to Home Screen). A log date is today or earlier. Circumference points are chest, waist, arms, shoulders, legs, and calves. Each point is optional. One chart over time starts with a single measurement. Selecting another adds it to the same chart, and selecting one that is already shown keeps only that measurement. A line skips a missing point and connects to the next logged value. Weight is charted over time as well. Entries can be edited or deleted. Workout logs are entered in the app, not from the home-screen shortcut.

- Same account and data as the website. Trainers still read linked clients’ entries.
- Logging needs a network connection to the server. There is no offline mode.
- This is not a native App Store app.
- The home-screen icon logs typed weight. A FitFort scale weigh-in is saved from Chrome on a Mac or Android phone into the same account, and then shows on the iPhone.

### Data (MVP)

| Data | Client | Trainer |
|------|--------|---------|
| Weight entries | Read/write own | Read linked clients |
| Circumference (chest, waist, arms, shoulders, legs, calves; each optional) | Read/write own | Read linked clients |
| Workout plans (days, exercises, target sets and weights) | Read/write own | Read linked clients |
| Logged sessions (weights lifted on a plan day; edit or delete after logging) | Read/write own | Read linked clients |
| Birthday | Write own; age is calculated from it | See the calculated age of linked clients |

Weight, circumference, and session dates must be today or earlier. A FitFort scale weigh-in is a weight entry for today.

### FitFort scale

FitFort scales of this kind advertise over Bluetooth as **QN-Scale**. The Tracking page connects to the scale and saves the locked weight, in kilograms, on today's date.

- Step on the scale so it wakes up, tap **Weigh in**, and choose QN-Scale. Stay on it until the weight locks. The entry can be edited or deleted like a typed weight. Stepping on again saves another entry.
- Chrome on a Mac, Windows, or an Android phone opens the Bluetooth connection. The page is the site over https, or localhost.
- The iPhone home screen logs typed weight. A weight saved from Chrome shows in that same account on the phone.
- Trainers see the entry with the rest of a linked client's weight.

### Principles

1. **Privacy by link** — trainers only see clients with an active relationship.
2. **Trainer at signup** — `trainer_username` is set only when registering as a trainer; clients cannot upgrade to trainer later.
3. **Minimal lookup** — public trainer lookup exposes username and display name only (no email).
4. **Iterate in doc first** — new integrations or business rules go here before code.

## Later (not in MVP)

- Invite codes as an alternative to username
- Workout plan generation
- Trainer-assigned workout plans
- Email/push notifications for connection requests
- Calorie tracker synchronization
- Other fitness equipment and wearable integrations
- Organization/team accounts and subscription billing
- Native App Store app
- Offline logging

## MVP status log

| Phase | Status |
|-------|--------|
| P0 — Product doc + Cursor rule | In progress |
| P1 — Database + trainer API | Pending |
| P2 — Client connect UI | Pending |
| P3 — Trainer dashboard UI | Pending |
| P4 — iPhone home-screen weight and circumference logging | Done |
| Tracking-only workouts (no plan generation) | Superseded by plans |
| Tracking tab + plans with weekly review | Done |
| FitFort scale Bluetooth weigh-in | Done |
