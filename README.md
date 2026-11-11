# RevPilot

Internal project-delivery and operations platform for the studio (Team Navigators SOP).

## Current state

`index.html` is the bundled Projects-module frontend (archived 25 Oct 2026). It runs fully in the
browser: all `/api/*` calls are served by an in-page offline shim that stores data in
`localStorage` (projects, velocity) and IndexedDB (uploaded files, 10 MB limit).

**Implication:** data is per-browser. It is not shared between users or devices, and invitations
are disabled. Moving persistence and sign-in to Supabase is the next phase.

## Deploy

Static site on Vercel. No build step; Vercel serves `index.html` from the repo root.

Never commit secrets, service-role keys or tokens to this repository.
