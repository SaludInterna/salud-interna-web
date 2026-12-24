# Clinical & Management Design Decisions - Salud Interna

This document summarizes the key decisions made for the first version of the Salud Interna clinic management app. It focuses strictly on how patient care, medical records, prescriptions, and clinic administration will work day to day.

---

## 1. Scope & Branding of Version 1

Version 1 focuses on the core day-to-day clinical workflow: registering patients, documenting initial and follow-up consultations, creating treatment plans, and sharing prescriptions and exam orders with patients.

**Included in Version 1:**
- **Branding & visual style:** Uses **`Salud Interna`** branding throughout, with a clean, calm, uncluttered layout (dark blue navigation sidebar, crisp white cards, and responsive layouts usable on both desktop computers and phones) without distracting decorative tags or visual clutter.
- **Home screen (`Inicio`):** A simple overview showing the count of active patients, any unfinished consultation drafts, recent consultations, and quick shortcuts (such as registering a new patient).
- **Patient directory & medical history (`Pacientes` and `Historia Clínica`):** Complete patient records, past medical history, consultations, follow-ups, plans, and edit history. Archived patients are accessible through a dedicated **`Archivados`** tab inside `Pacientes`.
- **Prescription & exam sharing:** Private direct links for patients to view and print their treatment plans.
- **Clinic & doctor settings (`Configuración`):** Editable clinic and doctor details displayed on prescriptions and exam orders.
- **Staff account management:** Controlled onboarding and role assignment for clinic personnel.

**Planned for future versions (not included in Version 1):**
- Nurse role and permissions
- Appointment calendar (`Agenda / Citas`)
- Clinical calculators (MELD, Child-Pugh, CKD-EPI, etc.)
- Lab result charts and trend graphs
- Document and file attachments
- Educational library and clinic reports
- Structured CIE-10 diagnosis codes and automatic BMI (`IMC`) calculation

---

## 2. Clinic Staff Roles, Onboarding & Privacy

- **Active roles in Version 1:**
  - **Doctor:** Full access to register and update patients, document consultations and follow-ups, create and update treatment plans, view edit history, and share plans with patients.
  - **System Administrator (`Sysadmin`):** Manages staff accounts and roles only. For patient confidentiality, the System Administrator has **zero access** to patient profiles, medical histories, consultations, treatment plans, or edit history.
  - **Patient:** Does not need to create an account or log in. Patients only view their own finalized treatment plans through a private link shared by the doctor.
- **Controlled staff access:** New staff members cannot self-register directly into clinic records. Accounts must be invited or approved by the System Administrator before accessing the clinic.
- **Ready for multiple doctors:** Although one doctor currently runs the clinic, the system is designed so additional doctors can join in the future. All doctors in the clinic share access to the clinic's patient records, and every consultation, plan, and edit records which doctor wrote or updated it.

---

## 3. Patient Registration & Medical History (`Paciente` & `Antecedentes`)

- **Fast single-page registration:** Registering a new patient uses one clean scrollable page divided into three clear sections (`Datos generales`, `Contactos de emergencia`, and `Antecedentes`) so the doctor can enter information quickly without clicking through extra steps.
- **Clinic record number (`Expediente`) & DPI handling:**
  - Every patient automatically receives a unique clinic record number (for example, `SI-000001`).
  - When entered, the **DPI** is validated to be 13 digits and unique across all patients.
  - If a patient does not have a DPI (for example, a minor, a foreigner, or someone who forgot it), the doctor can check **`Sin DPI`**, and the patient is still uniquely identified by their clinic `Expediente`.
  - If the patient brings their DPI on a future visit, the doctor can edit the profile and add their real 13-digit DPI.
- **Flexible saving of incomplete information:**
  - Only essential identification fields are strictly required to create a patient: **First name, Last name, Date of birth, Gender, and DPI (or `Sin DPI`)**.
  - Contact fields (phone number, email, primary emergency contact) and **Past Medical History (`Antecedentes`)** are marked as recommended/required, but if any are left blank (for example, an older patient without an email address), the app displays a confirmation warning and still allows saving.
- **Gender-appropriate medical history:** **Gynecological history (`Antecedentes ginecológicos`)** is automatically hidden whenever the patient's gender is Male (and cleared if a patient's gender was entered incorrectly and later corrected to Male).
- **No permanent deletion:** Patient records are never deleted. Inactive patients can be **archived**, removing them from the main list and default searches into the **`Archivados`** tab inside `Pacientes`, where they can still be reviewed or **reactivated** if they return.

---

## 4. Consultations (`Consulta`), Follow-ups (`Reconsulta`) & Plans (`Plan`)

- **Organized by medical episode:** Because a patient may visit for different health issues over time, the patient's clinical history groups visits by episode:
  - Each **Initial Consultation (`Consulta`)** represents a distinct health issue and expands to show all of its linked **Follow-up Consultations (`Reconsultas`)** and **Plans (`Planes`)**.
  - The doctor starts a **`+ Nueva reconsulta`** directly from the relevant initial consultation. A follow-up can only be created if an initial consultation exists for that patient.
- **Fields on Initial vs. Follow-up Consultations:**
  - **Initial Consultation (`Consulta`):** Includes vital signs, optional measurements, chief complaint (`Motivo de consulta`), full 8-section physical exam (`Examen físico`, displayed in a compact 2-column layout on desktop for easy reading), clinical impression (`Impresión clínica`), and optional diagnosis (`Diagnóstico`).
  - **Follow-up Consultation (`Reconsulta`):** Includes vital signs, optional measurements, large spaces for subjective and objective evolution (`Datos subjetivos` and `Datos objetivos`), clinical impression (`Impresión clínica`), and optional diagnosis (`Diagnóstico`).
- **Full context during follow-ups:** When writing a `Reconsulta`, a collapsible side panel (or top expandable summary on phones) displays the parent `Consulta` and the most recent `Reconsulta` and `Plan`, so the doctor can review prior findings and treatment without leaving the screen.
- **Unified Consultation + Plan workflow:** Because every consultation requires a treatment plan, the doctor completes the consultation and its plan in a single two-step flow (`Consulta`/`Reconsulta` followed by `Plan`):
  - **Save draft (`Guardar borrador`):** Saves an in-progress consultation privately if interrupted during a visit so it can be resumed later.
  - **Discard draft (`Descartar borrador`):** If a draft was accidentally opened under the wrong patient before being finalized, the doctor can discard that draft. Once finalized, consultations and plans are strictly permanent and can never be deleted.
  - **Save and close (`Guardar y cerrar`):** Finalizes the consultation and plan. If any recommended clinical or plan fields are blank, a confirmation warning appears while still allowing the doctor to save.
- **Consultation date:** Automatically filled with the current date and time, and editable by the doctor (useful when completing notes later in the day or documenting a visit retroactively).
- **Vital signs & realistic medical safeguards:**
  - Core vital signs are grouped in a compact row: **Blood pressure** is entered as two side-by-side numbers (`Systolic / Diastolic mmHg`, e.g., `120 / 80`), alongside heart rate (`FC`), respiratory rate (`FR`), and oxygen saturation (`SatO2`).
  - Optional measurements (temperature, weight, height) stay hidden by default behind a single toggle button.
  - Numeric safety checks prevent accidental typos (such as impossible negative values, oxygen saturation above 100%, or diastolic pressure higher than systolic pressure) while still allowing even the most extreme real medical cases (from premature newborns and severe shock or hypothermia to hypertensive crisis and extreme body weights).
  - Clinical notes, impressions, prescriptions, and exam orders use clean multi-line text boxes (preserving line breaks) for fast, distraction-free typing.

---

## 5. Tracking Modifications (Revision History)

- Finalized consultations, follow-ups, and plans can never be deleted, and can be edited independently whenever corrections or updates are needed (for example, editing a prescription without altering the consultation notes).
- **Clean, automatic history:**
  - Saving intermediate drafts does not clutter the revision history.
  - Once a `Consulta`, `Reconsulta`, or `Plan` is finalized, every subsequent edit automatically preserves the previous version along with who made the change and when.
  - Doctors can optionally add a brief **Reason for change (`Motivo del cambio`)** if they want to document why an edit was made, without ever being forced to fill it out.
- **Easy review:** Doctors can open a read-only **Change History (`Historial de cambios`)** showing a clear before-and-after comparison of the specific fields that changed, with an option to view the complete prior version.
- Patients never see revision history—they only see the latest version of their treatment plan.

---

## 6. Sharing Treatment Plans & Printing Prescriptions / Lab Orders

- **Private direct link:**
  - A unique, unguessable link is generated only after a consultation and plan are finalized (`Guardar y cerrar`). Drafts are strictly private to clinic doctors and cannot be viewed by patients.
  - If the doctor updates a finalized plan later, the patient's link immediately shows the updated version.
  - Links do not expire automatically, and the doctor has a **Regenerate link (`Regenerar enlace`)** option to immediately disable an old link if it was shared with the wrong person.
- **Sharing with patients:** From any finalized plan, the doctor can copy the link with one click or open **WhatsApp** with a pre-filled Spanish message ready to send (local 8-digit Guatemalan numbers are automatically formatted for WhatsApp).
- **Patient privacy on shared links:** To minimize personal data exposed on a shareable link, the patient view displays the clinic and doctor header, the patient's **full name**, **age at the time of the consultation**, consultation date, prescription, and exam orders—omitting DPI, phone number, and email. The clinic `Expediente` number can be included subtly on printed copies when needed.
- **Printing & saving as PDF:** Both the doctor and the patient can print or save a clean document formatted with the editable clinic and doctor header (clinic name, address, phone, doctor's name, specialty, and colegiado number):
  - **Full plan:** Prints both the prescription and exam orders together.
  - **Separate pharmacy & lab copies:** When a plan includes both medications and exams/imaging, separate options are available to print only the **Prescription (`Receta`)** for the pharmacy or only the **Exam Order (`Orden de exámenes`)** for the laboratory.
