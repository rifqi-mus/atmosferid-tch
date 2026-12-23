# Implementation notes

## Environment (server only)
Required before enabling authenticated routes: `PORTAL_ORIGIN`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` (server secret only), `GOOGLE_AI_STUDIO_API_KEY`, `REDIS_URL`, and private Supabase Storage setup. Do not place any of these in `frontend/` or commit them. Use Supabase Auth OTP with verified JWTs; API must verify JWT and project ownership before querying or enqueueing work.

## Integration order
1. Add Supabase migrations and RLS for the nine project tables in `blueprint.md`.
2. Add authentication/session and project ownership middleware; enforce all generation gates server-side.
3. Wire OTP, interview persistence, brief versioning and consent.
4. Add Redis queue and worker adapters for Google AI Studio and server-side STT.
5. Add isolated demo publishing, private token lifecycle and Playwright checker. Promote only passing versions.
6. Add revision `postMessage` protocol with exact origin allowlists and admin/PM role-scoped dashboard.

## Generate queue
API and worker are separate processes. API validates session ownership, profile, three consents, latest brief completeness/approval, and optional admin approval before adding BullMQ job. Worker rechecks those gates, calls Google AI Studio, uploads HTML to a private Supabase Storage bucket, checks the `DEMO_PUBLIC_ORIGIN` route with Playwright at 375 and 1366 pixels, then activates the new version. The API demo route validates a random expiring token and streams the private object as HTML from a configured origin distinct from the portal. A failed check leaves the prior demo active. Supabase Storage itself serves HTML as `text/plain`, so it is only private object storage, not the browser demo host.

Install dependencies separately in `backend/api` and `worker`. API: `npm run dev`. Worker: `npm run generate`. Install Playwright Chromium in the worker runtime using the Playwright-supported browser installation for that deployment image. Configure values from `.env.example` in the process secret store; do not commit real `.env` files.

Production deployment remains disabled until provider credentials, legal consent text, retention policy, private Storage bucket, and runtime are configured.

## Audio transcription
Browser records through `MediaRecorder` after explicit microphone permission, with a 120-second client cap. The API requires a valid project-owner JWT, accepts one audio file up to 20 MB in supported browser formats, sends it as inline audio to Google Gemini with an Indonesian-only verbatim transcription instruction, and keeps bytes only in memory for that request. The response is an editable transcript; it is not sent to interview until the client presses the normal send button. No audio object is persisted.

## Visual revisions
The portal embeds the active signed demo URL in a sandboxed iframe on a separate origin (`allow-scripts allow-same-origin allow-forms`). Parent accepts selection messages only from the iframe's exact origin and `contentWindow`. The embedded bridge accepts revision-mode messages only from configured `PORTAL_ORIGIN` and `parent`. Selecting tagged regions reports `data-atm-id`; the portal caps selection at five and requires 15 characters per item plus explicit confirmation. Revision workers update only the selected IDs according to the prompt, run the same viewport/console checker, and promote with an active-version compare-and-set. Failed revisions retain the base pointer and version.

## Admin/PM dashboard
`GET /v1/admin/dashboard` requires a verified Supabase user whose server-stored `client.is_admin` is true. It returns up to 100 recent projects, latest brief, ordered transcript, demo versions and recorded Google token usage. Migration `002_admin_roles.sql` removes self-service table-wide update and grants only profile columns, so a user cannot set their own admin flag. Bootstrap the first admin manually in Supabase SQL Editor using the verified email; do not expose an admin promotion endpoint.

Admin/PM can restore a superseded demo that passed its checker with `POST /v1/admin/projects/:projectId/demo-versions/:demoVersionId/rollback`. The API issues a fresh expiring private token; migration `003_admin_demo_rollback.sql` atomically activates the selected version, supersedes the current one, updates the project pointer, and writes an audit record. Failed, unchecked, active, or cross-project versions cannot be restored. Apply migration 003 in Supabase before enabling the dashboard action.

## PM notifications
Migration `004_admin_notifications.sql` adds a server-only notification inbox for verified Admin/PM users. The inbox receives events when a brief is approved, a generated or revised demo passes the checker, or a job reaches terminal failure; retry attempts do not emit failure notifications. Events are idempotent per recipient/project/event/object and can be marked read through the Admin API. This is an in-dashboard inbox only; email and WhatsApp delivery require a separately configured provider. Apply migration 004 before using the notification panel.

## Trial gate settings
Admin/PM can toggle the per-project `admin_approval_required` gate and approve a project through the dashboard without a redeploy. The generation API and worker both enforce the approval timestamp when the gate is enabled. Generate and revision quotas remain unlimited during the trial and are shown as inactive in the dashboard; there is no quota setting or client-side quota enforcement.

## P1 verification commands
From `worker/`, run `npm run check-demo` with `DEMO_CHECK_URL` set to a signed private demo URL. Run `npm run test:checker` for local positive/negative checker cases. For the complete API-to-generation flow, use a dedicated test project and set `E2E_API_BASE_URL`, `E2E_ACCESS_TOKEN`, `E2E_PROJECT_ID`, `E2E_INTERVIEW_ANSWERS` (JSON array with eight answers) and `E2E_ALLOW_GENERATE=true`, then run `npm run e2e:p1`. The E2E script intentionally queues real Gemini generation; do not point it at a client project. OTP inbox verification and microphone capture are browser/manual checks and are not silently simulated by this API script.
