import { beforeAll, describe, expect, it } from "vitest";
import {
  createSeededStaffAccount,
  createTestAdminClient,
  createTestAnonClient,
  type SeededStaffAccount,
} from "../helpers/db";

const runTag = `${Date.now()}-${Math.floor(Math.random() * 10000)}`;

function uniqueDpi(seed: number): string {
  // Always 13 numeric digits, unique across test runs
  const tail = String(Date.now() % 1_000_000_000).padStart(9, "0");
  return `${String(seed).padStart(4, "0")}${tail}`;
}

describe("Supabase PostgreSQL schema, triggers, RPCs, and RLS", () => {
  let doctor: SeededStaffAccount;
  let doctor2: SeededStaffAccount;
  let sysadmin: SeededStaffAccount;
  let pendingUser: SeededStaffAccount;
  let deactivatedUser: SeededStaffAccount;

  beforeAll(async () => {
    doctor = await createSeededStaffAccount({
      email: `doctor1+${runTag}@saludinterna.test`,
      role: "doctor",
      status: "active",
      fullName: "Dr. Adolfo Acevedo",
      specialty: "Medicina Interna",
      colegiadoNumber: "COL-12345",
    });

    doctor2 = await createSeededStaffAccount({
      email: `doctor2+${runTag}@saludinterna.test`,
      role: "doctor",
      status: "active",
      fullName: "Dra. Sofia Morales",
      specialty: "Medicina Interna",
      colegiadoNumber: "COL-67890",
    });

    sysadmin = await createSeededStaffAccount({
      email: `sysadmin+${runTag}@saludinterna.test`,
      role: "sysadmin",
      status: "active",
      fullName: "Admin Sistemas",
    });

    pendingUser = await createSeededStaffAccount({
      email: `pending+${runTag}@saludinterna.test`,
      role: null,
      status: "pending",
      fullName: "Usuario Pendiente",
    });

    deactivatedUser = await createSeededStaffAccount({
      email: `deactivated+${runTag}@saludinterna.test`,
      role: "doctor",
      status: "deactivated",
      fullName: "Doctor Inactivo",
    });
  });

  describe("staff_profiles provisioning, invariants, and privilege protection", () => {
    it("auto-provisions pending staff_profiles on auth.users insert and enforces active-requires-role", async () => {
      const { data: ownProfile, error } = await pendingUser.client
        .from("staff_profiles")
        .select("*")
        .eq("id", pendingUser.id)
        .single();

      expect(error).toBeNull();
      expect(ownProfile?.status).toBe("pending");
      expect(ownProfile?.role).toBeNull();

      // Active status with NULL role must fail CHECK constraint
      const admin = createTestAdminClient();
      const { error: checkErr } = await admin
        .from("staff_profiles")
        .update({ status: "active", role: null })
        .eq("id", pendingUser.id);
      expect(checkErr).not.toBeNull();
    });

    it("allows a doctor to update own display metadata but blocks self-escalation of role or status", async () => {
      const { error: okErr } = await doctor.client
        .from("staff_profiles")
        .update({ specialty: "Medicina Interna y Cardiologia" })
        .eq("id", doctor.id);
      expect(okErr).toBeNull();

      const { error: escalateErr } = await doctor.client
        .from("staff_profiles")
        .update({ role: "sysadmin" })
        .eq("id", doctor.id);
      expect(escalateErr).not.toBeNull();

      const { error: statusErr } = await doctor.client
        .from("staff_profiles")
        .update({ status: "deactivated" })
        .eq("id", doctor.id);
      expect(statusErr).not.toBeNull();
    });
  });

  describe("clinic_settings singleton rules", () => {
    it("provides seeded row id=1, lets doctors update it, and blocks deletion", async () => {
      const { data: settings, error: readErr } = await doctor.client
        .from("clinic_settings")
        .select("*")
        .eq("id", 1)
        .single();
      expect(readErr).toBeNull();
      expect(settings?.clinic_name).toBeTruthy();

      const { error: updateErr } = await doctor.client
        .from("clinic_settings")
        .update({
          clinic_name: "Salud Interna",
          address: "6a Avenida 10-20 Zona 10",
          phone_number: "23345678",
          updated_by: doctor.id,
        })
        .eq("id", 1);
      expect(updateErr).toBeNull();

      const admin = createTestAdminClient();
      const { error: deleteErr } = await admin
        .from("clinic_settings")
        .delete()
        .eq("id", 1);
      expect(deleteErr).not.toBeNull();
    });
  });

  describe("patients & past_medical_history atomic creation, DPI, gender, and immutability", () => {
    it("creates patient + history atomically, assigns sequential record_number, and enforces DPI rules", async () => {
      const dpi1 = uniqueDpi(1001);

      const { data: createdFemale, error: err1 } = await doctor.client.rpc(
        "create_patient_with_history",
        {
          p_patient: {
            given_name: "Maria Fernanda",
            last_name: "Lopez",
            birth_date: "1988-03-15",
            dpi: dpi1,
            gender: "Femenino",
            phone_number: "55551234",
            email: "mfernanda@example.com",
          },
          p_history: {
            family_history: "DM2 (madre)",
            gynecological_history: "G2 P2 A0",
            allergies: "Penicilina",
          },
        }
      );

      expect(err1).toBeNull();
      const femalePayload = createdFemale as {
        patient: { id: string; record_number: string; dpi: string };
        past_medical_history: { gynecological_history: string | null };
      };
      expect(femalePayload.patient.record_number).toMatch(/^SI-\d{6}$/);
      expect(femalePayload.patient.dpi).toBe(dpi1);
      expect(femalePayload.past_medical_history.gynecological_history).toBe(
        "G2 P2 A0"
      );

      // Duplicate non-null DPI must fail unique partial index
      const { error: dupDpiErr } = await doctor.client.rpc(
        "create_patient_with_history",
        {
          p_patient: {
            given_name: "Duplicada",
            last_name: "Prueba",
            birth_date: "1990-01-01",
            dpi: dpi1,
            gender: "Femenino",
          },
          p_history: {},
        }
      );
      expect(dupDpiErr).not.toBeNull();

      // Invalid DPI length (not 13 digits) must fail CHECK constraint
      const { error: badDpiErr } = await doctor.client.rpc(
        "create_patient_with_history",
        {
          p_patient: {
            given_name: "Mal",
            last_name: "DPI",
            birth_date: "1990-01-01",
            dpi: "12345",
            gender: "Masculino",
          },
          p_history: {},
        }
      );
      expect(badDpiErr).not.toBeNull();

      // Multiple patients with Sin DPI (dpi = NULL) must succeed
      const { data: noDpi1, error: noDpiErr1 } = await doctor.client.rpc(
        "create_patient_with_history",
        {
          p_patient: {
            given_name: "Carlos",
            last_name: "Mendez",
            birth_date: "2015-06-10",
            dpi: null,
            gender: "Masculino",
          },
          p_history: {
            gynecological_history: "Should be forced to NULL for Masculino",
          },
        }
      );
      expect(noDpiErr1).toBeNull();
      const malePayload = noDpi1 as {
        patient: { id: string; dpi: string | null };
        past_medical_history: { gynecological_history: string | null };
      };
      expect(malePayload.patient.dpi).toBeNull();
      expect(malePayload.past_medical_history.gynecological_history).toBeNull();

      const { error: noDpiErr2 } = await doctor.client.rpc(
        "create_patient_with_history",
        {
          p_patient: {
            given_name: "Ana",
            last_name: "Extranjera",
            birth_date: "1992-08-20",
            dpi: null,
            gender: "Femenino",
          },
          p_history: {},
        }
      );
      expect(noDpiErr2).toBeNull();

      // Changing patient gender from Femenino -> Masculino must clear gynecological_history
      const { error: genderUpdateErr } = await doctor.client
        .from("patients")
        .update({ gender: "Masculino", updated_by: doctor.id })
        .eq("id", femalePayload.patient.id);
      expect(genderUpdateErr).toBeNull();

      const { data: clearedHistory } = await doctor.client
        .from("past_medical_history")
        .select("gynecological_history")
        .eq("patient_id", femalePayload.patient.id)
        .single();
      expect(clearedHistory?.gynecological_history).toBeNull();

      // Permanent deletion of patients & past_medical_history is blocked even for admin
      const admin = createTestAdminClient();
      const { error: delPatientErr } = await admin
        .from("patients")
        .delete()
        .eq("id", femalePayload.patient.id);
      expect(delPatientErr).not.toBeNull();

      const { error: delHistoryErr } = await admin
        .from("past_medical_history")
        .delete()
        .eq("patient_id", femalePayload.patient.id);
      expect(delHistoryErr).not.toBeNull();
    });
  });

  describe("consultations, follow-ups, plans, medical bounds, revisions, and public share token", () => {
    let patientAId: string;
    let patientBId: string;
    let finalizedConsultationId: string;
    let finalizedPlanId: string;
    let initialShareToken: string;

    beforeAll(async () => {
      const resA = await doctor.client.rpc("create_patient_with_history", {
        p_patient: {
          given_name: "Jorge",
          last_name: "Castillo",
          birth_date: "1980-05-10",
          dpi: uniqueDpi(2001),
          gender: "Masculino",
          phone_number: "55550101",
          email: "jcastillo@example.com",
        },
        p_history: { medical_history: "HTA" },
      });
      patientAId = (resA.data as { patient: { id: string } }).patient.id;

      const resB = await doctor.client.rpc("create_patient_with_history", {
        p_patient: {
          given_name: "Lucia",
          last_name: "Ramirez",
          birth_date: "1995-11-22",
          dpi: uniqueDpi(2002),
          gender: "Femenino",
        },
        p_history: {},
      });
      patientBId = (resB.data as { patient: { id: string } }).patient.id;
    });

    it("enforces extreme medical bounds and BP pairing while allowing extreme valid cases", async () => {
      // SatO2 > 100 rejected
      const { error: satErr } = await doctor.client.rpc(
        "save_consultation_with_plan",
        {
          p_patient_id: patientAId,
          p_consultation: { oxygen_saturation: 105 },
          p_plan: {},
          p_status: "draft",
        }
      );
      expect(satErr).not.toBeNull();

      // Half-filled BP rejected
      const { error: halfBpErr } = await doctor.client.rpc(
        "save_consultation_with_plan",
        {
          p_patient_id: patientAId,
          p_consultation: { systolic_bp: 120, diastolic_bp: null },
          p_plan: {},
          p_status: "draft",
        }
      );
      expect(halfBpErr).not.toBeNull();

      // systolic <= diastolic rejected
      const { error: invertedBpErr } = await doctor.client.rpc(
        "save_consultation_with_plan",
        {
          p_patient_id: patientAId,
          p_consultation: { systolic_bp: 80, diastolic_bp: 120 },
          p_plan: {},
          p_status: "draft",
        }
      );
      expect(invertedBpErr).not.toBeNull();

      // Extreme valid case accepted (e.g., severe hypothermia / crisis)
      const { data: extremeDraft, error: extremeErr } =
        await doctor.client.rpc("save_consultation_with_plan", {
          p_patient_id: patientAId,
          p_consultation: {
            systolic_bp: 310,
            diastolic_bp: 190,
            cardiac_frequency: 240,
            respiratory_frequency: 60,
            oxygen_saturation: 72,
            temperature: 13.7,
            weight: 0.35,
            height: 25.5,
          },
          p_plan: { therapeutic_prescription: "Manejo urgente" },
          p_status: "draft",
        });
      expect(extremeErr).toBeNull();

      // Draft can be discarded cleanly, cascading to its paired draft plan
      const draftId = (
        extremeDraft as { consultation: { id: string }; plan: { id: string } }
      ).consultation.id;
      const draftPlanId = (
        extremeDraft as { consultation: { id: string }; plan: { id: string } }
      ).plan.id;

      const { error: deleteDraftErr } = await doctor.client
        .from("consultations")
        .delete()
        .eq("id", draftId);
      expect(deleteDraftErr).toBeNull();

      const { data: orphanPlan } = await doctor.client
        .from("plans")
        .select("id")
        .eq("id", draftPlanId)
        .maybeSingle();
      expect(orphanPlan).toBeNull();
    });

    it("handles draft -> finalize -> edit revision history -> token regeneration -> public lookup", async () => {
      // 1. Create draft consultation + plan
      const { data: draftData, error: draftErr } = await doctor.client.rpc(
        "save_consultation_with_plan",
        {
          p_patient_id: patientAId,
          p_consultation: {
            consultation_date: "2026-11-26T16:00:00Z",
            systolic_bp: 130,
            diastolic_bp: 85,
            chief_complaint: "Cefalea persistente",
            clinical_impression: "1. Hipertension arterial",
          },
          p_plan: {
            therapeutic_prescription: "Losartan 50 mg VO cada 12 horas",
            exams_medical_imaging: "Perfil lipidico, creatinina",
          },
          p_status: "draft",
        }
      );
      expect(draftErr).toBeNull();
      const draftPayload = draftData as {
        consultation: { id: string; status: string };
        plan: { id: string; share_token: string | null };
      };
      expect(draftPayload.consultation.status).toBe("draft");
      expect(draftPayload.plan.share_token).toBeNull();

      // 2. Finalize the draft atomically
      const { data: finalizedData, error: finalizeErr } =
        await doctor.client.rpc("save_consultation_with_plan", {
          p_patient_id: patientAId,
          p_consultation_id: draftPayload.consultation.id,
          p_consultation: {
            consultation_date: "2026-11-26T16:00:00Z",
            systolic_bp: 128,
            diastolic_bp: 80,
            chief_complaint: "Cefalea persistente",
            clinical_impression: "1. Hipertension arterial esencial",
            diagnosis: "Hipertension arterial esencial",
          },
          p_plan: {
            therapeutic_prescription: "Losartan 50 mg VO cada 12 horas",
            exams_medical_imaging: "Perfil lipidico, creatinina",
          },
          p_status: "finalized",
        });
      expect(finalizeErr).toBeNull();

      const finPayload = finalizedData as {
        consultation: { id: string; status: string; finalized_at: string };
        plan: { id: string; status: string; share_token: string };
      };
      finalizedConsultationId = finPayload.consultation.id;
      finalizedPlanId = finPayload.plan.id;
      initialShareToken = finPayload.plan.share_token;

      expect(finPayload.consultation.status).toBe("finalized");
      expect(finPayload.consultation.finalized_at).toBeTruthy();
      expect(initialShareToken).toMatch(/^[A-Za-z0-9_-]{43}$/);

      // Draft -> finalized must NOT create any revision history entry
      const { data: initialRevs } = await doctor.client
        .from("record_revisions")
        .select("*")
        .in("entity_id", [finalizedConsultationId, finalizedPlanId]);
      expect(initialRevs).toEqual([]);

      // 3. Finalized records cannot revert to draft or be deleted
      const { error: unfinalizeErr } = await doctor.client
        .from("consultations")
        .update({ status: "draft", updated_by: doctor.id })
        .eq("id", finalizedConsultationId);
      expect(unfinalizeErr).not.toBeNull();

      const admin = createTestAdminClient();
      const { error: deleteFinalErr } = await admin
        .from("consultations")
        .delete()
        .eq("id", finalizedConsultationId);
      expect(deleteFinalErr).not.toBeNull();

      const { error: deleteFinalPlanErr } = await admin
        .from("plans")
        .delete()
        .eq("id", finalizedPlanId);
      expect(deleteFinalPlanErr).not.toBeNull();

      // 4. Edit finalized plan via update_finalized_clinical_record (doctor2 edits doctor1's plan)
      const { error: editPlanErr } = await doctor2.client.rpc(
        "update_finalized_clinical_record",
        {
          p_entity_type: "plan",
          p_entity_id: finalizedPlanId,
          p_payload: {
            therapeutic_prescription:
              "Losartan 50 mg VO cada 12 horas\nAmlodipino 5 mg VO cada 24 horas",
          },
          p_edit_reason: "Ajuste de dosis por presion elevada",
        }
      );
      expect(editPlanErr).toBeNull();

      const { data: planRevs } = await doctor.client
        .from("record_revisions")
        .select("*")
        .eq("entity_type", "plan")
        .eq("entity_id", finalizedPlanId);
      expect(planRevs).toHaveLength(1);
      expect(planRevs?.[0].version_number).toBe(1);
      expect(planRevs?.[0].changed_fields).toEqual([
        "therapeutic_prescription",
      ]);
      expect(planRevs?.[0].edit_reason).toBe(
        "Ajuste de dosis por presion elevada"
      );
      expect(planRevs?.[0].edited_by).toBe(doctor2.id);
      expect(
        (
          planRevs?.[0].previous_snapshot as {
            therapeutic_prescription: string;
          }
        ).therapeutic_prescription
      ).toBe("Losartan 50 mg VO cada 12 horas");

      // record_revisions is strictly append-only (no UPDATE or DELETE even for admin)
      const { error: revUpdateErr } = await admin
        .from("record_revisions")
        .update({ edit_reason: "Tampered" })
        .eq("id", planRevs![0].id);
      expect(revUpdateErr).not.toBeNull();

      const { error: revDeleteErr } = await admin
        .from("record_revisions")
        .delete()
        .eq("id", planRevs![0].id);
      expect(revDeleteErr).not.toBeNull();

      // 5. Public plan lookup via anon client sees latest edit and omits sensitive PII
      const anon = createTestAnonClient();
      const { data: publicPlanRows, error: publicErr } = await anon.rpc(
        "get_public_plan_by_token",
        { p_token: initialShareToken }
      );
      expect(publicErr).toBeNull();
      expect(publicPlanRows).toHaveLength(1);
      const publicPlan = publicPlanRows![0];
      expect(publicPlan.clinic_name).toBe("Salud Interna");
      expect(publicPlan.doctor_full_name).toBe("Dr. Adolfo Acevedo");
      expect(publicPlan.patient_given_name).toBe("Jorge");
      expect(publicPlan.patient_last_name).toBe("Castillo");
      expect(publicPlan.patient_age_years).toBe(46); // Born 1980-05-10, visit 2026-11-26
      expect(publicPlan.therapeutic_prescription).toContain("Amlodipino");
      // Ensure sensitive fields are not part of the public DTO
      expect("dpi" in publicPlan).toBe(false);
      expect("phone_number" in publicPlan).toBe(false);
      expect("email" in publicPlan).toBe(false);
      expect("birth_date" in publicPlan).toBe(false);

      // 6. Regenerate share token invalidates old token and does NOT log a clinical revision
      const { data: regenRows, error: regenErr } = await doctor.client.rpc(
        "regenerate_plan_share_token",
        { p_plan_id: finalizedPlanId }
      );
      expect(regenErr).toBeNull();
      const newToken = regenRows![0].share_token;
      expect(newToken).not.toBe(initialShareToken);
      expect(newToken).toMatch(/^[A-Za-z0-9_-]{43}$/);

      // Revision count remains 1 (share token rotation excluded)
      const { data: revsAfterRegen } = await doctor.client
        .from("record_revisions")
        .select("id")
        .eq("entity_type", "plan")
        .eq("entity_id", finalizedPlanId);
      expect(revsAfterRegen).toHaveLength(1);

      // Old token returns 0 rows; new token returns 1 row
      const { data: oldTokenRes } = await anon.rpc("get_public_plan_by_token", {
        p_token: initialShareToken,
      });
      expect(oldTokenRes).toEqual([]);

      const { data: newTokenRes } = await anon.rpc("get_public_plan_by_token", {
        p_token: newToken,
      });
      expect(newTokenRes).toHaveLength(1);
    });

    it("enforces follow-up patient consistency and supports atomic follow-up + plan creation", async () => {
      // Cross-patient follow-up link must be rejected by validate_clinical_relationships()
      const { error: mismatchErr } = await doctor.client.rpc(
        "save_follow_up_with_plan",
        {
          p_patient_id: patientBId,
          p_consultation_id: finalizedConsultationId,
          p_follow_up: { subjective_data: "No deberia guardarse" },
          p_plan: {},
          p_status: "finalized",
        }
      );
      expect(mismatchErr).not.toBeNull();

      // Same-patient follow-up + plan succeeds atomically
      const { data: fuData, error: fuErr } = await doctor.client.rpc(
        "save_follow_up_with_plan",
        {
          p_patient_id: patientAId,
          p_consultation_id: finalizedConsultationId,
          p_follow_up: {
            systolic_bp: 122,
            diastolic_bp: 78,
            subjective_data: "Paciente refiere mejoria de cefalea",
            objective_data: "Ruidos cardiacos ritmicos, sin edema",
            clinical_impression: "HTA controlada",
          },
          p_plan: {
            therapeutic_prescription: "Continuar Losartan 50 mg VO c/12h",
          },
          p_status: "finalized",
        }
      );
      expect(fuErr).toBeNull();
      const fuPayload = fuData as {
        follow_up_consultation: { id: string; status: string };
        plan: { id: string; share_token: string };
      };
      expect(fuPayload.follow_up_consultation.status).toBe("finalized");
      expect(fuPayload.plan.share_token).toMatch(/^[A-Za-z0-9_-]{43}$/);
    });
  });

  describe("strict RLS privacy isolation (sysadmin, pending, deactivated, anon)", () => {
    const clinicalTables = [
      "clinic_settings",
      "patients",
      "past_medical_history",
      "consultations",
      "follow_up_consultations",
      "plans",
      "record_revisions",
    ] as const;

    it("grants sysadmin access to staff_profiles ONLY and zero access to all clinical tables", async () => {
      const { data: staffRows, error: staffErr } = await sysadmin.client
        .from("staff_profiles")
        .select("id, email, role, status");
      expect(staffErr).toBeNull();
      expect((staffRows?.length ?? 0) >= 4).toBe(true);

      for (const table of clinicalTables) {
        const { data } = await sysadmin.client.from(table).select("*");
        expect(data, `sysadmin should read 0 rows from ${table}`).toEqual([]);
      }

      // Sysadmin calling clinical RPCs must fail under SECURITY INVOKER RLS
      const { error: rpcErr } = await sysadmin.client.rpc(
        "create_patient_with_history",
        {
          p_patient: {
            given_name: "Blocked",
            last_name: "ByRLS",
            birth_date: "1990-01-01",
            gender: "Masculino",
          },
          p_history: {},
        }
      );
      expect(rpcErr).not.toBeNull();
    });

    it("denies pending and deactivated users access to all clinical tables", async () => {
      for (const user of [pendingUser, deactivatedUser]) {
        for (const table of clinicalTables) {
          const { data } = await user.client.from(table).select("*");
          expect(data, `${user.email} should read 0 rows from ${table}`).toEqual(
            []
          );
        }
      }
    });

    it("denies anon role direct table access across all 8 tables", async () => {
      const anon = createTestAnonClient();
      const allTables = ["staff_profiles", ...clinicalTables] as const;

      for (const table of allTables) {
        const { data, error } = await anon.from(table).select("*");
        expect(error, `anon should be denied access on ${table}`).not.toBeNull();
        expect(data, `anon should receive no rows from ${table}`).toBeNull();
      }
    });
  });
});
