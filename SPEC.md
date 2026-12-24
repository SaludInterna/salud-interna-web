# Salud Interna web app
Web app for health clinic management.

## 1. Project overview
Web app for health clinic management. The app lets the doctors easily gather and document their patients' information.

## 2. Target user
This is a custom software that will be used by a single health clinic in Guatemala. Currently, only one doctor works at the clinic. The app should be able to support the doctor's workflow, and be scalable enough to support additional doctors in the future.

Some roles are defined in other documents, but the most relevant ones are:
- Doctor: Has full access over medical records. Can create records for new patients and modify them. Can create create consultations for each patient to track their condition and medication.
- Nurse: Has read access over medical records. Can read most of the patients' information, and only edit specific data.
- Patient: Has read access over their own medical records. Can read only the prescriptions the doctor generated for them.
- Sysadmin: Has access to the system as a whole, for development and troubleshooting, but has no access to medical records due to privacy reasons. Can assign roles (doctor/nurse) to other users.

## 3. Key functionalities

For additional information about the gathered information, check `DATA_MODEL.md`

### User log-in and authentication
Authentication and identity management are handled by Supabase Auth, supporting email/password credentials and Google OAuth under a single user account.

If a user with an existing verified email/password account signs in with Google using the same email, Supabase Auth links the Google identity to the existing account rather than creating a duplicate.

### Patient creation (Paciente)
The first time a patient visits the clinic, the doctor creates their entry. It contains the basic patient info, their contact information, past medical history.

- One entry per patient.
- The doctor can create and modify.
- Patient entries cannot be deleted

### Initial consultation creation (Consulta)
The first time a patient visits the clinic for some issue, the doctor creates their entry. If the patient visits again at a later time for a different issue, a new entry is created. The doctor registers the user vital signs and medical examination.

- One entry per patient per new health issue.
- The doctor can create and modify. Keep track of the modifications done.
- Consultation entries cannot be deleted.

### Follow-up consultation creation (Reconsulta)
Most medical issues require follow-up. The doctor can create follow-up consultation entries, those are connected to the patient and the initial consultation. 

- Multiples entries are allowed per patient per medical issue.
- Each follow-up consultation is linked to some previous initial consultation.
- The doctor can create and modify. Keep track of the modifications done.
- Consultation entries cannot be deleted.

### Plan creation (Plan)
For each initial consultation and follow-up consultation the doctor creates a plan.

- One for each initial consultation or follow-up consultation.
- It is mandatory to create one after each consultation.
- The doctor can create and modify. Keep track of the modifications done.
- Plan entries cannot be deleted.

### View plan
Patients can view the plan created by their doctor for each consultation, in read-only mode.

- Patients can access plans from their initial consultations and follow-up consultations.
- Access is strictly read-only; patients cannot create, modify, or delete any plan entries.
- Patients can view included items such as required lab exams, medical imaging orders, and prescriptions.
- Patients only see the latest version of the plan. Revision history is not visible to patients.
- Patients can view their plan using a direct link, they don't need to create users or log-in into the web app.
- Links must be unique and randomized so they cannot be guessed.