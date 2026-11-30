# Northstar Faculty Module

## Run on Windows (PowerShell)
1. Back up your existing `frontend` folder before replacing it with this archive's `frontend` folder. Keep any existing `.env` separately; it is not in this archive.
2. Open the project:
   ```powershell
   cd C:\Users\Minhaj\Desktop\CSE327\frontend
   npm ci
   npm run dev
   ```
3. Open the localhost URL shown by Vite. Select **Faculty** in the top-right **Demo role** selector.

## Six faculty screens
- Dashboard: section/enrollment/session summary.
- Assigned Sections: assigned course details, meeting times and publication status.
- Student Roster: searchable fictional students by section.
- Record Attendance: dated Present/Absent entry, mark all present, save and edit.
- Grade Entry: allowed letter-grade selection, draft save, confirmation before publication.
- Change History: author, time, section and old/new values for saved changes.

## Demo walkthrough
1. Faculty > Record Attendance > choose CSE327 > choose a nonfuture date.
2. Mark all present, change one student's status, save. Reopen the date to edit it.
3. Open Change History to inspect the changes. Refresh to verify persistence.
4. Faculty > Grade Entry > assign every student a grade > Save draft.
5. Student > Grade Sheet: no Fall 2026 grades appear until publication.
6. Faculty > Grade Entry > Publish grades > Confirm publication.
7. Student > Grade Sheet: the Demo Student's published result appears under Fall 2026.
8. Student > Attendance reflects CSE327/CSE331 saved sessions. CSE273 remains the original static sample; original past-semester grades are retained.

## Checks
```powershell
npm run build
npm run lint
npm test
```

## Scope / backend handoff
This is a frontend prototype covering FR06/PB07 and FR11/PB16 UI behavior. It is not production authentication or authorization. The role selector is a demo selector, not sign-in. All students, assigned courses, and grade scales are demonstration data. Confirm the actual university grading scale before integration.

`src/services/faculty.js` contains demo data, validation, record transitions and student projections. `src/pages/FacultyPortal.jsx` provides six views using shared section and roster components. `App.jsx` owns shared state and browser storage (`northstar.faculty.v1`). Save before switching sections, dates, pages or roles: unsaved edits are discarded.

Local storage is browser-specific and user-editable. The history is a demo log, not a secure audit trail. Multiple tabs/users are not synchronized. A storage write failure is reported and does not commit state. For real deployment replace this with the shared backend, authenticated faculty identity, server-side section ownership and enrollment checks, date/term rules, permitted-grade validation, transactional publication, immutable audit records, and authorized student reads. No backend or admin module is included.

No GitHub repository was supplied with this archive; no remote push has been performed. After reviewing locally, stage the intended source files in your existing repository and commit them. Do not commit node_modules, dist or .env.

## Validation in this delivery
Production build and oxlint pass. Four automated tests cover attendance corrections/history, invalid/incomplete dates and records, assignment checks, private drafts, publication visibility and permitted grades. Interactive browser/mobile visual checks could not run in the delivery environment because Chromium was unavailable and its download was blocked; follow the walkthrough locally before your presentation.
