# Changelog

All notable changes to TalentFlow AI V3 are documented in this file.

## [Unreleased] - UX & Documentation Pass
### Added
- `ConfirmDialog` accessible modal (`client/src/components/ui/ConfirmDialog.jsx`) for candidate rejection, user deactivation, and registration rejection.
- Shimmer skeleton loader mode (`LoadingState variant="skeleton"`) and CSS shimmer keyframes (`client/src/index.css`).
- Candidate sorting (`Newest`, `Highest Score`, `Lowest Score`, `Name A–Z`), result count indicator, and one-click filter reset in `CandidatesPage.jsx`.
- Search, status filtering, and action feedback banners in `JobsPage.jsx` and `HistoryPage.jsx`.
- Project documentation: `docs/CURRENT_WORK.md`, `docs/UX_ENHANCEMENTS.md`, `docs/INTERNSHIP_PROGRESS_REPORT.md`, and `CHANGELOG.md`.

### Fixed
- `HistoryPage.jsx`: Fixed broken `New Analysis` / `Start New Evaluation` links (`/` → `/app` with `candidate:upload` permission check) and wrapped table in `.table-responsive` for mobile/tablet viewports.

## [3.1.0] - 2026-12-24
### Added
- Role-differentiated Team Review forms (`REVIEWER` Technical Scorecard vs `HIRING_MANAGER` HR Evaluation vs `RECRUITER` Screening), 3-stage review progress tracker, and `PATCH /api/feedback/:id` author editing.
- `GET /api/admin/feedbacks` and Admin Submitted Team Reviews table (`AdminPage.jsx`).
- `candidate:notes` UI card on `RunPage.jsx` and granular `admin:*` sidebar permission gating in `WorkspaceLayout.jsx`.
- Admin Registration Approval workflow (`PENDING` → `APPROVED` / `REJECTED`) for `RECRUITER`, `HIRING_MANAGER`, and `REVIEWER`.
- Collapsible job assignment controls in Admin Users and default org-level job visibility for `HIRING_MANAGER` and `REVIEWER` when `assignedJobIds` is empty.

## [3.0.0] - 2026-12-05
### Added
- Isolated `talentflow_cyphermatrix_v3` MongoDB database namespace.
- Parallel post-parser DAG (`skillsAnalysis`, `resumeIntegrity`, `verifyRepository`, masked `draft` questions) via `Promise.all(branches.map(settled))`.
- Deterministic `v3.1` scoring rubric (merged dated work history, separate internships, evidence-gated projects, `insufficient_evidence` hold).
- Public GitHub `README.md` / `package.json` verification (`repositoryEvidence.service.js`).
- 4-role RBAC, organization/job scoping (`access.service.js`), `BLOCKED` security review hold (`409 REVIEW_REQUIRED`), immutable `ResumeVersion` tracking, and `/demo` trial sandbox.
