# BountyBoard

A phone-first bounty decision tracker for Solana builders.

**Started:** 10 Dec 2026 · **Status:** fresh MVP, no users or traction claimed

## Problem

Bounty listings are usually judged by their headline reward. That number hides
the things that actually decide whether the work is worth it:

- how many places actually get paid,
- how many submissions are already competing for those places,
- how much time is left before the deadline,
- how much effort the deliverable really takes, and
- hidden risk flags — paid tasks, KYC, scoring by audience reach or referral
  sign-ups, AI-content bans, wallet-funding requirements, or eligibility rules
  that exclude you before you start.

Builders who work phone-only feel this hardest: every listing is a long page, a
login wall, and a decision made with incomplete numbers. BountyBoard compresses
that decision into one comparable score plus a plain go / no-go checklist, so
effort goes to listings with a realistic chance of paying.

## What it does

- **Opportunity board** — cards ranked by score, with search, verdict filter
  (GO / MAYBE / NO-GO), and sorting by score, deadline, or reward.
- **Transparent scoring (0–100)** — reward 25, paid places 20, competition
  (submissions per paid place) 25, effort 15, deadline runway 15, minus
  risk-flag penalties. The breakdown is shown on every card; nothing is a
  black box.
- **Risk flags** — paid task/purchase, KYC, audience/reach scoring,
  AI-content ban, wallet funding/trading volume, referral scoring, region or
  eligibility mismatch, extra platform sign-up, and multi-week commitment.
  AI-content bans and eligibility mismatches are hard NO-GOs for this workflow.
- **Deadline urgency** — days left, with urgent/expired states, computed from
  the device date.
- **Go / no-go checklist** per opportunity, including “verify” items whenever a
  number is unknown instead of silently guessing.
- **Add your own opportunity** — title, sponsor, reward, paid places,
  submissions, deadline, effort, risk flags, listing URL, and notes. Entries
  are scored immediately and saved in the browser's local storage on that
  device only. They can be deleted individually or cleared in bulk.
- **Sample data** — the board ships with a clearly labelled snapshot dated
  **10 Dec 2026** (Build Station: Winter Challenge, Corium, Anna AI Messenger,
  Raenest, OOBE Protocol, Superteam UK Internships). It is demonstration data,
  not a live feed.

## How to run

No build step, no server, no account.

1. Download or copy this folder (`index.html`, `styles.css`, `scoring.js`,
   `app.js`) to a phone or computer, keeping the four files together.
2. Open `index.html` in a browser.

That is all. The app makes **no network calls** on load (listing links only
open when tapped), connects **no wallet**, and stores custom entries only in
local storage. If local storage is unavailable in a particular browser or
file-viewer, the board and scoring still work; custom entries just will not
persist between visits.

## Honest current limitations

- **Sample data goes stale.** Submission counts, deadlines, and rewards change
  daily. The snapshot is dated 10 Dec 2026 and must be re-checked against the
  live listing before acting.
- **The score is a heuristic, not a prediction.** Weights are a first,
  opinionated model. A high score cannot guarantee selection or payment, and a
  low score does not prove a listing is worthless for someone with different
  skills, eligibility, or audience.
- **Unknowns are neutral, not verified.** Missing reward, paid-place,
  submission, or deadline values score in the middle and are flagged in the
  checklist. Filling them in from the live brief improves the decision.
- **Effort is self-reported.** The 1–5 effort level depends on the builder's
  own estimate; the app cannot read a brief and judge real workload yet.
- **No live data, accounts, sync, or notifications.** Entries live on one
  device/browser. Clearing browser data deletes custom entries.
- **No submission automation.** BountyBoard helps decide; it does not register,
  post, submit, message anyone, or connect a wallet.
- **Accessibility is basic.** Semantic landmarks, labels, focus outlines, and
  44px touch targets are in place, but the MVP has not had a full screen-reader
  or contrast audit.

## Next steps

1. Use it for real decisions during the Winter Challenge and record where the
   score disagreed with the outcome; tune weights from that evidence.
2. Add an “actual result” field (submitted / placed / paid / skipped) so the
   model can be reviewed against reality instead of vibes.
3. Add import/export of custom entries (JSON) so a phone-only builder does not
   lose their board when switching browsers.
4. Explore a read-only listing import only if a stable, permitted public data
   source exists — no scraping behind logins, no fabricated live numbers.
5. Add deadline reminders that work without an account, if they can be done
   honestly on-device.

## Files

| File | Purpose |
|---|---|
| `index.html` | Page structure and add-opportunity form |
| `styles.css` | Mobile-first styling |
| `scoring.js` | Pure scoring/checklist logic (also unit-tested with Node) |
| `app.js` | Sample snapshot, rendering, filters, local persistence |
| `README.md` | This file |
| `race-update-plan.md` | Build Station registration draft, video script, caption, checklists |
