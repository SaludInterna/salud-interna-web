# UI Design Guidelines - Salud Interna Web App

Visual system, layout architecture, screen specifications, form behaviors, and print/PDF guidelines for the Salud Interna web app.

Related documents:
- Visual palette & typography reference: `docs/refs/ref00.jpeg` (colors and typography only; see branding & anti-clutter overrides below)
- Project style rules: `AGENTS.md`
- Database schema & bounds: `docs/dev/DATABASE_DESIGN.md`
- Application routes & APIs: `docs/dev/ARCHITECTURE.md`

---

## 1. Visual Identity & Style Rules

### 1.1 Branding
- Brand name throughout the app: **`Salud Interna`** (do **not** display `SALI OS`).
- Mark: clean custom SVG medical-cross emblem paired with `Salud Interna` in the sidebar and prescription headers (replaceable if final vector artwork is supplied later).

### 1.2 Color Palette (Tailwind CSS Tokens)
| Token | Hex | Usage |
| --- | --- | --- |
| Sidebar / Primary Dark | `#0B1F4D` | Left navigation sidebar background, dark brand accents |
| Primary Action | `#2563EB` | Primary buttons (`Guardar y cerrar`, `+ Nuevo paciente`), active navigation highlight, focus rings |
| Secondary Accent | `#60A5FA` | Subtle hover accents, secondary icons, links on dark sidebar |
| Tertiary Accent | `#8B5CF6` | Highlighted print/share actions where distinct emphasis helps |
| Page Background | `#F8FAFC` | Main canvas background |
| Surface | `#FFFFFF` | Cards, modals, tables, form containers |
| Border | `#E2E8F0` | Card borders, dividers, input borders |
| Primary Text | `#1F2937` | Headings and body copy |
| Muted Text | `#64748B` | Secondary labels, timestamps, helper text |
| Semantic Feedback | `#16A34A` / `#D97706` / `#DC2626` | Success toasts, soft-required warning dialogs, validation errors / destructive confirmations |

### 1.3 Typography & Iconography
- **Font:** `Inter` (`next/font/google`), clean hierarchy (`text-2xl font-semibold` page titles, `text-base font-semibold` card headings, `text-sm` labels and body copy).
- **Icons:** Simple, consistent outline SVG icons (e.g., `lucide-react`). Never use emojis or non-standard Unicode symbols.
- **Language:** 100% of visible UI text, labels, placeholders, validation messages, and empty states in **Spanish**.

### 1.4 Strict Anti-Clutter Rules (from `AGENTS.md`)
- **No redundant chips, pills, or badges:** Do **not** replicate the decorative pills shown in `docs/refs/ref01.jpeg`–`ref03.jpeg` (e.g., `Paciente activo`, `HTA`, `DM2`, `IMC 32.4` header pills, internal technical state tags).
- Keep headers focused on essential clinical facts (patient name, age, gender, DPI or `Expediente`).
- Only show a subtle text indicator when clinically actionable (e.g., `Borrador` on an unfinished consultation so the doctor knows it is not yet finalized, or `Archivado` when viewing an archived patient).
- Avoid excessive animations or transitions; keep state changes crisp and immediate.

---

## 2. Responsive Shell & Navigation

### 2.1 Breakpoints
- **Desktop (`>= 1024px`):** Fixed left sidebar (`240px` width, `#0B1F4D`), sticky top bar (`64px`), spacious main content area (`max-w-6xl` or fluid up to `1280px`).
- **Tablet & Mobile (`< 1024px`):** Collapsible slide-over sidebar drawer triggered from a top-left menu button; full-width stacked forms; touch-friendly controls (`min-h-[44px]` tap targets).

### 2.2 Navigation Items by Role
- **Doctor Sidebar:**
  - `Inicio` (`/`)
  - `Pacientes` (`/pacientes` — contains `Activos` and `Archivados` tabs inside the page)
  - `Configuración` (`/configuracion`)
- **Sysadmin Sidebar:**
  - `Usuarios` (`/admin/usuarios`)
- **Top Bar (Doctor):**
  - Global patient search input (`Buscar paciente por nombre, DPI, expediente o teléfono`) with instant dropdown results and keyboard navigation.
  - Signed-in user menu (doctor name, link to `Configuración`, `Cerrar sesión`).

---

## 3. Core Interaction Patterns

### 3.1 Hard-Required vs. Soft-Required Validation
- **Hard-required fields** (Patient core identity: `Nombres`, `Apellidos`, `Fecha de nacimiento`, `Género`, and `DPI` unless `Sin DPI` is checked):
  - Marked with `*`.
  - Block form submission if empty or invalid, displaying clear inline Spanish error messages and focusing the first invalid field.
- **Soft-required fields** (Patient contact fields, `Antecedentes`, `Consulta`, `Reconsulta`, and `Plan` fields):
  - Marked with a subtle visual indicator (`*` or muted helper cue) so the doctor knows they are expected.
  - **Never block saving.** On clicking `Guardar` (for Patient) or `Guardar y cerrar` (for Consultation + Plan), if any soft-required field is blank, open a clean confirmation modal:
    - Title: `Campos sin completar`
    - Body: lists the count (and brief list) of empty recommended fields — *"Hay campos recomendados sin completar. ¿Desea guardar de todos modos?"*
    - Actions: `Revisar campos` (secondary, closes modal) and `Guardar de todos modos` (primary, submits form).
  - Clicking `Guardar borrador` never triggers the blank-field confirmation modal.
- **Numeric medical bounds:** If a entered vital sign or measurement falls outside extreme valid bounds (e.g., `SatO2 > 100`, `systolic <= diastolic`, negative values, or only one half of blood pressure filled), block save with a clear inline Spanish message stating the valid range.

### 3.2 Multiline Clinical Text Inputs
- Use clean, plain `<textarea>` inputs (no rich-text toolbar) with comfortable default heights and vertical resizing:
  - Physical exam fields (`Actitud` .. `Rectal`), `Antecedentes`, `Motivo de consulta`, `Impresión clínica`, `Diagnóstico`: 3–4 rows (~1–2 paragraphs visible).
  - `Datos subjetivos`, `Datos objetivos`, `Terapéutico / Receta`, `Exámenes e imágenes requeridas`: 8–10 rows (~4–5 paragraphs visible).
- Preserve line breaks everywhere rendered (`whitespace-pre-wrap`).
- Helpful placeholders guide formatting without forcing structure (e.g., `Impresión clínica` placeholder: `1. Primer diagnóstico presuntivo\n2. Segundo diagnóstico presuntivo`).

---

## 4. Screen-by-Screen Design Specifications

### 4.1 Auth & Access Screens
- **`/login`:** Centered white card on `#F8FAFC` background with `Salud Interna` emblem, Email + Password inputs, primary `Iniciar sesión` button, divider `o`, `Continuar con Google` button, and `¿Olvidaste tu contraseña?` link. No public sign-up tab.
- **`/auth/recuperar`:** Simple email input to request a password reset link, plus password reset confirmation form.
- **`/acceso-pendiente`:** Calm informational screen explaining that the account is awaiting activation/role assignment by the clinic administrator, with a `Cerrar sesión` button.

### 4.2 Home Dashboard (`Inicio` — `/`)
- Header: `Hola, [Nombre del doctor]` and current date.
- Summary strip: single clean metric card for `Pacientes activos` (and `Borradores pendientes` count if > 0) + quick action buttons (`Nuevo paciente`, `Ver pacientes`).
- Two focused content cards:
  1. **`Borradores pendientes`** (shown when drafts exist): lists open draft consultations/follow-ups with patient name, visit type, last edited time, and `Continuar` button.
  2. **`Consultas recientes`**: last 5–10 finalized visits with patient name, date, visit type (`Consulta` / `Reconsulta`), and direct link to open the patient record.

### 4.3 Patients Directory (`/pacientes`)
- Header: `Pacientes` title + primary `+ Nuevo paciente` button.
- Two clear page tabs: **`Activos`** (default) | **`Archivados`**.
- Search input (filters by name, DPI, `Expediente`, or phone) + sort dropdown (`Última actualización`, `Nombre (A-Z)`).
- Responsive table on desktop / stacked cards on mobile showing:
  - Full name (`Apellidos, Nombres`)
  - Age & gender (`38 años · Femenino`)
  - `DPI` (or `Sin DPI · SI-000042` when DPI is omitted)
  - `Teléfono` (or `—` if blank)
  - Direct click navigates to `/pacientes/[id]`.
- Pagination controls at the bottom (e.g., 20 patients per page).

### 4.4 New Patient (`/pacientes/nuevo`)
- Single scrollable page with 3 clearly separated white cards and a sticky bottom bar (`Cancelar`, `Guardar paciente`):
  1. **`Datos generales`:** `Nombres *`, `Apellidos *`, `Fecha de nacimiento *`, `Género *` (`Femenino` / `Masculino`), `DPI *` (13-digit numeric input) paired with a `Sin DPI` checkbox (checking disables/clears the DPI input and displays a brief note that an automatic `Expediente` number will be assigned), `Teléfono`, `Correo electrónico`.
  2. **`Contactos de emergencia`:** `Contacto de emergencia 1` (Name, Phone) and `Contacto de emergencia 2 (opcional)` (Name, Phone).
  3. **`Antecedentes`:** 2-column grid on desktop (1-column on mobile) containing `Antecedentes familiares`, `Antecedentes médicos`, `Antecedentes quirúrgicos`, `Antecedentes traumáticos`, `Antecedentes ginecológicos` (**completely hidden** when `Género` is `Masculino`), `Alergias`, `Consumo de tabaco`, `Consumo de alcohol`, `Consumo de sustancias`.

### 4.5 Patient Profile (`/pacientes/[id]`)
- **Patient Header Card:** Full name, computed age, gender, `DPI` (and `Expediente`), `Editar datos` button, primary `+ Nueva consulta` button, and secondary `Archivar paciente` (or `Reactivar paciente` when archived) action with confirmation modal.
- **Two-column desktop layout (stacked on mobile):**
  - **Left Column (`~34%`):**
    - `Información general` card (birth date, phone, email, emergency contacts) with `Editar` button.
    - `Antecedentes` card (all recorded histories; `Antecedentes ginecológicos` hidden for male patients) with `Editar` button.
  - **Right Column (`~66%`) — `Historia clínica`:**
    - If open drafts exist, display them at the top with `Continuar borrador` and `Descartar borrador` actions.
    - **Episode-grouped consultation list:** Each initial `Consulta` renders as an expandable episode card showing its date, `Motivo de consulta` / `Impresión clínica` preview, link to view/edit the `Consulta` and its `Plan`, and a direct **`+ Nueva reconsulta`** button on the episode header.
    - Expanding an episode displays its linked `Reconsultas` (newest first), each with direct links to inspect/edit the `Reconsulta` and its `Plan`.
    - Empty state when the patient has no consultations yet: clean prompt with `+ Nueva consulta` (no `Reconsulta` option shown).

### 4.6 Unified Consultation & Plan Editor (`Consulta` / `Reconsulta` -> `Plan`)
- **Top Patient Strip:** Compact bar keeping the patient's name, age, gender, and `Expediente` visible throughout the visit.
- **2-Step Progress Indicator:**
  - Step 1: `1. Consulta inicial` (or `1. Reconsulta`)
  - Step 2: `2. Plan de manejo`
  - Doctor can click freely between Step 1 and Step 2 before finalizing.
- **Step 1 — `Consulta inicial` Layout:**
  - `Fecha de la consulta` (date/time input defaulting to current local time, editable).
  - **`Signos vitales` card:** 4 compact inputs in a single horizontal row on desktop (2x2 on mobile):
    - `Presión arterial`: two adjacent numeric inputs `[ 120 ] / [ 80 ]` with `mmHg` suffix.
    - `Frecuencia cardíaca`: numeric input with `lpm` suffix.
    - `Frecuencia respiratoria`: numeric input with `rpm` suffix.
    - `Saturación de oxígeno`: numeric input with `%` suffix.
  - **Optional measurements toggle:** Compact button `+ Mostrar temperatura, peso y altura` (hidden by default; if editing a draft/record that already has values, expands automatically). Reveals `Temperatura (°C)`, `Peso (kg)`, `Altura (cm)`.
  - **`Motivo de consulta`:** Full-width textarea.
  - **`Examen físico` card:** 2-column grid on desktop (1-column on mobile) for all 8 fields (`Actitud`, `Cabeza y cuello`, `Tórax`, `Abdomen`, `Genitourinario`, `Extremidades`, `Neurológico`, `Rectal`).
  - **`Evaluación` card:** `Impresión clínica` (bullet/numbered guidance placeholder) and `Diagnóstico (opcional)`.
- **Step 1 — `Reconsulta` Layout:**
  - Responsive 2-column layout on desktop when context panel is expanded (`~68%` editor / `~32%` collapsible right-hand `Resumen previo` panel); top collapsible accordion on mobile.
  - **`Resumen previo` panel:** Shows the parent `Consulta` (`Fecha`, `Motivo de consulta`, `Impresión clínica`, `Diagnóstico`) and the most recent `Reconsulta` + `Plan` (`Terapéutico / Receta`, `Exámenes`) for instant reference without leaving the page.
  - **Editor column:**
    - `Fecha de la consulta`, `Signos vitales` row, hidden-by-default optional measurements toggle.
    - Large full-width textareas (~8–10 rows) for `Datos subjetivos` and `Datos objetivos`.
    - `Impresión clínica` and `Diagnóstico (opcional)`.
- **Step 2 — `Plan` Layout:**
  - Large full-width textareas (~8–10 rows) for:
    - `Terapéutico / Receta`
    - `Exámenes e imágenes requeridas`
- **Sticky Bottom Action Bar:**
  - Left: `Cancelar` (returns to patient profile; prompts if unsaved local changes) and `Descartar borrador` (shown only when editing an existing draft, with confirmation modal).
  - Right: `Guardar borrador` (secondary) and `Siguiente: Plan` (on Step 1) / `Guardar y cerrar` (primary on Step 2, triggering soft-required warning modal if blanks exist).

### 4.7 Finalized Detail Views, Independent Editing & `Historial de cambios`
- Viewing a finalized episode lets the doctor inspect `Consulta`, any `Reconsulta`, and each paired `Plan` cleanly.
- Each finalized `Consulta`, `Reconsulta`, and `Plan` has its own independent **`Editar`** button and **`Historial de cambios`** button (shown when at least one revision exists).
- **Editing a finalized record:**
  - Opens the form for that specific entity only, plus an optional `Motivo del cambio (opcional)` text input right above `Guardar cambios`.
  - Shows the soft-required confirmation modal if any recommended field is blank.
- **`Historial de cambios` Drawer / Modal:**
  - Lists revisions newest-first with version label, date/time, editing doctor's name, and optional `Motivo del cambio`.
  - Default view highlights **only the fields that changed** in a clear `Antes` / `Después` comparison.
  - Includes a toggle (`Ver versión completa`) to inspect the entire snapshot of that prior version.

### 4.8 Doctor Sharing Controls, Public Patient Plan (`/plan/[token]`) & Print / PDF
- **Doctor Plan Action Bar (on finalized Plans only):**
  - `Copiar enlace` (copies full `/plan/[token]` URL with temporary confirmation text `Enlace copiado`).
  - `Compartir por WhatsApp` (opens `https://wa.me/...` with a pre-filled Spanish message and link; automatically prepends `502` if the patient's phone is an 8-digit Guatemalan number).
  - `Imprimir / PDF` menu:
    - `Imprimir plan completo`
    - When both `Terapéutico / Receta` and `Exámenes e imágenes requeridas` have content, also show `Imprimir receta` and `Imprimir orden de exámenes`.
  - `Regenerar enlace` (secondary action with confirmation modal explaining the previous link will stop working immediately).
- **Public Patient Plan Page (`/plan/[token]`):**
  - Zero login required; no clinic sidebar or internal navigation.
  - Clean single-column white document card (`max-w-3xl mx-auto`) on `#F8FAFC` background:
    - **Clinic & Doctor Header:** `Salud Interna` emblem + clinic name, address, phone; doctor full name, specialty, colegiado number.
    - **Patient & Visit Header:** Patient full name, age at consultation date (e.g. `38 años`), and formatted consultation date. **Omit DPI, phone, and email** on the shareable web link to minimize exposed personal data; `Expediente` (`record_number`) may be displayed subtly on printed output when needed.
    - **`Terapéutico / Receta` section** (rendered when non-empty, preserving line breaks).
    - **`Exámenes e imágenes requeridas` section** (rendered when non-empty, preserving line breaks).
    - **Print / Save as PDF controls** at the top/bottom (hidden automatically when printing via `@media print`): `Imprimir / Guardar PDF` (and separate `Imprimir receta` / `Imprimir orden de exámenes` buttons when both sections have content).
  - **Invalid or draft link state:** Clean neutral message (`Este enlace no está disponible o ya no es válido. Por favor, comuníquese con la clínica.`) without confirming whether a record exists.

### 4.9 Clinic & Doctor Settings (`/configuracion`)
- Two clean cards:
  1. **`Datos de la clínica`** (shared): `Nombre de la clínica`, `Dirección`, `Teléfono`.
  2. **`Mi perfil médico`** (per doctor): `Nombre completo`, `Especialidad`, `Número de colegiado`.
- Live mini-preview of how the prescription header will look when printed.

### 4.10 Sysadmin User Management (`/admin/usuarios`)
- Header: `Gestión de usuarios` + `+ Invitar usuario` button.
- Table listing all staff accounts: Email, Name, Role (`Doctor` / `Administrador` / `Sin asignar`), Status (`Activo` / `Pendiente` / `Desactivado`), and Actions (`Asignar / Cambiar rol`, `Activar`, `Desactivar`).
- Invite modal: Email + Role (`Doctor` / `Administrador`).
- Sysadmin sees **no** links to patients, consultations, or clinical settings anywhere in the UI.
