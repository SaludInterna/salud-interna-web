import type { NextRequest } from "next/server";
import { requireActiveDoctorApi } from "@/lib/auth/guards";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createPatientWithHistorySchema } from "@/lib/validation/schemas";
import { apiError, apiOk, zodFieldErrors } from "@/lib/domain/api";
import { tokenizePatientSearchQuery } from "@/lib/domain/patients";

const DEFAULT_PAGE_SIZE = 20;
const MAX_PAGE_SIZE = 50;

export async function GET(request: NextRequest) {
  const guard = await requireActiveDoctorApi();
  if (!guard.ok) {
    return guard.response;
  }

  const searchParams = request.nextUrl.searchParams;
  const activeParam = searchParams.get("active");
  const isActive = activeParam === "false" ? false : true;

  const sortParam = searchParams.get("sort") ?? "updated_desc";
  const rawPage = Number(searchParams.get("page") ?? "1");
  const page = Number.isInteger(rawPage) && rawPage >= 1 ? rawPage : 1;

  const rawPageSize = Number(
    searchParams.get("pageSize") ?? String(DEFAULT_PAGE_SIZE)
  );
  const pageSize =
    Number.isInteger(rawPageSize) &&
    rawPageSize >= 1 &&
    rawPageSize <= MAX_PAGE_SIZE
      ? rawPageSize
      : DEFAULT_PAGE_SIZE;

  const tokens = tokenizePatientSearchQuery(searchParams.get("q"));
  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;

  const supabase = await createSupabaseServerClient();

  let query = supabase
    .from("patients")
    .select(
      "id, record_number, given_name, last_name, birth_date, dpi, gender, phone_number, email, active, created_at, updated_at",
      { count: "exact" }
    )
    .eq("active", isActive);

  // Each token must match at least one searchable field (supports multi-word names)
  for (const token of tokens) {
    const pattern = `%${token}%`;
    query = query.or(
      `given_name.ilike.${pattern},last_name.ilike.${pattern},dpi.ilike.${pattern},record_number.ilike.${pattern},phone_number.ilike.${pattern}`
    );
  }

  switch (sortParam) {
    case "name_asc":
      query = query
        .order("last_name", { ascending: true })
        .order("given_name", { ascending: true });
      break;
    case "name_desc":
      query = query
        .order("last_name", { ascending: false })
        .order("given_name", { ascending: false });
      break;
    case "age_asc":
      // Youngest first = most recent birth_date first
      query = query
        .order("birth_date", { ascending: false })
        .order("last_name", { ascending: true });
      break;
    case "age_desc":
      // Oldest first = earliest birth_date first
      query = query
        .order("birth_date", { ascending: true })
        .order("last_name", { ascending: true });
      break;
    case "dpi_asc":
      query = query
        .order("dpi", { ascending: true, nullsFirst: false })
        .order("record_number", { ascending: true });
      break;
    case "dpi_desc":
      query = query
        .order("dpi", { ascending: false, nullsFirst: false })
        .order("record_number", { ascending: false });
      break;
    case "phone_asc":
      query = query
        .order("phone_number", { ascending: true, nullsFirst: false })
        .order("last_name", { ascending: true });
      break;
    case "phone_desc":
      query = query
        .order("phone_number", { ascending: false, nullsFirst: false })
        .order("last_name", { ascending: true });
      break;
    case "updated_desc":
    default:
      query = query.order("updated_at", { ascending: false });
      break;
  }

  const { data, count, error } = await query.range(from, to);

  if (error) {
    return apiError(
      "DATABASE_ERROR",
      "No se pudo obtener el listado de pacientes.",
      500
    );
  }

  const total = count ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  return apiOk({
    items: data ?? [],
    total,
    page,
    pageSize,
    totalPages,
  });
}

export async function POST(request: NextRequest) {
  const guard = await requireActiveDoctorApi();
  if (!guard.ok) {
    return guard.response;
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return apiError(
      "INVALID_JSON",
      "El cuerpo de la solicitud no es válido.",
      400
    );
  }

  const parsed = createPatientWithHistorySchema.safeParse(body);
  if (!parsed.success) {
    return apiError(
      "VALIDATION_ERROR",
      "Revise los campos obligatorios y el formato ingresado.",
      400,
      zodFieldErrors(parsed.error)
    );
  }

  const { patient, history } = parsed.data;
  const supabase = await createSupabaseServerClient();

  const { data, error } = await supabase.rpc("create_patient_with_history", {
    p_patient: {
      given_name: patient.given_name,
      last_name: patient.last_name,
      birth_date: patient.birth_date,
      dpi: patient.dpi,
      gender: patient.gender,
      phone_number: patient.phone_number,
      email: patient.email,
      emergency_contact1_name: patient.emergency_contact1_name,
      emergency_contact1_phone: patient.emergency_contact1_phone,
      emergency_contact2_name: patient.emergency_contact2_name,
      emergency_contact2_phone: patient.emergency_contact2_phone,
    },
    p_history: history,
  });

  if (error || !data) {
    if (error?.code === "23505" && /dpi/i.test(error.message)) {
      return apiError(
        "DUPLICATE_DPI",
        "Ya existe un paciente registrado con este DPI.",
        409,
        { "patient.dpi": ["Ya existe un paciente registrado con este DPI."] }
      );
    }

    return apiError(
      "CREATE_PATIENT_FAILED",
      "No se pudo registrar al paciente. Verifique los datos e intente nuevamente.",
      500
    );
  }

  return apiOk(data, 201);
}
