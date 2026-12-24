# Implementation Plan — Salud Interna Web App (V1)

## Goal Description

Build **Salud Interna**, a responsive clinical management web application (Next.js App Router + TypeScript + Tailwind CSS + Supabase PostgreSQL/Auth + Vercel) implementing all Version 1 requirements defined in [SPEC.md](../../SPEC.md), [DATA_MODEL.md](../doctor/DATA_MODEL.md), [FEATURES.md](FEATURES.md), [DATABASE_DESIGN.md](DATABASE_DESIGN.md), [UI_DESIGN.md](UI_DESIGN.md), and [ARCHITECTURE.md](ARCHITECTURE.md).

The plan is ordered so that **Phase A (Safe Project Initialization)** and **Phase B (Supabase Database Initialization)** establish a fully verified, overwrite-safe foundation before any application features are built, followed by the remaining feature phases matching [FEATURES.md](FEATURES.md) with unit, integration, and Playwright E2E testing at every step.

---

## Key Technical Safeguards

> [!IMPORTANT]
> **Anti-Overwrite Strategy for Next.js Initialization**
> Running `create-next-app` directly inside an existing repository either fails on non-empty directories or risks overwriting `.gitignore`, `README.md`, or local config files. To guarantee zero overwrites of existing repository files (`.env.local`, `.env.example`, `.gitignore`, `AGENTS.md`, `README.md`, `SPEC.md`, `docs/**`):
> 1. Verify a clean git working tree and back up untracked `.env.local` to a temporary location outside the repository before running any scaffolding command.
> 2. Run `create-next-app` inside an isolated temporary directory (`/tmp/salud-interna-next-scaffold`) and copy **only** an explicit allowlist of new Next.js files (`package.json`, `package-lock.json`, `tsconfig.json`, `next.config.ts`, `postcss.config.mjs`, `eslint.config.mjs`, `src/`, `public/`), explicitly excluding `.git`, `.gitignore`, `README.md`, and `.env*`.
> 3. Surgically append any needed ignores (e.g., `/playwright-report`, `/test-results`, `/supabase/.temp`) to the existing `.gitignore` instead of replacing it.
> 4. Run a post-flight audit (`git diff` on protected files + byte-for-byte check of `.env.local`) before removing the temp directory.

> [!NOTE]
> **Technical Refinements Against `DATABASE_DESIGN.md`**
> Four PostgreSQL/Supabase safeguards are incorporated into Phase B:
> 1. **URL-safe token generation (`base64url`):** Standard PostgreSQL `encode(bytea, text)` only supports `'base64'`, `'hex'`, and `'escape'` (not `'base64url'`). A helper `public.generate_share_token()` using `rtrim(translate(encode(extensions.gen_random_bytes(32), 'base64'), '+/', '-_'), '=')` produces a guaranteed 43-character, 256-bit URL-safe token.
> 2. **Revision trigger under RLS (`SECURITY DEFINER` + advisory lock):** Because `record_revisions` blocks direct `INSERT` via RLS, `capture_clinical_revision()` is `SECURITY DEFINER SET search_path = public` and takes `pg_advisory_xact_lock` on `(entity_type, entity_id)` so concurrent edits never collide on `version_number`.
> 3. **Staff role privilege-escalation guard:** In addition to RLS on `staff_profiles`, a `BEFORE UPDATE` trigger (`protect_staff_profile_role_and_status()`) prevents non-sysadmin sessions from modifying `role`, `status`, or `email` when doctors update their own profile metadata.
> 4. **Public plan PII minimization:** `get_public_plan_by_token()` computes patient age (`age_years`, `age_months`) at `consultation_date` inside PostgreSQL so `patients.birth_date` is never transmitted to public `/plan/[token]` responses.

---

## Confirmed Decisions & Branching Strategy

1. **Database & Automated Testing (Local Supabase via Docker):**
   - Local development and all automated integration & Playwright E2E tests run against an isolated **local Supabase stack via Docker** (`supabase start`, `supabase db reset`), configured in `.env.test.local` (ignored by git) so `.env.local` and the hosted Supabase project are never touched by destructive test seeding or resets.
   - Once migrations are verified locally, they are pushed to the hosted Supabase project via `supabase link` and `supabase db push`.
2. **Authentication & First Sysadmin:**
   - The initial `Sysadmin` account is bootstrapped for **`luisrrjjcc@gmail.com`** using `scripts/bootstrap-sysadmin.ts`.
   - Step-by-step Google OAuth setup instructions (Google Cloud Console + Hosted Supabase Dashboard + local `supabase/config.toml`) are included in **Phase 2** below.
3. **Git Branching & Review Cadence (per [AGENTS.md](../../AGENTS.md)):**
   - **Sequential phases** run on `main`, pausing after each phase for review, approval, `[x]` updates in [FEATURES.md](FEATURES.md), and a Conventional Commit.
   - **Parallelizable phases** run on dedicated feature branches that are **never auto-merged**; they are manually integrated into `main`:
     - **Parallel Window 1 (after Phase 2):** `feat/phase-3-settings` (Phase 3) and `feat/phase-4-patients` (Phase 4).
     - **Parallel Window 2 (after Phases 3, 4 & 5 are integrated into `main`):** `feat/phase-6-revisions` (Phase 6) and `feat/phase-7-public-plan-print` (Phase 7).

---

## Architecture & Phase Dependency Map

```mermaid
flowchart TD
    A["Phase A (main): Safe Next.js Init, Tooling & Test Harness"] --> B["Phase B (main): Local Docker Supabase Init, Migrations, Triggers, RPCs & RLS"]
    B --> C["Phase 1 (main): Design System, Responsive Shell & Shared Utilities"]
    C --> D["Phase 2 (main): Auth, Google OAuth Setup, Route Guards & Sysadmin Panel"]
    D --> E["Phase 3 (branch: feat/phase-3-settings): Clinic & Doctor Settings"]
    D --> F["Phase 4 (branch: feat/phase-4-patients): Patient Management"]
    F --> G["Phase 5 (main, after P4 merged): Consultations, Follow-ups & Mandatory Plans"]
    G --> H["Phase 6 (branch: feat/phase-6-revisions): Revision History"]
    E --> I["Phase 7 (branch: feat/phase-7-public-plan-print, after P3 & P5 merged): Public Plan, WhatsApp & Print/PDF"]
    G --> I
    G --> J["Phase 8 (main, after P6 & P7 merged): Home Dashboard (Inicio) & Release Polish"]
    H --> J
    I --> J
```

---

## Phased Implementation Details

### Phase A: Safe Next.js Project, Styling & Testing Initialization

Initializes the Next.js (App Router, TypeScript, Tailwind CSS) project and testing stack without touching any existing repository documentation or `.env.local`.

#### Step A.1 — Pre-Flight Backup & Isolated Scaffolding
1. Run pre-flight check:
   ```bash
   git status --porcelain
   mkdir -p /tmp/salud-interna-env-backup
   cp .env.local /tmp/salud-interna-env-backup/.env.local
   ```
2. Scaffold Next.js in an isolated temporary directory:
   ```bash
   npx create-next-app@latest /tmp/salud-interna-next-scaffold \
     --ts --tailwind --eslint --app --src-dir --import-alias "@/*" --use-npm --no-git --yes
   ```
3. Copy **only** the allowlisted new files into the workspace root:
   - `package.json`
   - `package-lock.json`
   - `tsconfig.json`
   - `next.config.ts`
   - `postcss.config.mjs`
   - `eslint.config.mjs`
   - `src/` (layout, globals.css, page.tsx)
   - `public/`
   - **Explicitly excluded:** `.git`, `.gitignore`, `README.md`, `.env*`, and anything matching existing paths.
4. Post-flight verification:
   ```bash
   git diff -- .gitignore README.md AGENTS.md SPEC.md .env.example docs/
   cmp -s .env.local /tmp/salud-interna-env-backup/.env.local && echo "ENV_INTACT"
   rm -rf /tmp/salud-interna-next-scaffold /tmp/salud-interna-env-backup
   ```

#### Step A.2 — Packages & Configuration Files
- Install runtime dependencies via `npm`:
  ```bash
  npm install @supabase/supabase-js @supabase/ssr zod lucide-react server-only
  ```
- Install dev & test dependencies via `npm`:
  ```bash
  npm install -D vitest @vitejs/plugin-react @testing-library/react @testing-library/jest-dom jsdom @playwright/test tsx dotenv
  npx playwright install chromium
  ```

#### [MODIFY] `.gitignore`
Append test and Supabase CLI local artifacts only (preserving every existing line):
- `/playwright-report/`
- `/test-results/`
- `/supabase/.temp/`

#### [NEW] `src/lib/supabase/browser.ts`
Browser-side Supabase SSR client (`createBrowserClient<Database>`) using only `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`.

#### [NEW] `src/lib/supabase/server.ts`
Server Component / Route Handler Supabase SSR client (`createServerClient<Database>`) wired to Next.js `cookies()`, operating strictly under the signed-in user's JWT and RLS policies.

#### [NEW] `src/lib/supabase/admin.ts`
Strictly server-only helper (`import 'server-only'`) instantiating the service-role client with `SUPABASE_SECRET_KEY` (`auth.persistSession: false`), used solely by Sysadmin Auth Admin operations (`inviteUserByEmail`, user ban/unban) and `scripts/bootstrap-sysadmin.ts`.

#### [NEW] `src/lib/supabase/middleware.ts` & `src/middleware.ts` (or `src/proxy.ts` if Next.js 16)
Session refresh helper matching the exact installed Next.js version's request interception convention (`middleware.ts` on Next.js 15, `proxy.ts` on Next.js 16).

#### [NEW] `vitest.config.ts` & `vitest.integration.config.ts`
- `vitest.config.ts`: fast `jsdom` environment for `tests/unit/**/*.test.{ts,tsx}` with `@/*` path alias.
- `vitest.integration.config.ts`: `node` environment, sequential file execution (`fileParallelism: false`), loading `.env.test.local` (or local Supabase env) for `tests/integration/**/*.test.ts`.

#### [NEW] `playwright.config.ts`
Configures Playwright with:
- `desktop-chromium` (`1280x800`) and `mobile-chromium` (`390x844`) viewports.
- `webServer` launching Next.js dev/start server cleanly.
- `tests/e2e/**/*.spec.ts`.

#### [NEW] `tests/helpers/db.ts`, `.env.test.local` & `package.json` scripts
- `.env.test.local` (git-ignored via existing `.env*.local` rule): stores local Docker Supabase API URL (`http://127.0.0.1:54321`), local publishable/anon key, and local secret/service-role key retrieved from `supabase status`.
- `tests/helpers/db.ts`: Seed/cleanup utilities for test users (`doctor`, `doctor2`, `sysadmin`, `pending`) and test clinical records, enforcing a strict safety assertion that `NEXT_PUBLIC_SUPABASE_URL` points to `127.0.0.1` / `localhost` before allowing any cleanup or destructive reset.
- Scripts in `package.json`: `test:unit`, `test:integration`, `test:e2e`, `test:all`, `typecheck`, `db:start`, `db:stop`, `db:reset`, `db:types`, `bootstrap:sysadmin`.

---

### Phase B: Supabase Database Initialization, Migrations, Triggers, RPCs & RLS (Phase 0 in `FEATURES.md`)

Initializes Supabase CLI project configuration and applies versioned, idempotent SQL migrations implementing [DATABASE_DESIGN.md](DATABASE_DESIGN.md).

#### Step B.1 — Local Docker Supabase CLI Initialization
- Start Docker Desktop (prerequisite for local Supabase containers).
- Run `supabase init` in the workspace root (creates `supabase/config.toml` and `supabase/migrations/`; does not overwrite any existing project files).
- Configure `supabase/config.toml` auth settings for local dev (`site_url = "http://localhost:3000"`, `additional_redirect_urls = ["http://localhost:3000/auth/callback", "http://localhost:3000/auth/recuperar"]`, and optional Google OAuth env placeholder `[auth.external.google]`).
- Start the local stack (`supabase start`), capture local keys into `.env.test.local`, and apply migrations cleanly via `supabase db reset`.
- Once verified locally, push migrations to the hosted Supabase project with `supabase link --project-ref <ref>` and `supabase db push` (only when explicitly instructed/confirmed).

#### [NEW] `supabase/migrations/20261223000100_core_schema.sql`
Creates extensions, sequence, all 8 core tables, extreme medical `CHECK` constraints, exact `NUMERIC` columns, `TEXT` length safety caps, and indexes:
- Extensions: `pgcrypto`, `pg_trgm` (in `extensions` schema).
- Sequence: `public.patient_record_number_seq START 1`.
- Tables:
  1. `public.staff_profiles` (with `CHECK (status <> 'active' OR role IS NOT NULL)`).
  2. `public.clinic_settings` (singleton `id SMALLINT PRIMARY KEY DEFAULT 1 CHECK (id = 1)`, seeded with default `'Salud Interna'` row).
  3. `public.patients` (`record_number` default `'SI-' || LPAD(nextval('public.patient_record_number_seq')::text, 6, '0')`, nullable 13-digit `dpi`, partial unique index `patients_dpi_unique_idx`, active+name index, phone index, `pg_trgm` GIN name search index).
  4. `public.past_medical_history` (strict 1:1 `UNIQUE` on `patient_id`).
  5. `public.consultations` (split `systolic_bp`/`diastolic_bp` with pairing + `systolic_bp > diastolic_bp` check, `cardiac_frequency` `0..350`, `respiratory_frequency` `0..150`, `oxygen_saturation` `0..100`, `temperature` `NUMERIC(4,1)` `10.0..47.0`, `weight` `NUMERIC(5,2)` `0.20..700.00`, `height` `NUMERIC(5,1)` `20.0..280.0`, 8 physical exam fields, `chief_complaint`, `clinical_impression`, `diagnosis`, `finalized_at` invariant).
  6. `public.follow_up_consultations` (same vitals + BP pairing checks, `subjective_data`/`objective_data` `<= 15000`, `clinical_impression`, `diagnosis`, no `chief_complaint`).
  7. `public.plans` (exclusive arc `(consultation_id IS NOT NULL) <> (follow_up_consultation_id IS NOT NULL)`, `ON DELETE CASCADE` for draft discard, partial unique 1:1 indexes, `share_token` invariant `status = 'draft' OR share_token IS NOT NULL`, unique index on `share_token`).
  8. `public.record_revisions` (append-only audit table with unique `(entity_type, entity_id, version_number)` and recent index).

#### [NEW] `supabase/migrations/20261223000200_triggers_and_integrity.sql`
Implements all database triggers:
1. `public.set_updated_at()` — attached `BEFORE UPDATE` to `staff_profiles`, `clinic_settings`, `patients`, `past_medical_history`, `consultations`, `follow_up_consultations`, `plans`.
2. `public.handle_new_auth_user()` (`SECURITY DEFINER`) — `AFTER INSERT ON auth.users` creating a `staff_profiles` row with `lower(NEW.email)`, `role = NULL`, `status = 'pending'` (`ON CONFLICT (id) DO NOTHING`).
3. `public.protect_staff_profile_role_and_status()` — `BEFORE UPDATE ON staff_profiles` blocking non-sysadmin authenticated users from changing `role`, `status`, or `email`.
4. `public.prevent_permanent_deletes()` — blocks all `DELETE` on `patients`, `past_medical_history`, `clinic_settings`, `record_revisions`, and blocks `DELETE` on `consultations`, `follow_up_consultations`, `plans` whenever `OLD.status = 'finalized'`.
5. `public.prevent_unfinalize()` — rejects `OLD.status = 'finalized' AND NEW.status <> 'finalized'`.
6. `public.validate_clinical_relationships()` — ensures `follow_up_consultations.patient_id` matches parent `consultations.patient_id`, and `plans.patient_id` matches parent consultation/follow-up's `patient_id`.
7. `public.capture_clinical_revision()` (`SECURITY DEFINER`) — fires `AFTER UPDATE` on `consultations`, `follow_up_consultations`, `plans` only when `OLD.status = 'finalized' AND NEW.status = 'finalized'`; compares only tracked clinical columns (excluding `share_token`, `share_token_generated_at`, `updated_at`, `updated_by`), acquires `pg_advisory_xact_lock`, reads `NULLIF(btrim(current_setting('app.edit_reason', true)), '')`, and inserts `previous_snapshot` + `changed_fields` into `record_revisions`.
8. `public.protect_record_revisions()` — `BEFORE UPDATE OR DELETE ON record_revisions` unconditionally raises an exception.
9. `public.clear_male_gynecological_history()` — `AFTER UPDATE OF gender ON patients` sets `past_medical_history.gynecological_history = NULL` when `NEW.gender = 'Masculino'`.

#### [NEW] `supabase/migrations/20261223000300_rls_policies.sql`
- Enables RLS on all 8 tables in `public`.
- Creates `public.is_active_doctor()` and `public.is_active_sysadmin()` (`SECURITY DEFINER`, `STABLE`, `SET search_path = public`).
- Applies the exact RLS matrix from [DATABASE_DESIGN.md](DATABASE_DESIGN.md) Section 5:
  - Active `doctor`: full clinic `SELECT`/`INSERT`/`UPDATE` on clinical tables, `DELETE` restricted to `status = 'draft'` on `consultations`/`follow_up_consultations`/`plans`, `SELECT` only on `record_revisions`, `SELECT`/`UPDATE` on `clinic_settings`, `SELECT` + self-profile `UPDATE` on `staff_profiles`.
  - Active `sysadmin`: `SELECT`/`INSERT`/`UPDATE` on `staff_profiles` ONLY; **zero policies** (total denial) on `clinic_settings`, `patients`, `past_medical_history`, `consultations`, `follow_up_consultations`, `plans`, `record_revisions`.
  - Pending / Deactivated: `SELECT` own row on `staff_profiles` only.
  - `anon`: zero policies on all tables.

#### [NEW] `supabase/migrations/20261223000400_rpcs.sql`
Implements all atomic PostgreSQL functions:
- `public.generate_share_token()` — 256-bit URL-safe random token (`base64` -> `translate('+/', '-_')` -> `rtrim('=')`).
- `public.create_patient_with_history(...)` (`SECURITY INVOKER`) — inserts `patients` + `past_medical_history` atomically, forcing `gynecological_history = NULL` when `gender = 'Masculino'`.
- `public.save_consultation_with_plan(...)` (`SECURITY INVOKER`) — creates or updates `consultations` + paired `plans` in `'draft'` or `'finalized'` state; sets `finalized_at`, `share_token`, and `share_token_generated_at` on finalization.
- `public.save_follow_up_with_plan(...)` (`SECURITY INVOKER`) — same atomic contract for `follow_up_consultations` + paired `plans`.
- `public.update_finalized_clinical_record(p_entity_type, p_entity_id, p_payload, p_edit_reason)` (`SECURITY INVOKER`) — sets transaction-local `app.edit_reason` via `set_config('app.edit_reason', ..., true)` before applying validated column updates so `capture_clinical_revision()` records the edit reason atomically.
- `public.regenerate_plan_share_token(p_plan_id)` (`SECURITY INVOKER`) — rotates `share_token` and `share_token_generated_at` on a finalized plan without logging a clinical revision.
- `public.get_public_plan_by_token(p_token TEXT)` (`SECURITY DEFINER`) — returns ONLY whitelisted public fields for `status = 'finalized'` plans (clinic header, authoring doctor header, patient full name, computed `age_years`/`age_months` at consultation date, `record_number`, `consultation_date`, `therapeutic_prescription`, `exams_medical_imaging`).

#### [NEW] `src/types/database.ts` & `tests/integration/database.test.ts`
- Generate TypeScript types from the applied schema.
- Integration tests verifying every table constraint, medical bound, partial unique DPI index, draft-vs-finalized delete rule, revision trigger (and share-token non-revision), male gynecological-history clearing, all 6 RPCs, and strict RLS isolation (`sysadmin` and `anon` get zero rows / errors on all clinical tables).

---

### Phase 1: Design System, Responsive Layout Shell & Shared Utilities

Implements the visual foundation and reusable clinical utilities defined in [UI_DESIGN.md](UI_DESIGN.md).

#### [MODIFY] `src/app/globals.css` & `src/app/layout.tsx`
- Configure Tailwind v4 `@theme` color tokens (`#0B1F4D`, `#2563EB`, `#60A5FA`, `#8B5CF6`, `#F8FAFC`, `#FFFFFF`, `#E2E8F0`, `#1F2937`, `#64748B`, `#16A34A`, `#D97706`, `#DC2626`) and print media utilities (`@media print`).
- Load `Inter` via `next/font/google`, set `<html lang="es">`, and title metadata (`Salud Interna`).

#### [NEW] `src/components/layout/`
- `BrandMark.tsx`: Clean custom SVG medical-cross emblem paired with `Salud Interna` (no `SALI OS`, no emojis).
- `AppShell.tsx`, `Sidebar.tsx`, `TopBar.tsx`, `GlobalPatientSearch.tsx`: Fixed desktop left sidebar (`240px`, `#0B1F4D`) + mobile slide-over drawer (`< 1024px`), role-scoped navigation (`Inicio`, `Pacientes`, `Configuración` for Doctor; `Usuarios` for Sysadmin), top bar global patient search with debounced results and keyboard navigation, and user menu.

#### [NEW] `src/components/ui/`
- `SoftRequiredLabel.tsx`: Consistent hard-required vs. soft-required field label markers.
- `IncompleteFieldsModal.tsx`: Reusable non-blocking `Campos sin completar` modal (`Revisar campos` / `Guardar de todos modos`).
- `ConfirmModal.tsx`, `FeedbackStates.tsx` (`LoadingState`, `EmptyState`, `ErrorState`), `Toast.tsx`.

#### [NEW] `src/lib/validation/` & `src/lib/domain/`
- `normalize.ts`: Trims strings and converts empty/whitespace-only strings to `null`.
- `schemas.ts`: Shared Zod schemas mirroring every PostgreSQL bound (13-digit DPI, BP pairing & `systolic > diastolic`, extreme medical bounds, text length limits, settings, user invites).
- `age.ts`: Exact age computation in years (or months for infants `< 1` year) relative to today or a consultation date, formatted in Spanish (`38 años`, `7 meses`).
- `whatsapp.ts`: Guatemala `+502` phone normalizer & `wa.me` URL builder with pre-filled Spanish message.
- `softRequired.ts`: Evaluates blank soft-required fields per form (Patient, `Antecedentes`, `Consulta`, `Reconsulta`, `Plan`) returning Spanish field labels for `IncompleteFieldsModal`.
- `revisions.ts`: Field-by-field `Antes` / `Después` diff builder with Spanish field label map.
- `api.ts`: Standardized server response helpers (`ok(data)`, `fail(code, message, status, fieldErrors?)`) and safe error logger (redacting PII).

---

### Phase 2: Authentication, Authorization & Sysadmin Panel

Implements Supabase Auth (Email/Password + Google OAuth with automatic identity linking), route/API guards, first-sysadmin bootstrap, and `/admin/usuarios`.

#### [NEW] `src/lib/auth/guards.ts`
Server helpers (`getAuthContext`, `requireActiveDoctor`, `requireActiveSysadmin`) enforcing the access matrix in [ARCHITECTURE.md](ARCHITECTURE.md) and returning `403 Forbidden` (API) or redirecting (pages) when `sysadmin` touches clinical routes.

#### [NEW] Auth Pages & Flows
- `src/app/login/page.tsx`: Email/password login + `Continuar con Google` + `¿Olvidaste tu contraseña?` (no public sign-up tab).
- `src/app/auth/callback/route.ts`: Exchanges Supabase OAuth / recovery / invite code for session cookies and routes by `staff_profiles.status` & `role`.
- `src/app/auth/recuperar/page.tsx`: Request reset email & set new password form.
- `src/app/acceso-pendiente/page.tsx`: Informational screen for `pending`/`deactivated` accounts with `Cerrar sesión`.

#### [NEW] Sysadmin Bootstrap & User Management
- `scripts/bootstrap-sysadmin.ts`: One-time CLI script using `SUPABASE_SECRET_KEY` to create or promote the initial `sysadmin` user (`role = 'sysadmin'`, `status = 'active'`).
  - Usage: `npm run bootstrap:sysadmin -- --email luisrrjjcc@gmail.com` (targets `.env.test.local` locally or `.env.local` for hosted when specified via `--env .env.local`).
- `src/app/api/admin/users/route.ts` (`GET`), `src/app/api/admin/users/invite/route.ts` (`POST`), `src/app/api/admin/users/[id]/route.ts` (`PATCH` role/status + Auth ban/unban on deactivate/reactivate).
- `src/app/(admin)/admin/usuarios/page.tsx`: Staff table with invite modal, pending user approval, role switching (`Doctor` / `Administrador`), and deactivate/reactivate actions.

#### Google OAuth Configuration Guide (Hosted Supabase & Local Docker)
When ready to enable `Continuar con Google`, follow these steps:
1. **Google Cloud Console (Credentials):**
   - Open [Google Cloud Console → APIs & Services → OAuth consent screen](https://console.cloud.google.com/apis/credentials/consent) (or **Google Auth Platform → Branding / Audience**).
   - Create an **External** app named `Salud Interna`, add support/developer email (`luisrrjjcc@gmail.com`), and add scopes `openid`, `.../auth/userinfo.email`, `.../auth/userinfo.profile`. (While in *Testing* status, add staff Google emails under **Test users**, or publish to *In production* once ready.)
   - Go to **Clients / Credentials → Create Credentials → OAuth client ID → Web application**.
   - Under **Authorized JavaScript origins**, add:
     - `http://localhost:3000`
     - Your production Vercel domain (e.g., `https://<your-domain>.vercel.app`)
   - Under **Authorized redirect URIs**, add:
     - Hosted Supabase callback: `https://<your-project-ref>.supabase.co/auth/v1/callback`
     - Local Docker Supabase callback (if testing Google OAuth locally): `http://127.0.0.1:54321/auth/v1/callback`
   - Copy the generated **Client ID** and **Client Secret**.
2. **Hosted Supabase Dashboard:**
   - Open **Authentication → Sign In / Providers → Google**, toggle **Enable Sign in with Google**, paste the **Client ID** and **Client Secret**, and save.
   - Open **Authentication → URL Configuration**:
     - Set **Site URL** to your primary app URL (e.g., `http://localhost:3000` during dev, then your Vercel production URL).
     - Add **Redirect URLs**: `http://localhost:3000/auth/callback`, `http://localhost:3000/auth/recuperar`, and the corresponding production URLs (`https://<your-domain>/auth/callback`, `https://<your-domain>/auth/recuperar`).
   - Confirm **Automatic Identity Linking** is active (default in modern Supabase Auth for verified emails like Google, so signing in with Google using an existing verified email/password account links both identities into the same `auth.users` row).
3. **Local Docker Supabase (optional, for testing Google OAuth locally):**
   - In `supabase/config.toml`, enable `[auth.external.google]` with `enabled = true`, `client_id = "env(SUPABASE_AUTH_EXTERNAL_GOOGLE_CLIENT_ID)"`, and `secret = "env(SUPABASE_AUTH_EXTERNAL_GOOGLE_SECRET)"`.
   - Export those two env vars in your local shell (never commit them) and restart with `supabase stop && supabase start`.

---

### Phase 3 (Parallel Branch: `feat/phase-3-settings`): Clinic & Doctor Profile Settings (`Configuración`)

Can be developed in parallel with Phase 4 once Phase 2 is committed on `main`. Manually merge this branch into `main` after review.

#### [NEW] Settings API & Page
- `src/app/api/settings/route.ts` (`GET`), `src/app/api/settings/clinic/route.ts` (`PATCH`), `src/app/api/settings/profile/route.ts` (`PATCH`).
- `src/app/(doctor)/configuracion/page.tsx`: `Datos de la clínica` card, `Mi perfil médico` card, and a live prescription header preview component reused by the public/print plan layout.

---

### Phase 4 (Parallel Branch: `feat/phase-4-patients`): Patient Management (`Paciente` & `Antecedentes`)

Can be developed in parallel with Phase 3 once Phase 2 is committed on `main`. Manually merge this branch into `main` after review.

#### [NEW] Patients API Routes
- `src/app/api/patients/route.ts` (`GET` paginated list with `active`, `q`, `sort`, `page`; `POST` via `create_patient_with_history` RPC).
- `src/app/api/patients/[id]/route.ts` (`GET` patient + history + grouped episodes; `PATCH` patient info including replacing `Sin DPI` with validated 13-digit DPI and gender change triggering gynecological history clearing).
- `src/app/api/patients/[id]/history/route.ts` (`PATCH` `past_medical_history`).
- `src/app/api/patients/[id]/archive/route.ts` (`PATCH` toggle `active = false` / `true`). No `DELETE` route exists.

#### [NEW] Patients Pages & Components
- `src/app/(doctor)/pacientes/page.tsx`: `Activos` / `Archivados` tabs, search, sort (`Última actualización`, `Nombre (A-Z)`), responsive table/cards, pagination.
- `src/app/(doctor)/pacientes/nuevo/page.tsx`: Single scrollable 3-card form (`Datos generales`, `Contactos de emergencia`, `Antecedentes`) + sticky save bar + `Sin DPI` toggle + hidden `Antecedentes ginecológicos` for `Masculino` + soft-required confirmation modal.
- `src/app/(doctor)/pacientes/[id]/page.tsx`: Patient header card, 2-column desktop layout (`Información general` + `Antecedentes` on left, `Historia clínica` placeholder wired in Phase 5 on right), edit forms, and `Archivar paciente` / `Reactivar paciente` confirmation modals.

---

### Phase 5 (`main`, after Phase 4 is merged): Consultations (`Consulta`), Follow-ups (`Reconsulta`) & Mandatory Plans (`Plan`)

#### [NEW] Clinical Visit & Plan API Routes
- `src/app/api/patients/[id]/consultations/route.ts` (`POST` via `save_consultation_with_plan`).
- `src/app/api/consultations/[id]/route.ts` (`GET`, `PATCH` draft via `save_consultation_with_plan` or finalized via `update_finalized_clinical_record`, `DELETE` drafts only).
- `src/app/api/consultations/[id]/follow-ups/route.ts` (`POST` via `save_follow_up_with_plan`).
- `src/app/api/follow-ups/[id]/route.ts` (`GET`, `PATCH`, `DELETE` drafts only).
- `src/app/api/plans/[id]/route.ts` (`PATCH` finalized plan via `update_finalized_clinical_record`).

#### [NEW] Clinical Editor & Episode History Components
- `src/components/clinical/VitalSignsGroup.tsx`: Compact horizontal row (2x2 mobile) with split BP `[ 120 ] / [ 80 ] mmHg`, FC (`lpm`), FR (`rpm`), SatO2 (`%`), plus hidden-by-default `+ Mostrar temperatura, peso y altura` toggle (auto-expanded if existing values present).
- `src/app/(doctor)/pacientes/[id]/consultas/nueva/page.tsx` (and draft resume via `?draftId=...`): 2-step `Consulta inicial` -> `Plan de manejo` editor with editable `Fecha de la consulta`, 2-column 8-field `Examen físico`, `Impresión clínica`, optional `Diagnóstico`, large plain textareas for `Plan`, and sticky bottom action bar (`Cancelar`, `Descartar borrador`, `Guardar borrador`, `Siguiente: Plan` / `Guardar y cerrar`).
- `src/app/(doctor)/pacientes/[id]/consultas/[consultaId]/reconsultas/nueva/page.tsx`: 2-step `Reconsulta` -> `Plan de manejo` editor with collapsible `Resumen previo` panel (right-hand panel on desktop, top accordion on mobile) showing parent `Consulta` + latest `Reconsulta` and `Plan`.
- Episode-grouped `Historia clínica` on `/pacientes/[id]`: open drafts section (`Continuar borrador`, `Descartar borrador`), expandable `Consulta` episode cards with linked `Reconsultas` and `Plans`, direct `+ Nueva reconsulta` per episode, finalized detail views, and independent `Editar` forms (with optional `Motivo del cambio`).

---

### Phase 6 (Parallel Branch: `feat/phase-6-revisions`): Modification & Revision History (`Historial de cambios`)

Can be developed in parallel with Phase 7 once Phase 5 is merged into `main`. Manually merge this branch into `main` after review.

#### [NEW] Revisions API & Viewer
- `src/app/api/revisions/route.ts` (`GET` returning chronological revisions with editing doctor display names for a given `entityType` & `entityId`).
- `src/components/clinical/RevisionHistoryDrawer.tsx`: Read-only slide-over drawer/modal attached to finalized `Consulta`, `Reconsulta`, and `Plan` views showing version list, timestamp, doctor name, optional `Motivo del cambio`, default field-by-field `Antes` / `Después` diff, and `Ver versión completa` toggle.

---

### Phase 7 (Parallel Branch: `feat/phase-7-public-plan-print`): Public Patient Plan View, Sharing & Print / PDF

Can be developed in parallel with Phase 6 once Phases 3 & 5 are merged into `main`. Manually merge this branch into `main` after review.

#### [NEW] Sharing & Public Plan Routes
- `src/app/api/plans/[id]/regenerate-token/route.ts` (`POST` via `regenerate_plan_share_token`).
- `src/app/plan/[token]/page.tsx`: Server Component calling `get_public_plan_by_token`, forcing dynamic rendering (`export const dynamic = 'force-dynamic'`), setting `Cache-Control: no-store` and `X-Robots-Tag: noindex, nofollow` (via middleware/headers), displaying Clinic + Doctor header, Patient full name, age at consultation date (omitting DPI, phone, email), consultation date, `Terapéutico / Receta`, and `Exámenes e imágenes requeridas`, plus neutral unavailable state for invalid/draft tokens.

#### [NEW] Sharing Controls & Print / PDF Layouts
- `src/components/clinical/PlanSharePrintBar.tsx`: On finalized plans — `Copiar enlace`, `Compartir por WhatsApp`, `Imprimir / PDF` menu (`Imprimir plan completo`, plus `Imprimir receta` and `Imprimir orden de exámenes` when both sections have content), and `Regenerar enlace` confirmation modal.
- Print stylesheet rules using `data-print-mode="full|prescription|exams"` on the document container so both doctor and patient can print or save clean PDFs with clinic/doctor header and subtle `Expediente` on printed output while hiding all app chrome.

---

### Phase 8 (`main`, after Phases 6 & 7 are merged): Home Dashboard (`Inicio`) & Final Release Polish

#### [NEW] Dashboard API & Page
- `src/app/api/dashboard/route.ts` (`GET` active patient count, open drafts list, recent 5–10 finalized consultations/follow-ups).
- `src/app/(doctor)/page.tsx`: Greeting (`Hola, [Nombre del doctor]`), current date in `America/Guatemala`, summary strip, `Borradores pendientes` card with `Continuar` links, `Consultas recientes` list, and quick actions (`Nuevo paciente`, `Ver pacientes`).

#### Final Polish & Deployment Readiness
- Full Spanish copy, anti-clutter ([AGENTS.md](../../AGENTS.md)), accessibility, and responsive desktop/mobile audit.
- Verify Vercel environment variables (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`), production build, and Supabase Auth redirect URLs.

---

## Verification Plan

Every phase must pass all applicable verification checks before moving to the next phase and before marking items `[x]` in [FEATURES.md](FEATURES.md).

### Automated Tests
1. **Static analysis & build:**
   ```bash
   npm run typecheck && npm run lint && npm run build
   ```
2. **Unit tests (Vitest):**
   ```bash
   npm run test:unit
   ```
   Covers Zod schemas (medical bounds, BP pairing, 13-digit DPI, text caps), whitespace-to-`null` normalization, age calculation, WhatsApp `+502` link generation, blank soft-required detection, and revision diff formatting.
3. **Integration tests (Vitest against isolated local Docker Supabase DB):**
   ```bash
   npm run test:integration
   ```
   Covers SQL constraints, triggers, atomic RPCs, partial unique indexes, draft-vs-finalized delete protection, revision logging (and share-token exclusion), API Route Handlers, and strict RLS privacy isolation (`sysadmin` and `anon` verified to have zero access to all clinical tables).
4. **End-to-End tests (Playwright — desktop `1280x800` & mobile `390x844`):**
   ```bash
   npm run test:e2e
   ```
   Covers login/logout/password-reset/pending-user flows, Sysadmin user management & clinical route blocking, clinic/doctor settings, patient creation (`DPI` + `Sin DPI`, soft-required modal, male/female gynecological history, search, archive/reactivate), unified `Consulta` + `Plan` draft/discard/finalize, `Reconsulta` with `Resumen previo`, post-finalization edits + `Historial de cambios` diff viewer, public `/plan/[token]` lifecycle (draft 404 -> finalized 200 -> live update -> old token 404 after regenerate), WhatsApp link formatting, print modes, and `Inicio` dashboard.

### Manual Verification
- After **Phase A**: Confirm `git status` shows zero unintended edits to `AGENTS.md`, `SPEC.md`, `README.md`, `.gitignore`, `.env.example`, or `docs/`, and confirm `.env.local` is untouched.
- After **Phase B**: Confirm migrations apply cleanly (`supabase db reset` locally and/or `supabase db push`) and inspect RLS policies in Supabase Studio.
- After each UI phase (**Phases 1–8**): Visually review rendered desktop and mobile screens in the browser to confirm Spanish labels, clean spacing, absence of redundant pills/badges/emojis, and print preview formatting (`Imprimir plan completo`, `Receta`, `Orden de exámenes`).
