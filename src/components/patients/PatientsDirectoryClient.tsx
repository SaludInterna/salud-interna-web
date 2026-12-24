"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Plus,
  Search,
  Users,
  X,
} from "lucide-react";
import { calculateAge, formatAgeSpanish } from "@/lib/domain/age";
import {
  EmptyState,
  ErrorState,
  LoadingState,
} from "@/components/ui/FeedbackStates";
import type { PatientSummaryItem } from "./types";

interface PatientsDirectoryClientProps {
  initialItems: PatientSummaryItem[];
  initialTotal: number;
  initialPageSize: number;
}

type SortOption =
  | "updated_desc"
  | "name_asc"
  | "name_desc"
  | "age_asc"
  | "age_desc"
  | "dpi_asc"
  | "dpi_desc"
  | "phone_asc"
  | "phone_desc";

type SortColumn = "name" | "age" | "dpi" | "phone";

export function PatientsDirectoryClient({
  initialItems,
  initialTotal,
  initialPageSize,
}: PatientsDirectoryClientProps) {
  const router = useRouter();

  const [activeTab, setActiveTab] = useState<"active" | "archived">("active");
  const [searchInput, setSearchInput] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [sort, setSort] = useState<SortOption>("updated_desc");
  const [page, setPage] = useState(1);

  const [items, setItems] = useState<PatientSummaryItem[]>(initialItems);
  const [total, setTotal] = useState(initialTotal);
  const [totalPages, setTotalPages] = useState(
    Math.max(1, Math.ceil(initialTotal / initialPageSize))
  );
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const hasMountedRef = useRef(false);

  // Debounce search input
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(searchInput.trim());
      setPage(1);
    }, 200);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const fetchPatients = useCallback(
    async (signal?: AbortSignal) => {
      try {
        const params = new URLSearchParams({
          active: activeTab === "active" ? "true" : "false",
          sort,
          page: String(page),
          pageSize: String(initialPageSize),
        });
        if (debouncedQuery) {
          params.set("q", debouncedQuery);
        }

        const response = await fetch(`/api/patients?${params.toString()}`, {
          signal,
        });
        const payload = (await response.json()) as {
          data?: {
            items: PatientSummaryItem[];
            total: number;
            page: number;
            totalPages: number;
          };
          error?: { message: string };
        };

        if (signal?.aborted) return;

        if (!response.ok || !payload.data) {
          setError(
            payload.error?.message ??
              "No se pudo cargar el listado de pacientes."
          );
          return;
        }

        setItems(payload.data.items);
        setTotal(payload.data.total);
        setTotalPages(payload.data.totalPages);
        setError(null);
      } catch (err) {
        if ((err as Error).name === "AbortError") return;
        setError("Error de conexión al cargar los pacientes.");
      } finally {
        if (!signal?.aborted) {
          setIsLoading(false);
        }
      }
    },
    [activeTab, debouncedQuery, sort, page, initialPageSize]
  );

  useEffect(() => {
    if (!hasMountedRef.current) {
      hasMountedRef.current = true;
      return;
    }
    const controller = new AbortController();
    void fetchPatients(controller.signal);
    return () => controller.abort();
  }, [fetchPatients]);

  function handleTabChange(nextTab: "active" | "archived") {
    if (nextTab === activeTab) return;
    setIsLoading(true);
    setActiveTab(nextTab);
    setPage(1);
  }

  function handleColumnSort(column: SortColumn) {
    const ascKey = `${column}_asc` as SortOption;
    const descKey = `${column}_desc` as SortOption;
    setIsLoading(true);
    setSort((prev) => (prev === ascKey ? descKey : ascKey));
    setPage(1);
  }

  function getAriaSort(
    column: SortColumn
  ): "ascending" | "descending" | "none" {
    if (sort === `${column}_asc`) return "ascending";
    if (sort === `${column}_desc`) return "descending";
    return "none";
  }

  function renderSortIcon(column: SortColumn) {
    if (sort === `${column}_asc`) {
      return (
        <ArrowUp
          className="h-3.5 w-3.5 text-brand-primary"
          aria-hidden="true"
        />
      );
    }
    if (sort === `${column}_desc`) {
      return (
        <ArrowDown
          className="h-3.5 w-3.5 text-brand-primary"
          aria-hidden="true"
        />
      );
    }
    return (
      <ArrowUpDown className="h-3.5 w-3.5 opacity-50" aria-hidden="true" />
    );
  }

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-ink">
            Pacientes
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            {activeTab === "active"
              ? `${total} ${total === 1 ? "paciente activo" : "pacientes activos"}`
              : `${total} ${total === 1 ? "paciente archivado" : "pacientes archivados"}`}
          </p>
        </div>

        <Link
          href="/pacientes/nuevo"
          className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-brand-primary px-4 py-2.5 text-sm font-medium text-white hover:bg-blue-700"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>Nuevo paciente</span>
        </Link>
      </div>

      {/* Tabs: Activos | Archivados */}
      <div
        role="tablist"
        aria-label="Estado de pacientes"
        className="flex border-b border-border-subtle"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "active"}
          onClick={() => handleTabChange("active")}
          className={`min-h-[44px] border-b-2 px-4 py-2.5 text-sm font-medium ${
            activeTab === "active"
              ? "border-brand-primary text-brand-primary"
              : "border-transparent text-ink-muted hover:text-ink"
          }`}
        >
          Activos
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "archived"}
          onClick={() => handleTabChange("archived")}
          className={`min-h-[44px] border-b-2 px-4 py-2.5 text-sm font-medium ${
            activeTab === "archived"
              ? "border-brand-primary text-brand-primary"
              : "border-transparent text-ink-muted hover:text-ink"
          }`}
        >
          Archivados
        </button>
      </div>

      {/* Search & Sort Toolbar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 sm:max-w-md">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted"
            aria-hidden="true"
          />
          <input
            type="search"
            aria-label="Filtrar pacientes"
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
            placeholder="Buscar por nombre, DPI, expediente o teléfono"
            className="min-h-[44px] w-full rounded-lg border border-border-subtle bg-surface py-2 pr-9 pl-9 text-sm text-ink placeholder:text-ink-muted focus:border-brand-primary focus:outline-none focus:ring-2 focus:ring-brand-primary/20"
          />
          {searchInput.length > 0 && (
            <button
              type="button"
              onClick={() => setSearchInput("")}
              aria-label="Limpiar filtro"
              className="absolute right-2 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded text-ink-muted hover:text-ink"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>

        <div className="flex items-center gap-2">
          <label
            htmlFor="patients-sort"
            className="shrink-0 text-sm text-ink-muted"
          >
            Ordenar por
          </label>
          <select
            id="patients-sort"
            value={sort}
            onChange={(event) => {
              setIsLoading(true);
              setSort(event.target.value as SortOption);
              setPage(1);
            }}
            className="min-h-[44px] rounded-lg border border-border-subtle bg-surface px-3 py-2 text-sm text-ink focus:border-brand-primary focus:outline-none focus:ring-2 focus:ring-brand-primary/20"
          >
            <option value="updated_desc">Última actualización</option>
            <option value="name_asc">Nombre (A-Z)</option>
            <option value="name_desc">Nombre (Z-A)</option>
            <option value="age_asc">Edad (menor a mayor)</option>
            <option value="age_desc">Edad (mayor a menor)</option>
            <option value="dpi_asc">DPI / Expediente (asc.)</option>
            <option value="dpi_desc">DPI / Expediente (desc.)</option>
            <option value="phone_asc">Teléfono (asc.)</option>
            <option value="phone_desc">Teléfono (desc.)</option>
          </select>
        </div>
      </div>

      {/* Content */}
      {error ? (
        <ErrorState message={error} onRetry={() => void fetchPatients()} />
      ) : isLoading ? (
        <LoadingState message="Cargando pacientes..." />
      ) : items.length === 0 ? (
        <EmptyState
          icon={<Users className="h-5 w-5" aria-hidden="true" />}
          title={
            debouncedQuery
              ? "Sin resultados para tu búsqueda"
              : activeTab === "active"
                ? "Aún no hay pacientes activos"
                : "No hay pacientes archivados"
          }
          description={
            debouncedQuery
              ? "Prueba con otro nombre, DPI, número de expediente o teléfono."
              : activeTab === "active"
                ? "Registra el primer paciente para comenzar a documentar su historia clínica."
                : "Los pacientes que archives aparecerán aquí y podrás reactivarlos cuando regresen."
          }
          action={
            activeTab === "active" && !debouncedQuery ? (
              <Link
                href="/pacientes/nuevo"
                className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-brand-primary px-4 py-2.5 text-sm font-medium text-white hover:bg-blue-700"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>Nuevo paciente</span>
              </Link>
            ) : undefined
          }
        />
      ) : (
        <>
          {/* Desktop table */}
          <div className="hidden overflow-hidden rounded-xl border border-border-subtle bg-surface md:block">
            <table className="min-w-full divide-y divide-border-subtle text-left text-sm">
              <thead className="bg-canvas text-xs font-semibold uppercase tracking-wide text-ink-muted">
                <tr>
                  <th
                    scope="col"
                    aria-sort={getAriaSort("name")}
                    className="px-5 py-3.5"
                  >
                    <button
                      type="button"
                      onClick={() => handleColumnSort("name")}
                      className="inline-flex items-center gap-1.5 uppercase tracking-wide hover:text-ink"
                    >
                      <span>Paciente</span>
                      {renderSortIcon("name")}
                    </button>
                  </th>
                  <th
                    scope="col"
                    aria-sort={getAriaSort("age")}
                    className="px-5 py-3.5"
                  >
                    <button
                      type="button"
                      onClick={() => handleColumnSort("age")}
                      className="inline-flex items-center gap-1.5 uppercase tracking-wide hover:text-ink"
                    >
                      <span>Edad y género</span>
                      {renderSortIcon("age")}
                    </button>
                  </th>
                  <th
                    scope="col"
                    aria-sort={getAriaSort("dpi")}
                    className="px-5 py-3.5"
                  >
                    <button
                      type="button"
                      onClick={() => handleColumnSort("dpi")}
                      className="inline-flex items-center gap-1.5 uppercase tracking-wide hover:text-ink"
                    >
                      <span>DPI / Expediente</span>
                      {renderSortIcon("dpi")}
                    </button>
                  </th>
                  <th
                    scope="col"
                    aria-sort={getAriaSort("phone")}
                    className="px-5 py-3.5"
                  >
                    <button
                      type="button"
                      onClick={() => handleColumnSort("phone")}
                      className="inline-flex items-center gap-1.5 uppercase tracking-wide hover:text-ink"
                    >
                      <span>Teléfono</span>
                      {renderSortIcon("phone")}
                    </button>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle">
                {items.map((patient) => {
                  const ageText = formatAgeSpanish(
                    calculateAge(patient.birth_date)
                  );
                  return (
                    <tr
                      key={patient.id}
                      onClick={() => router.push(`/pacientes/${patient.id}`)}
                      className="cursor-pointer hover:bg-canvas/70"
                    >
                      <td className="px-5 py-4 font-medium text-ink">
                        <Link
                          href={`/pacientes/${patient.id}`}
                          onClick={(event) => event.stopPropagation()}
                          className="hover:text-brand-primary hover:underline"
                        >
                          {patient.last_name}, {patient.given_name}
                        </Link>
                      </td>
                      <td className="px-5 py-4 text-ink-muted">
                        {ageText} · {patient.gender}
                      </td>
                      <td className="px-5 py-4 text-ink-muted">
                        {patient.dpi
                          ? patient.dpi
                          : `Sin DPI · ${patient.record_number}`}
                      </td>
                      <td className="px-5 py-4 text-ink-muted">
                        {patient.phone_number ?? "—"}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile cards */}
          <div className="space-y-3 md:hidden">
            {items.map((patient) => {
              const ageText = formatAgeSpanish(
                calculateAge(patient.birth_date)
              );
              return (
                <Link
                  key={patient.id}
                  href={`/pacientes/${patient.id}`}
                  className="block rounded-xl border border-border-subtle bg-surface p-4 hover:border-brand-primary"
                >
                  <p className="font-medium text-ink">
                    {patient.last_name}, {patient.given_name}
                  </p>
                  <p className="mt-1 text-xs text-ink-muted">
                    {ageText} · {patient.gender}
                  </p>
                  <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-ink-muted">
                    <span>
                      {patient.dpi
                        ? `DPI: ${patient.dpi}`
                        : `Sin DPI · ${patient.record_number}`}
                    </span>
                    <span>{patient.phone_number ?? "—"}</span>
                  </div>
                </Link>
              );
            })}
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between border-t border-border-subtle pt-4 text-sm">
              <p className="text-ink-muted">
                Página {page} de {totalPages}
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="inline-flex min-h-[44px] items-center gap-1 rounded-lg border border-border-subtle bg-surface px-3 py-2 text-sm font-medium text-ink hover:bg-canvas disabled:opacity-50"
                >
                  <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                  <span>Anterior</span>
                </button>
                <button
                  type="button"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="inline-flex min-h-[44px] items-center gap-1 rounded-lg border border-border-subtle bg-surface px-3 py-2 text-sm font-medium text-ink hover:bg-canvas disabled:opacity-50"
                >
                  <span>Siguiente</span>
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
