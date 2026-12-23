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
- [x] I. Tests, build, browser checks in both modes, accessibility audit, fixes, deploy the preview
- [x] J. About this project (Owner's request, 23 December): industry, platforms, summary, in scope and not in scope,
  and links, on the Overview, in New project and in Edit. Industries and Platforms are new lists in Settings.
  Designed first in Figma, section "Project details: client, scope and links".

## Notes

- Test database rules checked by signing in as each sample person: Owner and Finance see 15 projects with amounts;
  Nadia 10 and Daniel 3 (their own) with amounts; Admin (amounts hidden) and Resource manager 15 without amounts;
  Sami (team member) 2 without amounts.
- The new projects table is `projects_v2`, because live already has `projects` (the old app's).
- Since 23 December the test database holds a copy of the live projects instead of the sample agency (see below).
  The browser's sample data (demo mode) is unchanged.

## Test results (23 December 2026)

- 42 unit tests: permissions, money (currencies never added), forecasts, bookings and clashes, saving a project as two rows, CSV export.
- 26 browser checks with sample data, one for each main action, across all six roles.
- 18 browser checks against the test database, signing in as Nadia, Sami, Tanvir, Leo, Elena, Farah and a newly invited person.
- Accessibility scan (axe, WCAG 2.2 AA): no problems on 22 pages in light and dark mode, plus search and the tour.
- Bugs found and fixed: the tour looped on its first step; the invitation link lost its token; notifications from team members
  were refused; the "Book a person" button did nothing; Owners saw "My bookings"; blockers from team members had no size limit.

## About this project (23 December 2026)

- The details live in the project row everyone on the project can read, never with the amounts. Team members see them but can't edit.
- Links open in a new tab and only web addresses (http or https) are kept; "javascript:" and similar are refused when saving and again when showing.
- AI drafts now get the industry, platforms, type, summary and scope, still with the client's name, contact and amounts taken out. Links are never sent.
- No database change was needed. Agencies made before this get default Industries and Platforms lists until they edit them.
- Checks: 54 unit tests (12 new), 9 browser checks with sample data (no accessibility problems in light or dark mode, no sideways
  scroll on a phone), and 3 against the test database. Booking app redesign and Fleet tracker app in the test database have sample details.

## Test database holds a copy of live (23 December 2026)

- All sample and test entries were cleared, then the live projects were copied in, converted to the new format.
  Live was only read, never changed. No client data is kept in this repository.
- Sign-ins exist only for the agency's Owner and its project managers; the password is kept outside Git and no emails were sent.
- Projects imported into the old app had no onboarding checklist, so they start with nothing left to tick.
- The old app never stored invoice due dates, so no payment shows as late yet.
- The browser test scripts that sign in as the sample agency's people no longer apply to the test database.

## Still open

- The test database uses today's real date while the sample projects are dated 2027, so nothing shows as late there yet.
  The sample data in the browser keeps the 10 March 2027 story.
- Password reset emails come from Supabase's built-in email, which sends only a few an hour, and the reset link needs the
  preview address added under Supabase, Authentication, URL configuration.
- Morning email is not sent: the Owner decides before release 8.
- Nothing is on live yet. Going live needs: the schema on the live database, the two functions deployed there, the Gemini key added,
  and v2 merged into main. Each needs the Owner's approval.
