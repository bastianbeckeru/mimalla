# Architecture

A map of what `ls` does not tell you: where each surface of the app lives and what the surfaces share. Paths are relative to `src/`.

## Surfaces

| Surface | Route | Entry point | State and logic |
| --- | --- | --- | --- |
| Curriculum viewer | `/[institutionAcronym]/[programSlug]`, optionally followed by `/[effectiveYear]` | `components/curriculum/program-page.tsx` | `server/catalog.ts`, `utils/curriculum.ts` |
| Dashboard | `/dashboard` | `components/dashboard/client-side-dashboard.tsx`, which renders `components/trajectory/trajectory-board.tsx` | `stores/trajectory.ts`, `utils/trajectory/`, `utils/grades.ts`, `utils/grading-scheme.ts`, `hooks/use-history.ts` |
| Builder | `/builder`, or `/builder?curriculum=<id>` to edit a curriculum of the catalog | `components/builder/builder.tsx` | `stores/builder.ts`, `builder/apply.ts`, `builder/draft.ts`, `builder/actions/` |
| Proposal | `/proposals/[proposalId]`, public | `app/(marketing)/proposals/[proposalId]/page.tsx` | `server/db/queries/proposals.ts`, `server/db/queries/reviews.ts`, `server/proposal-rules.ts` |
| Curriculum activity | `/curriculums/[curriculumId]/proposals`, `/curriculums/[curriculumId]/history` and `/curriculums/[curriculumId]/maintainers` | `app/(marketing)/curriculums/[curriculumId]/` | `server/history.ts`, `server/db/queries/history.ts`, `server/db/queries/maintainers.ts`, `server/maintainer-rules.ts` |
| Account | `/account`, and the account menu in the navbar | `components/account/` | `server/auth.ts`, `server/db/queries/users.ts` |

The dashboard spans two component folders: `components/dashboard/` is the shell (sidebar, settings, new trajectory flow) and `components/trajectory/` is the board (grid, enrollment cards, course panel, dialogs).

`utils/trajectory/` is split by what it answers: `layout.ts` (where each card goes), `edits.ts` (whether a change is allowed) and `progress.ts` (what the student has approved).

In `components/trajectory/`, `trajectory-board.tsx` owns the board's state and edits; `use-board-panel.ts`, `use-board-scroll.ts`, `board-sensors.ts`, `board-options.ts` and `edit-feedback.ts` hold its course panel state, scrolling, drag input, dialog options and error messages. `course-panel.tsx` chooses between the desktop panel and the mobile drawer, and `course-panel-content.tsx` is what both show, built from `grade-summary.tsx`, `grading-scheme-editor.tsx` and `course-details.tsx`. `grading-scheme-editor.tsx` owns the assessment list; `assessment-row.tsx`, `assessment-menu.tsx` and `use-scheme-drag.ts` hold each row, its options and the dragging.

## What the surfaces share

`curriculum/` is what every surface builds on: the curriculum file, the grid and the connections. It depends on no surface, and Biome rejects imports from `builder/`, `components/`, `stores/`, `hooks/`, `server/` and `app/` in it.

| Concern | Files |
| --- | --- |
| Connections between courses | `curriculum/connections.ts` (which ones), `curriculum/routing.ts` (their paths), `stores/connections.ts` (hover and selection), `components/curriculum/connections-overlay.tsx` (drawing) |
| Grid layout | `curriculum/grid.ts` (card sizes and positions), `curriculum/periods.ts` (period order and labels), `curriculum/grid-cells.ts` (cell sizes and lookups) |
| Area colors | `curriculum/colors.ts` |
| Course card | `components/curriculum/course-card.tsx` (the card), wrapped for dragging by `components/builder/course-card.tsx`, which `components/trajectory/enrollment-card.tsx` reuses |
| Dragging | `hooks/use-grid-gesture.ts`, in the builder and the dashboard |

`components/curriculum/` is the viewer's folder, but the card and the connections overlay in it are shared too. `types/curriculum.ts` holds the curriculum and catalog types; `types/builder.ts` holds only the builder's draft and actions.

## Files that share a name

| Name | Files |
| --- | --- |
| `course-card.tsx` | `components/curriculum/` (the card), `components/builder/` (its draggable wrapper) |
| `course-panel.tsx` | `components/builder/` (edits a course of a curriculum), `components/trajectory/` (status and grades of an enrollment) |
| `sidebar.tsx` | `components/dashboard/` (the dashboard's), `components/ui/` (the shadcn primitive) |
| `connections.ts` | `curriculum/` (which connections exist), `stores/` (which course has focus) |
| `colors.ts` | `curriculum/` (area colors), `utils/` (generic color helpers) |
| `import.ts`, `export.ts` | `curriculum/` (curriculum files), `utils/trajectory-file/` (trajectory files) |

## Data

- **Curriculums:** revisions in the database. `server/db/queries/catalog.ts` reads the current revision of each curriculum and `server/db/queries/curriculums.ts` saves new ones. `server/catalog.ts` caches those reads under the `catalog` tag, so pages stay static until a call to `app/api/revalidate/`, such as `bun run db:import-curriculum --site`, refreshes the tag. The route under `app/api/curriculums/` serves the current revision of a curriculum to the browser, with its id and the id of its first revision, and `app/api/revisions/[revisionId]` serves any revision by id, cached forever because revisions never change.
- **Program data:** the `program` table holds what a curriculum file leaves out, such as the department and the schedule. `server/db/programs.ts` is the seed data for a fresh database, and `server/db/sample-curriculums/` holds the sample curriculums `scripts/seed.ts` loads.
- **Publishing and proposals:** the builder's "Publicar" and "Proponer cambios" (`components/builder/contribute-button.tsx`, `publish-form.tsx`, `proposal-form.tsx`) validate the request with the schemas in `utils/contribution-requests.ts` and call the server actions in `app/builder/actions.ts`, which check the session and call `server/db/queries/contributions.ts`. That file runs each contribution in one transaction, locks the author's row to enforce the daily limits and the CC BY-SA acceptance, and publishes a new curriculum; `server/db/queries/submissions.ts` decides whether an upload to an existing curriculum becomes a maintainer's revision or a proposal. A refusal is thrown as `Refusal` (`server/db/refusal.ts`) so the transaction rolls back. Before sending, the dialog shows the changes against the current revision (`components/builder/contribution-review.tsx`), loaded with the `findContributionTarget` action. `server/db/queries/institutions.ts` lists the institutions and programs suggested while publishing, served by `app/api/institutions/`, and creates new ones with their slugs; `utils/catalog-search.ts` matches them regardless of accents and case, an institution within its country and a program within its department. A draft opened from the catalog keeps its `source`, the revision it started from, in `stores/builder.ts`.
- **Reviewing proposals:** the proposal page shows the diff, comments, approvals and objections, and whether the proposal can be merged or has conflicts (`components/proposals/`). Its buttons call the server actions in `app/(marketing)/proposals/[proposalId]/actions.ts`, which call `server/db/queries/reviews.ts`: approving merges the proposal into a new revision and moves the current revision, so the action refreshes the `catalog` tag. `server/proposal-rules.ts` holds the pure rules: who approves, community approval and how a proposal merges. Community approval runs when a proposal is opened or listed, never on a schedule: `server/community-approval.ts` settles the due proposals and refreshes the `catalog` tag in `after()`, since a tag cannot be refreshed while a page renders. Its author updates an open proposal from the builder (`/builder?proposal=<id>`), which starts from the current revision with the proposal's side of each conflict (`findProposalStart` in `server/db/queries/proposals.ts`); `updateProposal` in `server/db/queries/contributions.ts` saves it and clears its reviews. The history of a curriculum is cached under the `catalog` tag in `server/history.ts`. Server actions share the session check and zod validation of `server/signed-in-action.ts`.
- **Maintainers:** the layout of a curriculum's pages names its maintainers, read with the cached summary, and the maintainers tab lists them with their last activity (`components/maintainers/`). Its buttons call `app/(marketing)/curriculums/[curriculumId]/maintainers/actions.ts`, which calls `server/db/queries/maintainers.ts`: adding a maintainer, stepping down and an admin's replacement of an inactive one each lock the curriculum and check the rules of `server/maintainer-rules.ts` in one transaction, then refresh the `catalog` tag. Activity is read from existing rows (resolved proposals, comments and revisions), not recorded separately.
- **Revisions:** `curriculum/revisions.ts` diffs two curriculums and merges three, matching courses, areas and tracks by their stable ids. `components/curriculum/revision-diff.tsx` shows a diff on the grid, used by the proposal page, with the details of each change in `revision-changes.tsx`.
- **File format:** `curriculum/schemas.ts`, `curriculum/import.ts` (with `curriculum/file-reading.ts` and `curriculum/file-ids.ts`) and `curriculum/export.ts`. `curriculum/ids.ts` makes the stable ids of courses, areas and tracks (ADR 0007). `public/builder/pdf-to-malla.md` is the guide for writing a file from a PDF.
- **Database (in progress, #52):** Postgres on Neon through Drizzle. `server/db/schema/` holds the tables, `server/db/relations.ts` their relations and `server/db/client.ts` the connection; `server/db/seed.ts` loads institutions and programs, run by `scripts/seed.ts`. `scripts/import-curriculum.ts` stores a curriculum file as a revision. Database tests run on PGlite through `test/database.ts`, without Neon. Rules in `docs/sql-conventions.md`.
- **Trajectory file:** `utils/trajectory-file/`. `columns.ts` defines every sheet's columns once, for the README sheet and the import; `export.ts` builds the sheets, `import.ts` (with `sheets.ts` and `assessments.ts`) validates them and replays the enrollments through `utils/trajectory/edits.ts`, `summary.ts` describes what an import changes, and `workbook.ts` is the only file that touches SheetJS, loaded on demand. The UI is `components/dashboard/backup-settings.tsx` and `components/dashboard/import-trajectory-dialog.tsx`, also opened from the new trajectory flow.
- **Accounts:** Better Auth with Google sign-in only (`server/auth.ts`, handled by `app/api/auth/[...all]/route.ts`), storing users and sessions in the `user`, `session`, `account` and `verification` tables (`server/db/schema/auth.ts`). The browser reads the session through `components/account/auth-client.ts`, so the pages that show the account menu stay static. A user is suggested a username from their Google name; their email is never shown. `scripts/grant-admin.ts` makes a user an admin.
- **Trajectories and revisions:** a trajectory stores the revision of its base curriculum (`revisionId`; `null` for a trajectory made before revisions, which stands for the first revision). `utils/trajectory/base-curriculum.ts` loads that revision and compares it with the current one: `utils/trajectory/revisions.ts` applies a newer revision on its own when only names, codes and other details change, and otherwise `components/dashboard/revision-upgrade-dialog.tsx` asks the student, listing the added and removed courses and the changed credits and prerequisites. Enrollments keep their period, status and grades; enrollments of a removed course go only after the student accepts.
- **Student data:** browser local storage only. The keys are `curriculum-storage` (trajectories, despite its name), `builder-storage` and `preferences-storage`. `stores/legacy-curriculums.ts` and `stores/legacy-course-ids.json` exist only to migrate old trajectories.

## Other docs

- `DESIGN.md`: the fonts and visual rules.
- `GLOSSARY.md`: the domain vocabulary.
- `docs/adr/`: decisions and why they were made. Check each one's status note: ADR 0001 is superseded, and the status note of ADRs 0005 to 0008 (the curriculum hub) says how much of each is implemented.
- `docs/known-problems.md`: known errors in the curriculum files.
- `docs/sql-conventions.md`: rules for the database of the curriculum hub.
- `CONTRIBUTING.md`: commit format, pull request rules and how to add a curriculum.
- `CODING_STANDARDS.md`: rules for writing and reviewing code.
