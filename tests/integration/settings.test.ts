import { beforeAll, describe, expect, it } from "vitest";
import {
  createSeededStaffAccount,
  type SeededStaffAccount,
} from "../helpers/db";

const runTag = `${Date.now()}-${Math.floor(Math.random() * 10000)}`;

describe("Phase 3 settings persistence and RLS isolation", () => {
  let doctor1: SeededStaffAccount;
  let doctor2: SeededStaffAccount;
  let sysadmin: SeededStaffAccount;

  beforeAll(async () => {
    doctor1 = await createSeededStaffAccount({
      email: `settings-doc1+${runTag}@saludinterna.test`,
      role: "doctor",
      status: "active",
      fullName: "Dr. Inicial Uno",
      specialty: "Medicina Interna",
      colegiadoNumber: "10001",
    });

    doctor2 = await createSeededStaffAccount({
      email: `settings-doc2+${runTag}@saludinterna.test`,
      role: "doctor",
      status: "active",
      fullName: "Dra. Inicial Dos",
      specialty: "Medicina Interna",
      colegiadoNumber: "10002",
    });

    sysadmin = await createSeededStaffAccount({
      email: `settings-admin+${runTag}@saludinterna.test`,
      role: "sysadmin",
      status: "active",
      fullName: "Admin Settings",
    });
  });

  it("shares clinic_settings updates across doctors and blocks sysadmin access", async () => {
    const newAddress = `Edificio Medico ${runTag}`;
    const { data: updated, error: updateErr } = await doctor1.client
      .from("clinic_settings")
      .update({
        clinic_name: "Salud Interna",
        address: newAddress,
        phone_number: "2334-0000",
        updated_by: doctor1.id,
      })
      .eq("id", 1)
      .select("*")
      .single();

    expect(updateErr).toBeNull();
    expect(updated?.address).toBe(newAddress);
    expect(updated?.updated_by).toBe(doctor1.id);

    // Doctor 2 sees the shared clinic update immediately
    const { data: sharedView, error: readErr } = await doctor2.client
      .from("clinic_settings")
      .select("*")
      .eq("id", 1)
      .single();

    expect(readErr).toBeNull();
    expect(sharedView?.address).toBe(newAddress);

    // Sysadmin has zero access to clinic_settings
    const { data: adminRows } = await sysadmin.client
      .from("clinic_settings")
      .select("*");
    expect(adminRows).toEqual([]);
  });

  it("allows each doctor to edit only their own profile metadata", async () => {
    const { data: updatedSelf, error: selfErr } = await doctor1.client
      .from("staff_profiles")
      .update({
        full_name: "Dr. Adolfo Acevedo",
        specialty: "Medicina Interna",
        colegiado_number: "55443",
      })
      .eq("id", doctor1.id)
      .select("*")
      .single();

    expect(selfErr).toBeNull();
    expect(updatedSelf?.full_name).toBe("Dr. Adolfo Acevedo");
    expect(updatedSelf?.colegiado_number).toBe("55443");

    // Doctor 1 attempting to update Doctor 2's profile affects 0 rows under RLS
    const { data: crossRows } = await doctor1.client
      .from("staff_profiles")
      .update({ full_name: "No permitido" })
      .eq("id", doctor2.id)
      .select("*");
    expect(crossRows).toEqual([]);
  });
});
