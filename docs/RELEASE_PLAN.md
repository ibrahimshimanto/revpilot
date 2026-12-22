# RevPilot 2.0 release plan

How the new RevPilot replaces the live app (`revpilot-sand.vercel.app`) in small steps, so nobody gets everything at once and every step can be undone.

## Ground rules

- **`main` stays the live app until the switch-over (release 9).** All new work happens on a `v2` branch, and every push gets its own Vercel preview link to test.
- **Database changes only ever add.** New tables and columns are fine. Renaming or deleting anything the live app uses is not, until the old app is retired.
- **Each change is tried on a copy of the database first.** That copy is a second free Supabase project.
- **The database enforces who sees what.** Before the new app can change any real data, Supabase row-level security must enforce roles and hidden amounts, not just the screen.
- **Each release is small:** one area of the product, 1 to 2 weeks of work. The pilot group tries it on the preview link for 2 to 3 days before everyone gets it.
- **Every release has an off switch.** New areas sit behind a feature setting, so one can be turned off without a redeploy.
- **No secrets in Git.** Keys live only in Vercel and Supabase settings.

## Zero-cost setup

The Owner wants RevPilot to cost nothing to run. This is how each part stays free.

| Part | Free option | Limit to watch |
|---|---|---|
| Code | GitHub, free plan (private repo) | 2,000 minutes a month of automatic tests, plenty for this |
| Hosting | Vercel Hobby, a `.vercel.app` address and preview links | Hobby is meant for non-commercial use. An agency using it for client work is commercial, so Vercel could ask for Pro. |
| Database and sign-in | Supabase free: 2 projects (live plus test copy), 500 MB database, 1 GB files | Database branching isn't free, so the test copy is the second free project. A free project pauses after 7 days without use; the live one is used daily. |
| Emails (invitations, password reset, morning email) | Supabase's built-in email for testing; Resend free plan for real use | Supabase's built-in email only sends a few an hour. Resend free sends 100 a day, 3,000 a month. |
| Scheduled jobs (alerts, morning email) | Supabase pg_cron, or a daily Vercel Cron job | Vercel Hobby runs a scheduled job once a day at most |
| AI features | Gemini API free tier (Google AI Studio key, no card), off until an Owner turns it on | Claude Pro covers building the app, not AI inside RevPilot. On Gemini's free tier Google may use what is sent to improve its products, so RevPilot never sends client names or amounts (see release 7). Free use has per-minute and per-day limits. |
| Building it | Claude Pro (the Owner's plan) | Usage limits, not money: big steps may need to be spread over several sessions |

What does cost money, so we avoid it: a custom domain (optional), Vercel Pro, Supabase Pro, and a paid AI API.

## The releases

| # | Release | Who gets it | What people get | Database changes | If it goes wrong |
|---|---|---|---|---|---|
| 0 | Groundwork | Nobody (internal) | Nothing visible. The new app's code is in GitHub on `v2`, with a preview link and automatic tests on every push. | Test copy of the database set up | Delete the branch |
| 1 | New look, read only | Owner and 2 project managers | Sign in, Home, Projects (including by manager) and project pages with real data. Viewing only; changes are still made in the old app. | None | Stop sharing the preview link |
| 2 | Roles and access | Owner, then Admins | Organizations, the six roles, people with two roles, hidden amounts, invitation links, Settings · Members | Add organizations, members, roles, an original end date, and access rules in the database | Turn off the setting; nothing old was changed |
| 3 | Daily project work | All project managers | Record approvals, part payments, change the planned end (with history), report and clear blockers, Undo, success and error messages | Add date history, blockers, part payments | The old app still works; switch people back |
| 4 | Create and run projects | Project managers | New project (form and copy), edit, pause, resume, cancel, complete and close, checklist, documents, team | Add checklist, documents, project status history | Turn off; finish in the old app |
| 5 | Money | Finance and Owner | Financials, invoices, reminders (opened in your own email), Profit and loss, export, the Finance Home | Add invoice due and sent dates | Turn off Financials in v2 |
| 6 | People and time | Resource manager and team members | Resources, requests, clashes, My bookings, time off, manager workload, their Homes | Add bookings, requests, time off | Turn off |
| 7 | AI help | Everyone, opt in per agency | Drafts of project notes (including the closure report) and drafts of emails to clients, AI settings | AI settings and a daily use count; nothing about AI is stored without a person saving it | Turn AI off in Settings |
| 8 | Finishing touches | Everyone | Global search, saved views, board and timeline, archive, notifications and morning email, dark mode, the first-time tour, the organization switcher, lists | Saved views, notification settings | Turn each one off separately |
| 9 | Switch-over | Everyone | `v2` becomes `main`, and the live address shows the new app | Old columns kept, read only | Point the address back to the old app; it stays ready for 30 days |

After about 30 days without problems, the old app and the database columns only it used are retired.

## Each release, step by step

1. Build it on `v2`. The tests run on every push.
2. Try the database changes on the test copy.
3. Share the preview link with the pilot group for 2 to 3 days. Collect what breaks or confuses.
4. Fix those problems, then give that group (from the table above) access on the live address.
5. Write a short "What's new" note in RevPilot. The first-time tour covers new users.
6. Watch errors in Vercel for a week before starting the next release.

## Release 7: AI help, step by step

What the AI does: it drafts **project notes** (status notes, the closure report) and **emails to clients** (updates, payment reminders). A person always reads, edits and confirms before anything is saved or sent. Writing by hand always works.

What the AI never sees, for now: **client names, contact people or amounts**. RevPilot swaps them for placeholders such as `[Client]`, `[Contact]` and `[Amount due]` before sending, and puts the real values back into the draft when it returns.

1. **Get a key.** The Owner signs in at aistudio.google.com with a Google account and creates a Gemini API key. No card is needed.
2. **Store the key safely.** Save it as a Supabase secret (`GEMINI_API_KEY`) on the test project first, then on live. Never in Git, `config.js`, project docs, or a Vercel variable that starts with `VITE_` (those reach the browser).
3. **Build the server function.** A Supabase Edge Function, `ai-draft`, that:
   - checks the person is signed in, belongs to the organization, and may edit that project;
   - checks AI is turned on for the organization and the person is under the daily cap;
   - gathers only what the draft needs: project notes, milestones, dates, status and blockers;
   - removes client names, contacts and amounts and puts placeholders in their place;
   - asks Gemini's current Flash model for the draft and returns the text. Nothing is stored.
4. **Put the real values back.** The app swaps the placeholders back to the real client name, contact and amounts, inside RevPilot only. Team members never see amounts in a draft, the same rule as everywhere else.
5. **Add the buttons.** "Draft with AI" on the closure report and project notes, and on the client email screen (update or payment reminder). The draft is marked "AI draft, check before saving". The person edits it, then saves the note or opens the email in their own mail app. RevPilot does not send emails for them.
6. **Add AI settings.** Owners only: an on/off switch per organization (off by default), the daily cap per person (start with 20 drafts), and a plain note on what is sent to Google and what never is.
7. **Handle limits and errors.** When Gemini's free limit or the person's cap is reached, or Gemini doesn't answer, show the error toast "AI drafts are unavailable right now. You can write it yourself." The form stays filled in.
8. **Test on the test project.** Check that no request to Gemini contains a client name, contact or amount (log the outgoing text on the test project only), that the cap works, and that turning AI off hides every AI button.
9. **Pilot.** Turn it on for the Owner and 2 project managers for a week, then for everyone.

**Progress (23 December 2026):** steps 1 to 8 are done on the test project "RevPilot test". The `ai-draft` function uses Gemini's `flash-lite` model, which drafts in about 9 seconds; the larger model took over 50. Browser tests confirmed that the requests sent to Gemini contain only placeholders, that turning AI off hides every button, and that the daily cap holds. Nothing is on the live project yet. Step 9, the pilot, comes with release 7 itself, once releases 1 to 6 are live. The code is in `supabase/functions/ai-draft`, `supabase/migrations/20261223_ai_drafts.sql`, `src/lib/ai.ts` and `src/components/ai.tsx`.

Later, when RevPilot earns money: move to Gemini's paid tier, where Google doesn't use the data. The code stays the same; only the key changes. Sending names and amounts can be reconsidered then.

## Decisions needed from the Owner

- Create the second free Supabase project as the test copy.
- AI: decided. Gemini free tier, for project notes and client email drafts, with no client names or amounts sent. The Owner creates the key before release 7.
- Vercel: decided (23 December 2026). Stay on Hobby. If Vercel asks for Pro because of commercial use, move to Cloudflare Pages then; the app is a plain static site, so the move is small.
- Decide whether the morning email is sent by RevPilot or not, before release 8.
- Pick the pilot group for releases 1 to 3.
