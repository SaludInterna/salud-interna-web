# Data Model - Salud Interna web app

This is the proposed data model for the web app. Supabase (PostgreSQL) will be used as the database.

This is the information required by the doctor. We might add additional fields so the tables can be properly linked together. 

The fields for each table appear as:   
- field_name (Data Type, required, unique) (Spanish Label)

## Tables

### Patient (Paciente)
The doctor creates an entry for each patient. This includes their contact information and medical history. Patients won't have (at this time) a user in the web app, instead they will be given a direct link to their plan after their consultation.

**Table details**
- One entry per patient.
- Doctor can create and modify.
- Patients cannot be deleted.

**Fields**
- id (UUID, primary key) (ID)
- given_name (String, required) (Nombres)
- last_name (String, required) (Apellidos)
- birth_date (Date, required) (Fecha de nacimiento)
- dpi (String, required, unique) (DPI)
- gender (Enum(Femenino, Masculino), required) (Género)
- phone_number (String, required) (Teléfono)
- email (String, required) (Correo electrónico)
- emergency_contact1_name (String, required) (Nombre de contacto de emergencia 1)
- emergency_contact1_phone (String, required) (Teléfono de contacto de emergencia 1)
- emergency_contact2_name (String, optional) (Nombre de contacto de emergencia 2)
- emergency_contact2_phone (String, optional) (Teléfono de contacto de emergencia 2)
- active (Boolean, required) (Activo)
- created_at (Timestamp, auto-generated) (Fecha de creación)
- last_update (Timestamp, auto-generated) (Última actualización)

**Additional information**
- id (UUID, unique) (ID)
    - Cannot be changed. Will be used to link each patient will their consultations and plans.
    - Must be random and unique.
    - Usually won't be visible to the doctor in the UI.
- dpi (String, required) (DPI)
    - Must be unique among all patients.
    - Give the doctor a check box to skip the DPI in case the patient does not have one. Valid reasons to not have a DPI include being a minor, a foreigner or not having it available at the moment.
    - If the doctor skips the DPI, the app should generate a random unique identifier for the patient.
    - If the doctor does not skip the DPI, the app should validate that it is a valid DPI (13 digits).
    - Since the doctor will be allowed to modify the user information, when they change the DPI the app should check that it is unique.
- active (Boolean, required) (Activo)
    - When the doctor creates a patient, it is set by default as active. This doesn't appear in the UI when a patient is being created.
    - Can be set to false to archive a patient. 
    - Archived patients won't appear on most parts of the app, such as searches. They will only appear in a list of archived patients.

### Past Medical History (Antecedentes)
When entering a new patient, the doctor also enters their past medical history. This will be stored in a separate table and linked to the patient. 

The doctor asked most of these fields to be required, I'm marking them as required here in this document. However, the doctor is allowed to leave the field blank at the time of creating the patient's entry, so these fields will actually be nullable in the database. We'll handle this in the UI.

**Table details**
- One entry per patient.
- Doctor can create and modify.
- Past medical histories cannot be deleted.

**Fields**
- id (UUID, primary key) (ID)
- patient_id (UUID, foreign key to patients table) (ID del paciente)
- family_history (String, required) (Antecedentes familiares)
- medical_history (String, required) (Antecedentes médicos)
- surgical_history (String, required) (Antecedentes quirúrgicos)
- traumatic_history (String, required) (Antecedentes traumáticos)
- gynecological_history (String, required) (Antecedentes ginecológicos)
- allergies (String, required) (Alergias)
- tobacco_use (String, required) (Consumo de tabaco)
- alcohol_use (String, required) (Consumo de alcohol)
- substance_use (String, required) (Consumo de sustancias)
- created_at (Timestamp, auto-generated) (Fecha de creación)
- last_update (Timestamp, auto-generated) (Última actualización)

**Additional information**
- gynecological_history (String, required) (Antecedentes ginecológicos)
    - If the selected gender in the patient table is male, this field will never be visible in the UI.
    - Since this field is required, if the patient is male some default value will be stored.

### Initial consultation (Consulta)
The first time the patient arrives with a medical issue, a `Consulta` is created. If the same patient returns at a later time with a different medical issue, a new `Consulta` is created. 

As in past medical history, the doctor asked for several fields to be required. These fields will be nullable in the database, and everything will be handled in the UI.

**Table details**
- Each patient can have many initial consultations.
- Doctor can create and modify. Keep track of the modifications done.
- Initial consultations cannot be deleted.

**Fields**
- id (UUID, primary key) (ID)
- patient_id (UUID, foreign key to patients table) (ID del paciente)
- arterial_pressure (String, required) (Presión arterial (PA))
- cardiac_frequency (Integer, required) (Frecuencia cardíaca (FC))
- respiratory_frequency (Integer, required) (Frecuencia respiratoria (FR))
- oxygen_saturation (Integer, required) (Saturación de oxígeno (SatO2))
- temperature (Float, optional) (Temperatura (°C))
- weight (Float, optional) (Peso (kg))
- height (Float, optional) (Altura (cm))
- attitude (String, required) (Actitud)
- head_and_neck (String, required) (Cabeza y cuello)
- thorax (String, required) (Tórax)
- abdomen (String, required) (Abdomen)
- genitourinary (String, required) (Genitourinario)
- extremities (String, required) (Extremidades)
- neurological (String, required) (Neurológico)
- rectal (String, required) (Rectal)
- chief_complaint (String, required) (Motivo de consulta)
- clinical_impression (String, required) (Impresión clínica)
- diagnosis (String, optional) (Diagnóstico)
- consultation_date (Timestamp, auto-generated) (Fecha de la consulta)
- last_update (Timestamp, auto-generated) (Última actualización)

**Additional information**
- In the UI, arterial_pressure, cardiac_frequency, respiratory_frequency, oxygen_saturation will be grouped together as vital signs (Signos vitales). They should appear as small text boxes.
- In the UI, the optional fields temperature, weight and height can be shown or hidden by the doctor, they are hidden by default.
- In the UI, attitude, head_and_neck, thorax, abdomen, genitourinary, extremities, neurological, rectal will be grouped together as physical exam (Examen físico). They should appear as small text boxes for one or two paragraphs each.
- Some additional notes directly from the doctor, might or might not be useful in the database or UI design.
    - clinical_impression (String, required) (Impresión clínica)
        - Used to number, in order, the possible suspected diagnoses.
        - Will appear as a text box where the doctor will write as bullet points.
    - diagnosis (String, optional) (Diagnóstico)
        - Will be used when there is a confirmed diagnosis.
        - Serves a similar purpose as clinical_impression.
        - Will appear as a small text box.

### Follow-up consultation (Reconsulta)
After a `Consulta`, the patient might need a follow-up consultation, those are the `Reconsulta` entries. When a patient returns, the doctor will have options in the UI to create a new `Consulta` or `Reconsulta`. The `Reconsulta` option will only be available if there is a `Consulta` entry for the current patient.

As in past medical history, the doctor asked for several fields to be required. These fields will be nullable in the database, and everything will be handled in the UI.

**Table details**
- Each patient can have many follow-up consultations.
- Doctor can create and modify. Keep track of the modifications done.
- Follow-up consultations cannot be deleted.

**Fields**
- id (UUID, primary key) (ID)
- patient_id (UUID, foreign key to patients table) (ID del paciente)
- consultation_id (UUID, foreign key to consultations table) (ID de la consulta)
- arterial_pressure (String, required) (Presión arterial (PA))
- cardiac_frequency (Integer, required) (Frecuencia cardíaca (FC))
- respiratory_frequency (Integer, required) (Frecuencia respiratoria (FR))
- oxygen_saturation (Integer, required) (Saturación de oxígeno (SatO2))
- temperature (Float, optional) (Temperatura (°C))
- weight (Float, optional) (Peso (kg))
- height (Float, optional) (Altura (cm))
- clinical_impression (String, required) (Impresión clínica)
- diagnosis (String, optional) (Diagnóstico)
- subjective_data (String, required) (Datos subjetivos)
- objective_data (String, required) (Datos objetivos)
- consultation_date (Timestamp, auto-generated) (Fecha de la consulta)
- last_update (Timestamp, auto-generated) (Última actualización)

**Additional details**
- Doctor asked mainly for a big space (about 4 to 5 paragraphs in size) for the subjective and objective data.

### Plan (Plan)
After each `Consulta` or `Reconsulta` the doctor will create a treatment plan. This plan includes the prescription and the required exams.

As in past medical history, the doctor asked for several fields to be required. These fields will be nullable in the database, and everything will be handled in the UI.

**Table details**
- Each patient will have exactly one plan for each `Consulta` or `Reconsulta` they have.
- Doctor can create and modify. Keep track of the modifications done.
- Plans cannot be deleted.
- The doctor MUST create a plan after each `Consulta` or `Reconsulta`.

**Fields**
- id (UUID, primary key) (ID)
- patient_id (UUID, foreign key to patients table) (ID del paciente)
- consultation_id (UUID, foreign key to consultations table) (ID de la consulta) // will be null if it is a Reconsulta
- follow_up_consultation_id (UUID, foreign key to consultations table) (ID de la reconsulta) // will be null if it is a Consulta
- therapeutic_prescription (String, required) (Terapéutico / Receta)
- exams_medical_imaging (String, required) (Exámenes e imágenes requeridas)
- plan_date (Timestamp, auto-generated) (Fecha del plan)
- last_update (Timestamp, auto-generated) (Última actualización)

**Additional information**
- Both the therapeutic_prescription and exams_medical_imaging fields will be large text boxes.