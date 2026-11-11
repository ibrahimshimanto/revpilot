# RevPilot

Internal project-delivery and operations platform for the studio (Team Navigators SOP).

## Architecture

- `index.html`: bundled Projects-module frontend (React build, archived 25 Oct 2026). Unchanged
  except that its offline shim was replaced by `revpilot-api.js`.
- `revpilot-api.js`: intercepts the app's `/api/*` calls and serves them from Supabase
  (projects, velocity, workspace members, invitations, document storage). Client-side validation
  rules are kept from the original build; permissions, versioning, status transitions, code
  numbering and file verification are enforced server-side in Postgres functions.
- `signin.html` / `signout.html`: Supabase email + password auth. `/signin-with-chatgpt` and
  `/signout-with-chatgpt` (links inside the bundle) are rewritten to these pages in `vercel.json`.
- `config.js`: Supabase URL and **publishable** key only. Never commit secret/service-role keys.
- `vendor/supabase.js`: supabase-js 2.119.0 UMD build (vendored, no CDN dependency).

## Supabase (project `ogzzpudxxmsnelzqzsga`)

Tables: `members`, `invites`, `projects` (JSON document + pm/version columns), `velocity`,
`project_files`, `app_settings`. Private Storage bucket `project-files` (10 MB limit, path
`<projectId>/<fileId>`). RLS: Super admins see everything; Admins see projects and velocity for
their own PM assignment. Writes go through RPCs: `ensure_member`, `save_project`, `create_invite`,
`revoke_invite`, `accept_invite`, `mark_onboarded`.

## Access

- Workspace owner (first Super admin) is bootstrapped on first sign-in from `app_settings.owner_email`.
- Everyone else joins via an invitation link created in Profile & settings, then creates an account
  with the invited email. A member's PM assignment is the full name they register with.

## Deploy

Static site on Vercel; no build step.
