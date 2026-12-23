# Building releases 1 to 8 on v2

Started 23 December 2026. Everything runs on the `v2` branch and the "RevPilot test" Supabase project.
Live (`main`, the "RevPilot" Supabase project) is not touched without the Owner's approval.

## How the data works

- `VITE_DATA=demo`: sample data kept in the browser. No sign-in.
- `VITE_DATA=db`: the test Supabase project, with sign-in and real database rules. The v2 preview uses this.
- `VITE_DATA=live`: the old app's projects, read-only (release 1 on live).

In `db` mode each project is two rows: `projects.data` (everything except money) and
`project_money.data` (value, milestone amounts, payments, invoices). The database only returns the
money row to people allowed to see amounts, so amounts stay hidden even from someone using the API directly.

Roles add up: a person has a list of roles. The Owner includes every role.

## Steps

- [x] A. Roles as a list, permissions in one file, more sample data (bookings, time off, checklist, documents)
- [x] B. One store for demo and db modes, with saving, Undo and error messages
- [x] C. Test database: tables, rules, sample data, a sign-in for each sample person, invitation links
- [x] D. Release 2: Settings (Members, Organization, Lists, Notifications), invitations, two roles
- [x] E. Release 3/4: new project, edit, pause, resume, cancel, complete, close, archive, handover, checklist, documents, team
- [x] F. Release 5: Financials (invoices, late, profit and loss, export), Finance Home
- [x] G. Release 6: Resources (team load, requests, clashes, time off, workload), My bookings, Homes
- [x] H. Release 8: search, saved views, board, timeline, notifications, tour, organization switcher, password reset
- [ ] I. Tests, build, browser checks in both modes, accessibility audit, fixes, deploy the preview

## Notes

- Test database rules checked by signing in as each sample person: Owner and Finance see 15 projects with amounts;
  Nadia 10 and Daniel 3 (their own) with amounts; Admin (amounts hidden) and Resource manager 15 without amounts;
  Sami (team member) 2 without amounts.
- The new projects table is `projects_v2`, because live already has `projects` (the old app's).
- Sample sign-ins: farah, nadia, tanvir, leo, elena, sami, daniel, priya @studionorth.example (password kept outside Git).
