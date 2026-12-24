# Application Architecture, Security & Testing - Salud Interna Web App

Application-layer blueprint connecting the Next.js frontend (`docs/dev/UI_DESIGN.md`) to Supabase PostgreSQL (`docs/dev/DATABASE_DESIGN.md`), including routes, authentication, server APIs, security boundaries, and testing standards.

---

## 1. High-Level Architecture & Trust Boundaries

- **Framework:** Next.js (App Router, TypeScript), styled with Tailwind CSS, deployed on Vercel.
- **Database & Auth:** Supabase (PostgreSQL with Row-Level Security + Supabase Auth).
- **Strict Secret Isolation (`AGENTS.md`):**
  - `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` are used by browser/server SSR clients operating strictly under the signed-in user's JWT and RLS policies.
  - `SUPABASE_SECRET_KEY` is **strictly server-only** (never imported in Client Components, never prefixed with `NEXT_PUBLIC_`), used exclusively in isolated server-side endpoints that require privileged operations (e.g., Sysadmin inviting users via Supabase Auth Admin API, or the public `/plan/[token]` lookup if not using an `anon`-callable `SECURITY DEFINER` RPC).
- **Input Validation:** Shared **Zod** schemas live in `src/lib/validation/` and mirror the exact PostgreSQL constraints defined in `docs/dev/DATABASE_DESIGN.md` (medical bounds, 13-digit DPI, BP pairing, text length caps, and whitespace-to-`null` normalization). Every API endpoint validates and sanitizes request payloads server-side before hitting the database.

---

## 2. Route Map & Access Control Matrix

Next.js middleware (`src/middleware.ts`) refreshes Supabase sessions on every request and enforces baseline access routing, backed by server-side layout/API role checks and PostgreSQL RLS (defense in depth).

| Route | Access Level | Behavior |
| --- | --- | --- |
| `/login` | Public | Redirects authenticated active users to `/` (Doctor) or `/admin/usuarios` (Sysadmin); pending users to `/acceso-pendiente` |
| `/auth/callback` | Public | Completes OAuth / magic-link / password-recovery code exchange |
| `/auth/recuperar` | Public | Request password reset & set new password |
| `/plan/[token]` | Public (no login) | Read-only latest finalized Patient Plan; returns 404/unavailable for invalid tokens or drafts |
| `/acceso-pendiente` | Authenticated (`pending` or `deactivated`) | Blocks access to all clinic routes until activated by Sysadmin |
| `/` | Active `doctor` only | Minimal `Inicio` dashboard |
| `/pacientes`, `/pacientes/nuevo`, `/pacientes/[id]` | Active `doctor` only | Patient directory (`Activos` / `Archivados` tabs), creation, profile & episode history |
| `/pacientes/[id]/consultas/nueva` | Active `doctor` only | Unified `Consulta` + `Plan` editor |
| `/pacientes/[id]/consultas/[consultaId]/reconsultas/nueva` | Active `doctor` only | Unified `Reconsulta` + `Plan` editor |
| `/configuracion` | Active `doctor` only | Clinic & personal doctor profile settings |
| `/admin/usuarios` | Active `sysadmin` only | Staff invitation, approval, role assignment, and deactivation |

**Strict Sysadmin Privacy Rule:** If an authenticated `sysadmin` attempts to navigate to any clinical route (`/`, `/pacientes/*`, `/configuracion`) or call any clinical `/api/*` endpoint, the server returns `403 Forbidden` (or redirects page navigation to `/admin/usuarios`), and Supabase RLS independently denies all queries on medical tables.

---

## 3. Authentication, Onboarding & Bootstrap Flows

### 3.1 Email/Password & Google OAuth Account Linking
- Supabase Auth is configured with **Automatic Identity Linking** enabled for verified emails: if a staff user created an email/password account and later clicks `Continuar con Google` with the same verified email address, Supabase links both identities to the single `auth.users` record without creating a duplicate.

### 3.2 Staff Onboarding (Invite or Approval)
1. **Sysadmin Invite (Primary Flow):**
   - Sysadmin enters the new staff member's email and role (`doctor` or `sysadmin`) in `/admin/usuarios`.
   - Server API creates/invites the user via Supabase Auth Admin API and upserts `staff_profiles` with `status = 'active'` and the assigned `role`.
   - The staff member sets their password via the invite link (or signs in directly with Google using that email) and gains immediate access.
2. **Uninvited Google Sign-In (Fallback Approval Flow):**
   - A Postgres trigger on `auth.users` insert automatically creates a `staff_profiles` row with `role = NULL` and `status = 'pending'` (unless already pre-provisioned by an invite).
   - That user is routed to `/acceso-pendiente` and cannot access any clinic data until a Sysadmin approves them and assigns a role in `/admin/usuarios`.
3. **Deactivation:**
   - Sysadmin sets `staff_profiles.status = 'deactivated'` (and optionally bans the user in Supabase Auth). Access is revoked immediately while all historical `created_by`/`edited_by` references remain intact.

### 3.3 First-Sysadmin Bootstrap
- A documented one-time server script (`scripts/bootstrap-sysadmin.ts`, using `SUPABASE_SECRET_KEY` from `.env.local`) promotes a specified existing Supabase Auth email (or creates the initial Sysadmin account) with `role = 'sysadmin', status = 'active'`. This script is never exposed as an HTTP endpoint.

---

## 4. Server API & Atomic Transaction Contracts

All mutating operations and privileged reads go through typed Next.js Route Handlers under `/api/*`. Every handler authenticates the session, checks the active role, validates payloads with Zod, and returns consistent JSON responses (`{ data }` on success, `{ error: { code, message, fieldErrors? } }` on failure).

### 4.1 Atomic Multi-Table Operations (Postgres RPCs)
To prevent partial writes and guarantee database invariants, multi-table mutations run inside PostgreSQL functions (`RPC`s) within a single transaction:
1. **`create_patient_with_history(...)`:** Atomically inserts `patients` and its 1:1 `past_medical_history` row (enforcing `gynecological_history = NULL` when `gender = 'Masculino'`).
2. **`save_consultation_with_plan(...)`:** Atomically creates or updates a `consultations` row and its paired `plans` row in `draft` or `finalized` state. On transitioning `draft -> finalized`, sets `finalized_at = now()` on both rows and generates `plans.share_token = encode(gen_random_bytes(32), 'base64url')`.
3. **`save_follow_up_with_plan(...)`:** Same atomic guarantee for `follow_up_consultations` + `plans`, validating that `consultation_id` belongs to `patient_id`.
4. **`update_finalized_clinical_record(p_entity_type, p_entity_id, p_payload, p_edit_reason)`:** Runs `SET LOCAL app.edit_reason = p_edit_reason` inside the transaction before applying the `UPDATE`, ensuring the `capture_clinical_revision()` trigger atomically logs `previous_snapshot`, `changed_fields`, `edited_by`, and `edit_reason`.
5. **`regenerate_plan_share_token(p_plan_id)`:** Replaces `plans.share_token` on a finalized plan with a fresh random token and updates `share_token_generated_at = now()` without triggering a clinical revision entry.
6. **`get_public_plan_by_token(p_token)`:** Narrow `SECURITY DEFINER` function returning **only** the public latest-plan DTO for `status = 'finalized'` plans (clinic name/address/phone, doctor name/specialty/colegiado, patient full name, patient age at `consultation_date`, `record_number`, `consultation_date`, `therapeutic_prescription`, `exams_medical_imaging`).

### 4.2 REST Route Handlers (`/api/*`)

| Domain | Endpoints | Role |
| --- | --- | --- |
| **Admin** | `GET /api/admin/users`, `POST /api/admin/users/invite`, `PATCH /api/admin/users/[id]` | `sysadmin` |
| **Settings** | `GET /api/settings`, `PATCH /api/settings/clinic`, `PATCH /api/settings/profile` | `doctor` |
| **Patients** | `GET /api/patients` (query: `active`, `q`, `sort`, `page`), `POST /api/patients`, `GET /api/patients/[id]`, `PATCH /api/patients/[id]`, `PATCH /api/patients/[id]/history`, `PATCH /api/patients/[id]/archive` | `doctor` |
| **Consultations** | `POST /api/patients/[id]/consultations`, `GET /api/consultations/[id]`, `PATCH /api/consultations/[id]`, `DELETE /api/consultations/[id]` (drafts only) | `doctor` |
| **Follow-ups** | `POST /api/consultations/[id]/follow-ups`, `GET /api/follow-ups/[id]`, `PATCH /api/follow-ups/[id]`, `DELETE /api/follow-ups/[id]` (drafts only) | `doctor` |
| **Plans** | `PATCH /api/plans/[id]`, `POST /api/plans/[id]/regenerate-token` | `doctor` |
| **Revisions** | `GET /api/revisions?entityType=...&entityId=...` | `doctor` |
| **Dashboard** | `GET /api/dashboard` (active count, open drafts, recent consultations) | `doctor` |
| **Public Plan** | `GET /api/public/plans/[token]` (or direct Server Component call to `get_public_plan_by_token`) | Public |

### 4.3 Domain Helpers (`src/lib/`)
- **WhatsApp link builder:** Strips formatting from `patients.phone_number`; if 8 digits, prepends `502` (Guatemala); if already includes country code, preserves digits; encodes a clean Spanish message containing the `/plan/[token]` URL.
- **Age calculator:** Computes exact age in years (or months for infants `< 1` year) relative to either `today` (patient profile) or `consultation_date` (public/printed plan).
- **Blank-field detector:** Evaluates soft-required fields on Patient, `Antecedentes`, `Consulta`, `Reconsulta`, and `Plan` so the UI consistently lists empty recommended fields in the confirmation modal.

---

## 5. Security & Operational Safeguards

- **Rate limiting / brute-force protection on `/plan/[token]`:** Tokens have 256 bits of entropy (computationally unguessable); public plan responses include `Cache-Control: no-store` and `X-Robots-Tag: noindex, nofollow` so search engines never index patient plans.
- **No sensitive PII in logs or URLs:** Never log patient medical notes, DPIs, or share tokens in server console logs.
- **Database-backed privacy:** Even if a frontend route guard were misconfigured, Supabase RLS independently prevents `sysadmin` and `anon` from reading any medical table.

---

## 6. Testing Strategy (per `AGENTS.md`)

Every implemented feature in `docs/dev/FEATURES.md` must include and pass all three testing layers before being marked `[x]`:

1. **Unit Tests (Vitest — `tests/unit/`):**
   - Zod schemas (extreme medical bounds, BP pairing `systolic > diastolic`, 13-digit DPI validation, text length limits, whitespace-to-`null` normalization).
   - Pure domain utilities (soft-required blank detector, age-at-consultation calculation, WhatsApp `+502` link formatter, revision field-diff builder).
2. **Integration Tests (Vitest — `tests/integration/`):**
   - Route Handler & database tests against a dedicated test Supabase project / local Supabase Postgres instance.
   - Verify atomic RPCs, unique DPI & partial index behavior, draft delete vs. finalized delete rejection, automatic revision trigger (including skipping revision on `share_token` regeneration), and RLS isolation (explicitly asserting `sysadmin` receives zero rows / permission errors on every medical table).
3. **End-to-End Tests (Playwright — `tests/e2e/`):**
   - Dedicated seeded test accounts for `doctor`, `sysadmin`, and `pending` roles.
   - Full browser flows covering desktop and mobile viewports: auth & role isolation, patient creation with DPI and `Sin DPI`, archive/reactivate, unified `Consulta` + `Plan` draft/discard/finalize, `Reconsulta` with prior-context panel, post-finalization edits + `Historial de cambios` diff viewer, public `/plan/[token]` rendering (draft 404 -> finalized 200 -> live update after edit -> old token 404 after regenerate), and print views.
   - All existing tests are re-run on every change to prevent regressions.
