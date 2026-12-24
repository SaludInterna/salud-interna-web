# Implementation Plan - Salud Interna Web App

Main feature checklist and phased implementation plan for the Salud Interna clinic management web app. Mark each item with `[x]` once implemented, verified with unit, integration, and Playwright E2E tests, and approved.

Reference documents:
- Product specification: `SPEC.md`
- Doctor data model: `docs/doctor/DATA_MODEL.md`
- Database design: `docs/dev/DATABASE_DESIGN.md`
- UI design guidelines: `docs/dev/UI_DESIGN.md`
- Architecture, security & testing: `docs/dev/ARCHITECTURE.md`
- Non-technical clinical decisions summary: `docs/dev/CLINICAL_DESIGN_DECISIONS.md`

---

## Phase 0: Data Model & Schema Finalization (Prerequisite)

- [x] Confirm pending clarifications with the doctor in `docs/doctor/DATA_MODEL.md` (`clinical_impression` and `diagnosis` included on `Reconsulta`; `chief_complaint` kept on `Consulta` only)
- [x] Complete data-model, UI, and architecture design specifications (`DATABASE_DESIGN.md`, `UI_DESIGN.md`, `ARCHITECTURE.md`)
- [x] Create versioned Supabase PostgreSQL migrations implementing `DATABASE_DESIGN.md`:
  - [x] Core tables (`staff_profiles`, `clinic_settings`, `patients` with `record_number` sequence & nullable 13-digit `dpi`, `past_medical_history`, `consultations` with split `systolic_bp`/`diastolic_bp`, `follow_up_consultations`, `plans` with exclusive arc & `share_token`, `record_revisions`)
  - [x] Extreme medical `CHECK` constraints, exact `NUMERIC` types, `TEXT` length safety caps, and partial unique indexes
  - [x] Database triggers (`set_updated_at`, `prevent_permanent_deletes`, `prevent_unfinalize`, `validate_clinical_relationships`, `capture_clinical_revision`, `protect_record_revisions`, `clear_male_gynecological_history`)
  - [x] Atomic Postgres RPCs (`create_patient_with_history`, `save_consultation_with_plan`, `save_follow_up_with_plan`, `update_finalized_clinical_record`, `regenerate_plan_share_token`, `get_public_plan_by_token`)
- [x] Implement and verify Supabase Row-Level Security (RLS) policies:
  - [x] Active `doctor` role accesses shared clinic patient and clinical tables (draft-only `DELETE` on consultations/follow-ups/plans)
  - [x] `sysadmin` role has zero read/write access to all medical tables and `record_revisions`
  - [x] `anon` role has zero direct table access (public plans served strictly via `get_public_plan_by_token`)

---

## Phase 1: Project Foundation, Design System & Testing Infrastructure

- [x] Initialize Next.js (App Router, TypeScript) project with Tailwind CSS, `Inter` font, and Zod validation library
- [x] Configure Supabase SSR/client/server helpers, keeping `SUPABASE_SECRET_KEY` strictly server-only
- [x] Set up testing infrastructure:
  - [x] Vitest configuration for unit and integration tests
  - [x] Playwright configuration for desktop and mobile end-to-end tests
  - [x] Test database seeding/cleanup utilities and npm scripts
- [x] Implement the `Salud Interna` responsive layout shell per `UI_DESIGN.md` (Spanish UI, simple SVG icons, no emojis, no redundant pills/badges/chips, no `SALI OS` label):
  - [x] Indigo sidebar (`#0B1F4D`) with Doctor items (`Inicio`, `Pacientes`, `Configuración`) and Sysadmin item (`Usuarios`), plus mobile slide-over drawer
  - [x] Top bar with global patient search (`Buscar paciente por nombre, DPI, expediente o teléfono`) and signed-in user menu
  - [x] Color palette and typography tokens (`#2563EB` primary, `#60A5FA` secondary, `#8B5CF6` accent, `#F8FAFC` background, `#FFFFFF` surface, `#E2E8F0` border, `#1F2937` text)
- [x] Build shared UI components and domain utilities:
  - [x] Soft-required field markers and reusable non-blocking confirmation modal (`Campos sin completar`)
  - [x] Standard loading, empty, and error state components
  - [x] Shared Zod schemas matching `DATABASE_DESIGN.md` bounds, whitespace-to-`null` normalizer, age calculator, and WhatsApp `+502` link helper
- [x] Add unit and Playwright E2E smoke tests verifying layout rendering on desktop and mobile viewports

---

## Phase 2: Authentication, Authorization & Sysadmin Panel

- [x] Configure Supabase Auth with Email/Password and Google OAuth, verifying automatic identity linking for same verified email
- [x] Implement Login (`/login`), OAuth callback (`/auth/callback`), Password Reset (`/auth/recuperar`), and Logout flows in Spanish
- [x] Implement `Acceso pendiente` (`/acceso-pendiente`) screen for authenticated users with `pending` or `deactivated` status
- [x] Implement Next.js middleware and server-side route/API guards enforcing `ARCHITECTURE.md` access matrix (blocking `sysadmin` from all clinical routes and APIs)
- [x] Create documented `scripts/bootstrap-sysadmin.ts` script for initial `Sysadmin` provisioning
- [x] Build Sysadmin User & Role Management panel (`/admin/usuarios`) and `/api/admin/users*` endpoints:
  - [x] List staff accounts with role and status (`Activo`, `Pendiente`, `Desactivado`)
  - [x] Invite/create staff account with pre-assigned role (`Doctor` or `Administrador`)
  - [x] Approve pending users and assign or update roles
  - [x] Deactivate and reactivate staff accounts without deleting audit references
- [x] Write unit, integration, and Playwright E2E tests covering login, password reset, pending-user blocking, Sysadmin user management, and strict Sysadmin privacy isolation

---

## Phase 3: Clinic & Doctor Profile Settings (`Configuración`)

- [x] Implement `/api/settings*` routes for reading and updating shared `clinic_settings` and personal `staff_profiles` metadata
- [x] Build `Configuración` (`/configuracion`) page:
  - [x] Shared clinic metadata (`Nombre de la clínica`, `Dirección`, `Teléfono`)
  - [x] Personal doctor profile (`Nombre completo`, `Especialidad`, `Número de colegiado`)
  - [x] Live preview of the printed prescription header
- [x] Write unit, integration, and Playwright E2E tests for settings validation and persistence

---

## Phase 4: Patient Management (`Paciente` & `Antecedentes`)

- [ ] Implement `/api/patients*` routes backed by `create_patient_with_history` RPC (no delete endpoints)
- [ ] Build Patients directory (`/pacientes`) with **`Activos`** and **`Archivados`** tabs:
  - [ ] Paginated list showing name, age, gender, DPI (or `Sin DPI · Expediente`), and phone
  - [ ] Search by name, DPI, `Expediente` (`record_number`), or phone (shared with global top-bar search)
  - [ ] Sort options (`Última actualización`, `Nombre (A-Z)`)
- [ ] Build New Patient page (`/pacientes/nuevo`) as a single scrollable 3-card form (`Datos generales`, `Contactos de emergencia`, `Antecedentes`) with sticky save bar:
  - [ ] Hard-require `Nombres`, `Apellidos`, `Fecha de nacimiento`, `Género`, and `DPI` (or `Sin DPI` checked)
  - [ ] DPI rules: 13-digit numeric validation + uniqueness check; `Sin DPI` sets `dpi = NULL` and assigns auto-generated unique `record_number` (`SI-000001`)
  - [ ] Soft-require contact fields and `Antecedentes` fields with visual indicators and confirmation modal on save with blanks
  - [ ] Hide `Antecedentes ginecológicos` when `Género` is `Masculino` and store `NULL`
- [ ] Build Patient Profile page (`/pacientes/[id]`):
  - [ ] Display general information, `Expediente`, emergency contacts, and `Antecedentes`
  - [ ] Edit flows for `Paciente` and `Antecedentes` (including replacing `Sin DPI` with a validated unique 13-digit DPI, and clearing `gynecological_history` if gender is corrected to `Masculino`)
  - [ ] Archive (`Archivar paciente`) and Reactivate (`Reactivar paciente`) actions with confirmation modals
- [ ] Write unit, integration, and Playwright E2E tests covering DPI validation/skip/replacement, soft-required warning modal, male/female gynecological history handling, search, and `Activos`/`Archivados` tabs

---

## Phase 5: Consultations (`Consulta`), Follow-ups (`Reconsulta`) & Mandatory Plans (`Plan`)

- [ ] Implement `/api/patients/[id]/consultations`, `/api/consultations/[id]`, `/api/consultations/[id]/follow-ups`, `/api/follow-ups/[id]`, and `/api/plans/[id]` routes using atomic RPCs (supporting `draft` discard and blocking delete on `finalized`)
- [ ] Build unified 2-step `Nueva consulta` workflow (`/pacientes/[id]/consultas/nueva`):
  - [ ] Step 1 (`Consulta`): editable `Fecha de la consulta`, grouped vital signs row (split `[ 120 ] / [ 80 ] mmHg` BP + FC, FR, SatO2), hidden-by-default optional measurements toggle (`Temperatura`, `Peso`, `Altura`), `Motivo de consulta`, 2-column desktop / 1-column mobile `Examen físico` (8 plain textareas), `Impresión clínica`, optional `Diagnóstico`
  - [ ] Step 2 (`Plan`): large plain multiline textareas for `Terapéutico / Receta` and `Exámenes e imágenes requeridas`
  - [ ] Sticky bottom bar: `Cancelar`, `Descartar borrador` (for existing drafts), `Guardar borrador`, `Siguiente: Plan` / `Guardar y cerrar` (with soft-required warning modal)
- [ ] Build unified 2-step `Nueva reconsulta` workflow (`/pacientes/[id]/consultas/[consultaId]/reconsultas/nueva`):
  - [ ] Enforce prerequisite: available only from an existing parent `Consulta`
  - [ ] Collapsible `Resumen previo` panel (right-hand panel on desktop, top accordion on mobile) showing parent `Consulta` + latest `Reconsulta` and `Plan`
  - [ ] Step 1 (`Reconsulta`): editable `Fecha de la consulta`, vital signs row, toggleable optional measurements, large full-width textareas for `Datos subjetivos` and `Datos objetivos`, `Impresión clínica`, optional `Diagnóstico`
  - [ ] Step 2 (`Plan`): `Terapéutico / Receta` and `Exámenes e imágenes requeridas`
- [ ] Build Episode-Grouped `Historia clínica` on Patient Profile (`/pacientes/[id]`):
  - [ ] Open drafts section with `Continuar borrador` and `Descartar borrador`
  - [ ] Expandable `Consulta` episode cards displaying linked `Reconsultas` and `Plans`, with `+ Nueva reconsulta` directly on each episode
- [ ] Build finalized detail views and independent `Editar` forms for `Consulta`, `Reconsulta`, and `Plan` (with optional `Motivo del cambio` input)
- [ ] Write unit, integration, and Playwright E2E tests covering medical bounds, BP pairing, draft save/resume/discard, finalize flow, `Reconsulta` context panel, episode grouping, and independent post-finalization edits

---

## Phase 6: Modification & Revision History (`Historial de cambios`)

- [ ] Implement `GET /api/revisions` returning chronological revision entries for a finalized `Consulta`, `Reconsulta`, or `Plan`
- [ ] Build doctor-facing read-only `Historial de cambios` drawer/modal on finalized `Consulta`, `Reconsulta`, and `Plan` views:
  - [ ] Version list with timestamp, editing doctor name, and optional `Motivo del cambio`
  - [ ] Default field-by-field `Antes` / `Después` comparison of changed fields
  - [ ] Toggle (`Ver versión completa`) to inspect the full prior snapshot
- [ ] Verify `share_token` regeneration does not log a clinical revision, and revision history is completely inaccessible to public links and `Sysadmin`
- [ ] Write unit, integration, and Playwright E2E tests verifying revision trigger snapshots, diff rendering, optional edit reason, and privacy boundaries

---

## Phase 7: Public Patient Plan View, Sharing & Print / PDF

- [ ] Implement `POST /api/plans/[id]/regenerate-token` and public plan lookup via `get_public_plan_by_token` (`Cache-Control: no-store`, `X-Robots-Tag: noindex, nofollow`)
- [ ] Build public read-only Patient Plan page (`/plan/[token]`):
  - [ ] Returns clean unavailable state for invalid tokens or draft plans
  - [ ] Displays Clinic & Doctor header, Patient full name, age at consultation date (omitting DPI, phone, and email), consultation date, `Terapéutico / Receta`, and `Exámenes e imágenes requeridas`
  - [ ] Immediately reflects post-finalization edits (never exposes revision history or internal clinical notes)
- [ ] Add doctor sharing controls on finalized Plans:
  - [ ] `Copiar enlace` with confirmation feedback
  - [ ] `Compartir por WhatsApp` (`wa.me` with pre-filled Spanish message and automatic `+502` normalization for 8-digit numbers)
  - [ ] `Regenerar enlace` with confirmation modal invalidating the previous token immediately
- [ ] Implement Print / Save as PDF layouts (for both doctor and patient):
  - [ ] Print stylesheet hiding UI chrome and showing clean clinic/doctor prescription formatting (with optional `Expediente` on printed output)
  - [ ] `Imprimir plan completo`, plus separate `Imprimir receta` (pharmacy) and `Imprimir orden de exámenes` (lab) options when both sections have content
- [ ] Write unit, integration, and Playwright E2E tests covering token generation, draft 404, live updates, token regeneration, WhatsApp URLs, PII minimization, and print layouts

---

## Phase 8: Home Dashboard (`Inicio`) & Final Release Polish

- [ ] Implement `GET /api/dashboard` and minimal `Inicio` dashboard (`/`) for doctors:
  - [ ] Greeting, active patient count, `Borradores pendientes` card with direct resume links, `Consultas recientes` list, and quick actions (`Nuevo paciente`, `Ver pacientes`)
- [ ] Perform full Spanish copy, accessibility, and `AGENTS.md` compliance audit across desktop and mobile viewports
- [ ] Verify Vercel deployment configuration, environment variables, and Supabase Auth redirect URLs
- [ ] Run full regression suite (Vitest unit + integration tests and Playwright E2E tests) with zero failures

---

## Post-V1 Backlog (Deferred)

Items from `SPEC.md` and `docs/refs` explicitly deferred beyond V1:
- `Nurse` role (read access to medical records and scoped editing of specific patient/vital fields)
- Appointments & scheduling (`Agenda / Citas`)
- Clinical calculators (`Calculadoras Clínicas`: MELD, Child-Pugh, CKD-EPI, Framingham, etc.)
- Lab results tracking & patient trend charts (`Resultados y Gráficas`)
- File attachments & medical document uploads (`Documentos / Adjuntos`)
- Clinical library & patient educational resources (`Biblioteca`)
- Clinic reports & analytics (`Reportes`)
- CIE-10 structured diagnosis coding
- Automatic BMI (`IMC`) calculation
- Rich-text formatting toolbar for clinical notes and plans
- Custom SMTP server configuration for Supabase Auth emails (staff invitations and password resets beyond built-in rate limits)
