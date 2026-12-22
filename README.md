# RevPilot 2.0

The new RevPilot app, built from the Figma file "RevPilot 2.0". It is separate from the live app
(`revpilot-sand.vercel.app`), which keeps running unchanged.

## Run it

    npm install
    npm run dev      # opens on http://localhost:5173
    npm test         # health, money and data rules
    npm run build

## Two ways to run

Copy `.env.example` to `.env` to choose.

- `VITE_DATA=demo` (default): fictional sample data, saved only in your browser. Switch person at the bottom of the menu.
- `VITE_DATA=live`: sign in with a RevPilot account and see the real projects. **Read-only**: nothing is written.

## Where things are

- `src/lib/health.ts`: the rules for On track, At risk and Off track. Nothing else decides health, and AI never does.
- `src/lib/lists.ts`: the one list of what needs a person. Home uses it; the bell and morning email will too.
- `src/data/live.ts`: reads projects saved by the current app. It never guesses data that app did not store.
- `src/styles/tokens.css`: colours with the same names as the Figma variables, light and dark.

## Not built yet

New project, Resources, Financials, Onboarding, notifications, the checklist, documents and saving to the database.

## AI drafts

Drafts of project notes and client emails, through Gemini's free plan. See release 7 in `docs/RELEASE_PLAN.md`.

- `src/lib/ai.ts` swaps client names, contacts, emails and amounts for placeholders before sending, and puts them back after. `src/lib/ai.test.ts` checks that nothing private is sent.
- `supabase/functions/ai-draft` is the server function. The Gemini key is the Supabase secret `GEMINI_API_KEY`, never in this repo.
- `supabase/migrations/20261223_ai_drafts.sql` adds AI settings (off by default) and the daily limit.
- With sample data, set `VITE_AI_URL` and `VITE_AI_KEY` to the test project and sign in under Settings, AI drafts.

What a person may see is currently decided in the browser for sample data. Before real data can be changed here, the
database must enforce roles and hidden amounts itself.
