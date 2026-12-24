import { beforeAll, describe, expect, it } from "vitest";
import {
  createSeededStaffAccount,
  type SeededStaffAccount,
} from "../helpers/db";

const runTag = `${Date.now()}-${Math.floor(Math.random() * 10000)}`;

function uniqueDpi(prefix: number): string {
  const tail = String(Date.now() % 1_000_000_000).padStart(9, "0");
  return `${String(prefix).padStart(4, "0")}${tail}`;
}

describe("Phase 4 patient lifecycle integration (DPI replacement, gender history clear, archiving)", () => {
  let doctor: SeededStaffAccount;
  let sysadmin: SeededStaffAccount;

  beforeAll(async () => {
    doctor = await createSeededStaffAccount({
      email: `p4-doc+${runTag}@saludinterna.test`,
      role: "doctor",
      status: "active",
      fullName: "Dr. Expedientes",
    });

    sysadmin = await createSeededStaffAccount({
      email: `p4-admin+${runTag}@saludinterna.test`,
      role: "sysadmin",
      status: "active",
      fullName: "Admin Sin Acceso",
    });
  });

  it("supports Sin DPI -> unique 13-digit DPI replacement, gender change clearing gynecological_history, and archive/reactivate", async () => {
    const existingDpi = uniqueDpi(4101);
    const replacementDpi = uniqueDpi(4102);

    // Patient 1 with a real DPI
    const { error: err1 } = await doctor.client.rpc(
      "create_patient_with_history",
      {
        p_patient: {
          given_name: "Elena",
          last_name: "Vargas",
          birth_date: "1985-02-14",
          dpi: existingDpi,
          gender: "Femenino",
        },
        p_history: {},
      }
    );
    expect(err1).toBeNull();

    // Patient 2 created with Sin DPI + gynecological history
    const { data: created2, error: err2 } = await doctor.client.rpc(
      "create_patient_with_history",
      {
        p_patient: {
          given_name: "Andrea",
          last_name: `Morales${runTag.slice(-4)}`,
          birth_date: "1992-07-20",
          dpi: null,
          gender: "Femenino",
        },
        p_history: {
          gynecological_history: "G1 P1 A0",
          allergies: "Ninguna conocida",
        },
      }
    );
    expect(err2).toBeNull();
    const p2 = (created2 as { patient: { id: string; record_number: string } })
      .patient;
    expect(p2.record_number).toMatch(/^SI-\d{6}$/);

    // Trying to assign Patient 1's DPI to Patient 2 fails with 23505
    const { error: collisionErr } = await doctor.client
      .from("patients")
      .update({ dpi: existingDpi, updated_by: doctor.id })
      .eq("id", p2.id);
    expect(collisionErr?.code).toBe("23505");

    // Replacing Sin DPI with unique 13-digit DPI + changing gender to Masculino succeeds & clears gynecological_history
    const { error: updateErr } = await doctor.client
      .from("patients")
      .update({
        dpi: replacementDpi,
        gender: "Masculino",
        updated_by: doctor.id,
      })
      .eq("id", p2.id);
    expect(updateErr).toBeNull();

    const { data: histAfter } = await doctor.client
      .from("past_medical_history")
      .select("gynecological_history, allergies")
      .eq("patient_id", p2.id)
      .single();
    expect(histAfter?.gynecological_history).toBeNull();
    expect(histAfter?.allergies).toBe("Ninguna conocida");

    // Archive patient -> moves out of active list into archived list
    const { error: archiveErr } = await doctor.client
      .from("patients")
      .update({ active: false, updated_by: doctor.id })
      .eq("id", p2.id);
    expect(archiveErr).toBeNull();

    const { data: activeMatches } = await doctor.client
      .from("patients")
      .select("id")
      .eq("id", p2.id)
      .eq("active", true);
    expect(activeMatches).toEqual([]);

    const { data: archivedMatches } = await doctor.client
      .from("patients")
      .select("id")
      .eq("id", p2.id)
      .eq("active", false);
    expect(archivedMatches).toHaveLength(1);

    // Reactivate patient -> returns to active list
    const { error: reactivateErr } = await doctor.client
      .from("patients")
      .update({ active: true, updated_by: doctor.id })
      .eq("id", p2.id);
    expect(reactivateErr).toBeNull();

    // Sysadmin still has zero visibility into patients
    const { data: adminPatients } = await sysadmin.client
      .from("patients")
      .select("id")
      .eq("id", p2.id);
    expect(adminPatients).toEqual([]);
  });
});
